/* 모세와 바로의 대화 탐험. 아이는 말을 듣고 근거를 찾는 목격자다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el, chapters = BO.palaceChapters;
  const palaceArt = 'ex04-palace';
  const photoChapters = {
    1:{theme:'frog',field:app.palaceFrogs.field,before:'bank',after:'kitchen',place:'부엌',next:'바로의 부탁 듣기'},
    2:{theme:'dust',field:app.palaceDust.field,before:'ground',after:'pen',place:'우리',next:'왕궁으로 가기'},
    3:{theme:'flies',field:app.palaceFlies.field,before:'bowl',after:'compare',place:'두 곳',next:'왕궁으로 가기'},
    4:{theme:'cattle',field:app.palaceCattle.field,before:'preview',after:'pen',place:'우리와 들',next:'왕궁으로 가기'},
    5:{theme:'kiln',field:app.palaceKiln.field,before:'ash',after:'reel',place:'작업장',next:'왕궁 기록 열기'},
    6:{theme:'hail',field:app.palaceHail.field,before:'storm',after:'field',place:'들판과 고센',next:'바로의 부탁 듣기'},
    7:{theme:'locust',field:app.palaceLocust.field,before:'arrival',after:'field',place:'메뚜기 들판',next:'왕궁 기록 열기'},
    8:{theme:'darkness',field:app.palaceDarkness.field,before:'sky',after:'room',place:'두 거처',next:'왕궁에서 조건 듣기'},
    9:{theme:'midnight',field:app.palaceMidnight.field,before:'waiting',after:'mourn',place:'마지막 밤',next:'바로의 명령 듣기'}
  };
  function valid(s) {
    return s && Number.isInteger(s.chapter) && chapters[s.chapter] &&
      Number.isInteger(s.beat) && !!chapters[s.chapter].beats[s.beat];
  }
  function open(from, leave, entryChapter) {
    let s = app.state.palace;
    if (!valid(s)) s = app.state.palace = {chapter:entryChapter ?? 0, beat:0, readChapters:{}};
    if (!s.readChapters || typeof s.readChapters !== 'object' || Array.isArray(s.readChapters)) {
      const history = window.OnyouCampaign?.palaceHistory(app.state.campaignTier || app.state.tier);
      s.readChapters = history?.read || {};
      if (history && Object.keys(history.credit).length) s.legacyCredit = history.credit;
    }
    const main = s;
    // 열 재앙 원정에서 들어오면 그 재앙 한 장만 본다. 읽던 자리는 재앙마다 따로 남기고, 끝에서 탐험 기록으로 간다.
    const tour = from==='campaign' && entryChapter!==undefined && typeof app.campaignChapterDone==='function';
    const revisit = tour || (entryChapter!==undefined && main.chapter!==entryChapter);
    if (revisit) {
      const key=['firstVisit','frogVisit','dustVisit','fliesVisit','cattleVisit','kilnVisit','hailVisit','locustVisit','darknessVisit','midnightVisit'][entryChapter];
      if (!valid(main[key]) || main[key].chapter!==entryChapter) main[key] = {chapter:entryChapter,beat:0};
      s=main[key];
    }
    s.active = true;
    s.from = from;
    app.save();
    let video, narration, score, cue, watchDialog, mediaDialog, bookOpen=false;
    const camera=BO.wildFeel.audio();
    function syncScore() {
      if (!score) return;
      const reserved = video && !video.ended && !video.error;
      score.setPaused(!cue || !!narration || !!reserved || bookOpen || !!mediaDialog || !!watchDialog?.open);
      if (cue) score.setCue(cue,.15);
    }
    // 사진의 무음 관찰창에서는 직전 낭독을 끝내고, 닫힐 때만 장면 음악을 되돌린다.
    function openMediaDialog(dialog) {
      pauseMedia(); app.stopReading();
      mediaDialog=dialog; syncScore();
      dialog.addEventListener('close',()=>{
        dialog.querySelectorAll('video').forEach(movie=>movie.pause());
        if(mediaDialog===dialog){mediaDialog=null;syncScore();}
      },{once:true});
      dialog.showModal();
    }
    function openBook(ref) {
      bookOpen=true; syncScore(); pauseMedia();
      const source=[app.palaceDarkness,app.palaceLocust,app.palaceHail,app.palaceKiln,app.palaceCattle,app.palaceFlies,app.palaceDust,app.palaceMidnight].find(book=>Object.hasOwn(book.verses,ref))
        || (Object.hasOwn(BO.palaceFrogVerses,ref) ? app.palaceFrogs : app.palaceFirst);
      source.page(ref,()=>{bookOpen=false;syncScore();});
    }
    function stopNarration() {
      if (!narration) return;
      const {player, button, caption, label} = narration;
      narration = null;
      player.pause();
      caption.textContent = label;
      button.setAttribute('aria-pressed', 'false');
      syncScore();
    }
    function listenButton(clip, label, status) {
      const caption = el('span', {}, label);
      const button = el('button', {class:'readbtn', 'aria-pressed':'false', on:{click:function () {
        const wasPlaying = narration && narration.button === button;
        stopNarration();
        if (wasPlaying) return;
        if (window.OnyouCampaign?.sound() === false) {
          status.hidden = false;
          status.dataset.readMuted = 'true';
          status.textContent = '소리가 꺼져 있어요. 음악 켜기를 누르면 목소리도 들을 수 있어요.';
          return;
        }
        if (video) video.pause();
        camera.stop();
        status.hidden = true;
        delete status.dataset.readMuted;
        const url = BO.palaceAudio ? BO.palaceAudio[clip] : 'assets/audio/palace/' + clip + '.mp3';
        const player = new Audio(url);
        narration = {player, button, caption, label};
        syncScore();
        caption.textContent = '그만 듣기';
        button.setAttribute('aria-pressed', 'true');
        function finish(failed) {
          if (!narration || narration.player !== player) return;
          stopNarration();
          if (failed) {
            status.textContent = '목소리를 불러오지 못했어요. 듣기 단추를 다시 눌러 주세요.';
            status.hidden = false;
          }
        }
        player.addEventListener('ended', () => finish(false), {once:true});
        player.addEventListener('error', () => finish(true), {once:true});
        player.play().catch(() => finish(true));
      }}}, app.icon('speaker'), caption);
      return button;
    }
    function pauseMedia() {
      camera.stop(); stopNarration(); if (video) video.pause();
      watchDialog?.querySelector('video')?.pause();
      mediaDialog?.querySelector('video')?.pause();
    }
    function hide() { if (document.hidden) pauseMedia(); }
    function quiet(event) { if (!event.detail) { stopNarration(); camera.stop(); } }
    window.addEventListener('onyou-soundchange', quiet);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', pauseMedia);
    window.addEventListener('blur', pauseMedia);
    function stop() {
      if(mediaDialog){
        mediaDialog.querySelectorAll('video').forEach(movie=>movie.pause());
        mediaDialog.close(); mediaDialog=null;
      }
      app.palaceMidnight.cleanup?.();
      camera.stop(); stopNarration();
      app.stopReading();
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video = null;
      }
    }
    function go(chapter, beat, startFilm=false) {
      stop();
      if (!revisit && entryChapter!==undefined && chapter!==entryChapter &&
          ['#palace-first','#palace-frogs','#palace-dust','#palace-flies','#palace-cattle','#palace-kiln','#palace-hail','#palace-locust','#palace-darkness','#palace-midnight'].includes(location.hash)) history.replaceState(null,'','#palace');
      s.chapter = chapter;
      s.beat = beat;
      delete s.choice;
      if (chapter===0 && beat===5 && startFilm) delete s.firstShore;
      app.save();
      draw(true, startFilm);
    }
    function detach() {
      stop();
      window.removeEventListener('onyou-soundchange', quiet);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', pauseMedia);
      window.removeEventListener('blur', pauseMedia);
      score?.close(); score=null;
    }
    function exit() {
      detach();
      s.active = false;
      app.save();
      leave();
    }
    function draw(focus, startFilm=false) {
      const chapter = chapters[s.chapter], beat = chapter.beats[s.beat];
      const first = s.chapter === 0;
      const frogs = s.chapter === 1;
      const dust = s.chapter === 2;
      const flies = s.chapter === 3;
      const cattle = s.chapter === 4;
      const photoChapter = photoChapters[s.chapter];
      const fieldChapter = first || !!photoChapter;
      const theme = photoChapter?.theme;
      if (fieldChapter && !score) score = BO.sceneMusic.create({campaign:from==='campaign',quietToggle:true});
      if (!fieldChapter && score) { score.close(); score=null; }
      cue=null;
      // 왕궁 단독 읽기에서만 연속된 대화를 묶는다. 현장과 추리의 경계는 넘지 않는다.
      const grouped = !tour && main.groupWords === true;
      // 14~19세의 아홉째 대답에는 온우의 말 조각 수첩이 있다. 앞뒤 이동 때도 독립 장면으로 남긴다.
      const notebook = app.state.tier === 't3' ? chapters[8].beats[2] : null;
      const storyOnly = line => !!line && !line.options && !line.film && line !== notebook;
      // 원정에서는 우박 뒤 세 대목과 메뚜기 앞 세 대목만 직접 고른다.
      // 한 장씩 넘기기와 읽음 처리는 항상 실제로 보고 있는 대목을 기준으로 한다.
      const turnStart = theme==='hail' ? 2 : theme==='locust' ? 0 : null;
      const canPick = tour && turnStart!==null && s.beat>=turnStart && s.beat<turnStart+3 &&
        chapter.beats.slice(turnStart,turnStart+3).every(storyOnly);
      const tourPicker = canPick && s.pickTurns===true;
      const shortGroup = grouped && app.state.tier === 't1';
      let firstLine = s.beat, lastLine = s.beat;
      if (grouped && storyOnly(beat)) {
        if (shortGroup) while (storyOnly(chapter.beats[firstLine - 1])) firstLine--;
        while (storyOnly(chapter.beats[lastLine + 1])) lastLine++;
      }
      const final = s.chapter === chapters.length - 1 && lastLine === chapter.beats.length - 1;
      // 한밤중의 부름에는 빛이 드는 낮 왕궁 대신 닫힌 문을 보여 준다.
      const showAudience = s.chapter !== 9 && (beat.who || s.chapter === 0 && !beat.film);
      const image = showAudience ? palaceArt : chapter.art;
      const heading = el('h1', {tabindex:'-1'}, first ? app.palaceFirst.titles[s.beat] : frogs ? app.palaceFrogs.titles[s.beat] : chapter.title);
      const hero = el('div', {class:'palace-picture'}, app.pic(image, '', image === palaceArt ?
        '왕 앞에 선 모세와 아론. 왼쪽의 두 형제와 오른쪽의 바로가 마주 보고 있어요.' : chapter.title));
      const watch = app.palaceWatch.attach(s.chapter, () => {
        pauseMedia(); app.stopReading(); syncScore();
      }, listenButton, openBook, s);
      watchDialog=watch.dialog;
      watchDialog.addEventListener('close',syncScore);
      const fieldSlot=el('div',{class:'pf-tools-slot'});
      function showField(view,interactive) {
        cue=({yard:'bondage-yard',clay:'bondage-yard',jar:'palace-river',bank:'palace-river',
          throne:'palace-court',audience:'palace-court'})[view];
        let action;
        if(interactive) action = dest => {
          s.firstShore=dest; app.save();
          if(s.beat===6)go(0,5);
          else { showField(dest,true); fieldSlot.querySelector('.pf-action')?.focus({preventScroll:true}); }
        };
        fieldSlot.replaceChildren(app.palaceFirst.field(hero,view,openBook,action));
        syncScore();
      }
      function reelAction() {
        if(hero.dataset.kilnView==='reel') {
          next.textContent=['작업장으로 감기','가축 쪽으로 감기',photoChapter.next][Number(hero.dataset.kilnFrame)];
        }
      }
      function showPhoto(view) {
        // 열째 재앙의 현장은 원정에서만 짚을 곳을 다 짚어야 넘어간다 (tourNeed). 8~10세 표시가 원정에서만 붙게 알린다.
        if(theme==='midnight')hero.dataset.midnightTour=String(tour);
        cue=photoChapter.field(hero,fieldSlot,view,s,openBook,showPhoto,()=>{
          // 셔터 소리는 유월절 방처럼 음악 단추를 따른다. 음악을 끈 아이(원정에서 소리를 끈 아이 포함)에게는 울리지 않는다.
          if (!narration && !bookOpen && !watchDialog.open && score?.button.dataset.muted!=='true') camera.play('shutter');
        },music=>{cue=music;reelAction();syncScore();},()=>advance(),openMediaDialog,packOpened);
        reelAction();
        if(theme==='midnight' && ['mourn','sheltered'].includes(view))next.textContent=view==='mourn'?'이스라엘 집으로':photoChapter.next;
        if(theme==='darkness' && ['room','light'].includes(view))next.textContent=view==='room'?'빛이 있는 거처로':photoChapter.next;
        if(theme==='locust' && hero.dataset.locustSurvey)next.textContent=view==='west'?photoChapter.next:'서풍 기록으로';
        if(theme==='hail' && (view==='field'||view==='goshen'))next.textContent=view==='field'?'고센 밭으로':photoChapter.next;
        if(cattle && (view==='pen'||view==='herd'))next.textContent=view==='pen'?'이스라엘 들로 가기':photoChapter.next;
        // 현장을 옮길 때마다 '하던 일'을 그 자리의 일로 고쳐 적는다.
        if (tour) app.campaignNote?.(entryChapter, tourNeed() || '읽던 곳 · ' + beat.ref);
        syncScore();
      }
      if(frogs && !beat.film) {
        const compare=s.beat>=5 && ['yard','turned','plea'].includes(s.frogCompare);
        showPhoto(compare ? s.frogCompare : app.palaceFrogs.beats[s.beat]);
      }
      if(dust && !beat.film)showPhoto(s.dustCourt==='king' ? 'king' : 'court');
      if(flies && !beat.film){
        const visits=['village',null,'audience','brothers',s.fliesEnd==='king'?'king':'court'];
        showPhoto(visits[s.beat]);
      }
      if(cattle && !beat.film)showPhoto(s.beat===0?'warning':s.cattleEnd==='king'?'king':'report');
      if(s.chapter===5 && !beat.film)showPhoto(s.kilnCourt==='king'?'king':'witness');
      if(theme==='hail' && !beat.film){
        const views=['shelter',null,'plea','moses',s.hailEnding==='king'?'king':'cleared'];
        showPhoto(views[s.beat]);
      }
      if(theme==='locust' && !beat.film){
        const views=['question','company','limit',null,s.locustEnding==='king'?'king':'shore'];
        showPhoto(views[s.beat]);
      }
      if(theme==='darkness' && !beat.film)showPhoto([null,'condition','reply','decision'][s.beat]);
      if(theme==='midnight' && !beat.film){
        const views=['door',null,'command',s.choice===beat.answer && beat.options?'family':'compare','road'];
        showPhoto(views[s.beat]);
      }
      if(first && !beat.film) {
        const view=['yard','audience','throne','clay','audience',null,'throne'][s.beat];
        showField(view,s.beat===6);
      }
      const panel = el('section', {class:'palace-panel'});
      const role = beat.who || (beat.options ? '단서 맞추기' : beat.film ? '그때 일어난 일' : '이야기');
      const kind = el('p', {class:'palace-speaker'}, role);
      if (beat.who) kind.append(el('span', {class:'palace-retelling'}, '본문을 풀어 쓴 대화'));
      const words = el('p', {class:'palace-words'}, beat.words);
      // 말한 사람을 고르면 원래 장면과 음성, 읽던 위치를 함께 바꾼다.
      let turnBar;
      if (tourPicker || (shortGroup && firstLine < lastLine)) {
        const fromLine=tourPicker?turnStart:firstLine, toLine=tourPicker?turnStart+2:lastLine;
        const picker = el('div',{class:'palace-turns',role:'group','aria-label':'말을 고르면 그 장면으로 가요'});
        for(let n=fromLine;n<=toLine;n++) {
          const speaker=chapter.beats[n].who || '이야기';
          const select=el('button',{type:'button','aria-pressed':String(n===s.beat),on:{click:()=>{
            if(n===s.beat)return;
            go(s.chapter,n);
            const current=document.querySelector('.palace-turns [aria-pressed="true"]');
            current?.focus({preventScroll:true});
            current?.closest('.palace-panel')?.scrollIntoView({block:'nearest'});
          }}},el('span',{},String(n-fromLine+1)),speaker);
          picker.append(select);
        }
        if(tourPicker)turnBar=picker;
        else panel.append(picker);
      }
      if (beat.who) panel.classList.add(beat.who === '바로' ? 'palace-king' : 'palace-moses');
      panel.append(kind, words);
      const readStatus = el('p', {role:'status', class:'palace-status', hidden:true});
      const sources = el('div', {class:'palace-sources'}, app.refChip(beat.ref));
      const clip = [s.chapter + 1, s.beat + 1].map(n => String(n).padStart(2, '0')).join('-');
      sources.append(listenButton(clip, '읽어 줘', readStatus));
      if(fieldChapter) {
        const ref=beat.ref.match(/\d+:\d+/)[0];
        sources.append(el('button',{type:'button',class:'pf-scroll',on:{click:()=>openBook(ref)}},'말씀 두루마리'));
      }
      panel.append(sources, readStatus);

      if (!shortGroup && lastLine > s.beat) {
        const group = el('section', {class:'palace-lines','aria-label':'이어지는 대화'});
        for (let n=s.beat+1;n<=lastLine;n++) {
          const line=chapter.beats[n], label=el('h2',{},line.who || '이야기');
          if(line.who)label.append(el('small',{},'본문을 풀어 쓴 대화'));
          const code=[s.chapter+1,n+1].map(k=>String(k).padStart(2,'0')).join('-');
          const note=el('p',{class:'palace-status',role:'status',hidden:true});
          const tap=el('button',{type:'button',class:'pf-scroll',on:{click:()=>{
            main.groupWords=false;go(s.chapter,n);
          }}},'장면 펼치기');
          const source=el('div',{class:'palace-sources'},app.refChip(line.ref),
            listenButton(code,'읽어 줘',note),tap);
          const short=app.state.tier==='t1' && BO.palaceYoungLines?.[s.chapter]?.[n];
          const text=el('p',{},line.words);
          const content=short?[el('p',{},short),el('details',{},el('summary',{},'글 전체 보기'),text)]:[text];
          group.append(el('article',{class:line.who==='바로'?'from-king':line.who?'from-moses':''},
            label,...content,source,note));
        }
        panel.append(group);
      }
      function markRead() {
        if (lastLine === chapter.beats.length - 1 && !main.readChapters[s.chapter]) {
          main.readChapters[s.chapter] = true;
          app.save();
        }
      }
      function advance() {
        markRead();
        if (tour && (final || s.beat + 1 >= chapter.beats.length)) {
          // 기록을 먼저 남긴 뒤 화면을 바꾼다. 이 순간 앱이 닫혀도 조각과 도감은 한 번만 남는다.
          detach(); s.active = false; s.beat = 0; app.save(); app.campaignChapterDone(entryChapter);
        }
        else if (final && revisit) { detach(); app.openPalace(main.from || 'hub'); }
        else if (final) { s.finished = true; exit(); }
        else if (lastLine + 1 < chapter.beats.length) go(s.chapter, lastLine + 1);
        else if (revisit) { detach(); app.openPalace(main.from || 'hub'); }
        else {
          go(s.chapter + 1, 0);
        }
      }
      const nextChapter = lastLine === chapter.beats.length - 1;
      if (s.chapter === 0 && (s.beat === 0 || beat.film || nextChapter)) {
        panel.append(el('button',{type:'button',class:'pf-action',on:{click:()=>{
          detach();app.openRiverbank();
        }}},'첫째 재앙 · 강물과 강기슭 탐사'));
      }
      if ((s.chapter === 2 || s.chapter === 4) && s.beat === 0) {
        const dust = s.chapter === 2;
        panel.append(el('button',{type:'button',class:'pf-action',on:{click:()=>{
          const tier = {t1:'young',t2:'middle',t3:'older'}[app.state.tier];
          detach();
          location.assign('river-quay.html'+(tier?'?tier='+tier:'')+(dust?'#dust8':'#pasture9'));
        }}},dust?'휴와 흙마당 확대경 탐사':'휴와 두 목장 전망 탐사'));
      }
      if (s.chapter === 5 && s.beat === 0) {
        panel.append(el('button',{type:'button',class:'pf-action',on:{click:()=>{
          const age=['t1','t2','t3'].indexOf(app.state.tier);
          detach();
          location.assign('kiln-lookout.html'+(age>=0?'#age='+age:''));
        }}},'휴와 작업장 바깥 탐사'));
      }
      if ((s.chapter === 2 && nextChapter) || (s.chapter === 3 && s.beat === 0) || (s.chapter === 0 && s.beat === 0)) {
        panel.append(el('button',{type:'button',class:'pf-action',on:{click:() => {
          detach(); app.openGoshen();
        }}},'휴와 담길 탐사 · 넷째 재앙'));
      }
      const scene = BO.palaceWatchScenes[s.chapter];
      const upcoming = chapter.beats[lastLine+1];
      const filmIndex = chapter.beats.findIndex(b => b.film);
      const quizBeforeFilm = beat.options && upcoming?.film;
      const watchLabel = '영상 보기 · ' + chapter.seconds + '초';
      function packReady() {
        return ['near','long'].includes(app.state.palace.midnightPack?.route);
      }
      function familyAction(open) {
        return !tour || packReady() ? '출발 행렬 살펴보기' : open ? '짐끈으로 이동' : '짐 꾸리기 열기';
      }
      function packOpened() {
        if (!tour) return;
        next.textContent=familyAction(true);
        if (packReady()) app.campaignNote?.(entryChapter,'출발 행렬 살펴보기');
      }
      const nextLabel = tour && (final || nextChapter) ? '탐험 기록 받기' :
        final ? (revisit ? '하던 재앙으로 돌아가기' : '이야기 마치기') : nextChapter ? (revisit ? '하던 재앙으로 돌아가기' : '다음 재앙으로') :
        upcoming.film ? (theme==='midnight'?'그날 밤 현장으로':'현장으로 · ' + scene.place) : upcoming.options ? '단서 맞추기' :
        theme==='midnight' && beat.options ? familyAction(false) :
        upcoming.who ? upcoming.who + '의 말 읽기' : '그 뒤의 기록 읽기';
      // 원정에서는 현장에서 직접 남긴 기록이 있어야 다음으로 간다. 재앙과 구별은 본문대로 이미 일어났고,
      // 이 확인은 세 친구가 그 자리를 살폈는지만 본다.
      const tourNote = el('p', {class:'palace-tour-need', role:'status', hidden:true});
      let openAfterField;
      function tourNeed() {
        if (!tour) return '';
        const p = app.state.palace, view = hero.dataset[theme + 'View'];
        if (theme === 'hail') {
          const m = p.hailMarks || {}, struck = m.barley || m.ice;
          if (view === 'field' && !struck) return '확대경으로 우박 맞은 밭의 흔적을 찾아 찍어요.';
          if (view === 'goshen') return !m.crop ? '확대경을 옮겨 고센의 밭을 찍어요.' : !struck ? '‘우박 맞은 밭’ 칸으로 가서 그 밭도 살펴봐요.' : '';
        }
        if (theme === 'locust' && hero.dataset.locustSurvey) {
          const m = p.locustMarks || {}, bare = m.twig || m.basket;
          if (view === 'east' && !m.east) return '손잡이를 옮겨 동풍의 방향을 기록해요.';
          if (view === 'field' && !bare) return '줄기나 바구니 하나를 짚어 보세요.';
          if (view === 'west') return !m.west ? '손잡이를 옮겨 서풍의 방향을 기록해요.' : !m.east ? '‘날아온 떼’ 칸에서 동풍도 기록해요.' : !bare ? '‘지나간 밭’ 칸도 살펴봐요.' : '';
        }
        if (theme === 'darkness') {
          const m = p.darknessMarks || {}, dark = m.room && m.room.length, bright = m.light && m.light.length;
          if (view === 'room' && !dark) return '어두운 방 쪽도 사진으로 한 장 남겨요.';
          if (view === 'light') return !bright ? '빛이 있는 거처에서 사진을 한 장 남겨요.' : !m.brightHomeMarked ? '밝은 집에 표식을 놓아요.' : !dark ? '어두운 방 쪽도 사진으로 한 장 남겨요.' : '';
        }
        if (theme === 'midnight') {
          const m = p.midnightMarks || {};
          if (view === 'door' && !(m.left && m.top && m.right)) return '문에서 표식이 있는 세 곳을 모두 짚어요.';
          // 정답을 다시 영상으로 보는 동안에는 사진의 view가 없다. 짐 기록을 기준으로 삼는다.
          if (beat.options && s.choice===beat.answer && !packReady()) return '세 친구의 짐을 꾸려요.';
          if (view === 'road' && !(m.herd && m.children)) return '행렬에서 아이들과 가축을 찾아 짚어요.';
        }
        return '';
      }
      // 12-19 고침 108: 가로 화면 (높이 500px 이하)에서는 그림이 왼쪽 칸 위에, 할 일 칸이 그 아래에 있어서 할 일 칸만 맞추면
      // 그림 속 금빛 원 (문의 세 표식, 행렬의 아이들과 가축, 메뚜기가 지나간 밭, 흑암에서 찍을 사람)이 화면 위로 밀려난다.
      // 아이 흉내 146·147판 (844×390, 11~13·14~19세)은 유월절 문 앞에서 '그날 밤 현장으로'만 거듭 누르다 멈췄다.
      // 아직 짚지 않은 금빛 원이 있으면 그 원들이 다 보이는 데까지만 화면을 되돌린다 (세로 화면은 이미 보여 그대로다).
      function showPins() {
        if (!hero.matches('[data-midnight-todo],[data-locust-todo],[data-locust-nudge=pins],[data-darkness-pick]')) return;
        const box = hero.closest('.palace-scroll');
        const spots = Array.from(hero.querySelectorAll('.pf-pin:not([aria-pressed=true])'), n => n.getBoundingClientRect()).filter(r => r.height > 0);
        if (!box || !spots.length) return;
        const view = box.getBoundingClientRect(), gap = 10;
        const top = Math.min(...spots.map(r => r.top)), bottom = Math.max(...spots.map(r => r.bottom));
        if (top < view.top + gap) box.scrollTop -= view.top + gap - top;
        else if (bottom > view.bottom - gap) box.scrollTop += Math.min(bottom - view.bottom + gap, top - view.top - gap);
      }
      const next = el('button', {class:'btn onpaper', on:{click:() => {
        const wind=hero.dataset.kilnView==='reel' && fieldSlot.querySelector('[data-wind-forward]:enabled');
        const need = tourNeed();
        if (need && theme==='midnight' && beat.options) {
          if (hero.dataset.midnightView!=='family') { stop(); showPhoto('family'); }
          const pack=fieldSlot.querySelector('[data-midnight-pack-open]');
          if (pack) { pack.click(); return; }
        }
        tourNote.hidden = !need; tourNote.textContent = need ? '『탐험대 이야기』 ' + need : '';
        // 12-18 고침 70: 11세 이상 원정 우박 밭은 처음 모양 그대로 두고, 할 일 전에 '다음'을 눌러 알림만 뜨면 그때부터
        // 할 일 단추를 진하게 표시한다 (palace-hail.js가 칸을 옮기거나 찍을 때 다시 맞춘다. 8~10세는 처음부터 data-hail-todo).
        // 아이 흉내 71판 (11~13세): 진한 '고센 밭으로'·'두 창 견주기'만 거듭 누르고 '흔적 찍기'는 누르지 않았다.
        if (need && theme==='hail' && !app.palaceWatch.young(s.chapter) && hero.dataset.hailView) {
          hero.dataset.hailNudge = hero.dataset.hailView==='goshen' && app.state.palace.hailMarks?.crop ? 'field' : 'take';
        }
        // 12-18 고침 71: 여덟째~열째 재앙 (메뚜기·흑암·한밤)도 같은 규칙이다. 11세 이상 원정에서 할 일 전에 '다음'을 눌러 알림만 뜨면
        // 표시를 붙이고, 그 현장이 8~10세와 같은 표시 (금빛 원, 할 일 단추, 옅은 '다음')를 맞춘다 (hero.tourNudge). 할 일을 마치면 현장이 거둔다.
        if (need && ['locust','darkness','midnight'].includes(theme) && !app.palaceWatch.young(s.chapter)) {
          hero.dataset.tourNudge = theme; hero.tourNudge?.();
        }
        if (need) { fieldSlot.scrollIntoView({block:'nearest'}); showPins(); return; }
        // 재앙 장면은 현장을 건너뛰지 않는다. 영상이나 사진으로 그 자리를 본 뒤에 이어 간다.
        if (tour && beat.film && photoChapter && !s[theme+'AfterFilm'] && openAfterField) { openAfterField(); return; }
        if(hero.dataset.midnightView==='mourn'){
          fieldSlot.querySelector('[data-midnight-place=sheltered]').click();
        }else if(hero.dataset.darknessView==='room'){
          fieldSlot.querySelector('[data-darkness-place=light]').click();
        }else if(['field','east'].includes(hero.dataset.locustView)){
          fieldSlot.querySelector('[data-locust-tab=west]').click();
        }else if(hero.dataset.hailView==='field'){
          fieldSlot.querySelector('[data-hail-place=goshen]').click();
        }else if(wind)wind.click();
        else if(cattle && beat.film && hero.dataset.cattleView==='pen'){
          s.cattlePlace='herd';app.save();showPhoto('herd');fieldSlot.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        }else if (quizBeforeFilm) go(s.chapter,s.beat+1,true); else advance();
      }}}, quizBeforeFilm ? watchLabel : nextLabel);
      let playFilm,filmFooter;
      if (beat.options) {
        const options = el('div', {class:'palace-options', role:'group', 'aria-label':beat.words});
        const answer = el('p', {class:'palace-feedback', role:'status'});
        const listenToAnswer = el('div', {class:'palace-answer-listen'});
        function showChoice() {
          const chosen = Number.isInteger(s.choice) && s.choice >= 0 && s.choice < beat.options.length;
          Array.from(options.children).forEach((b, i) => b.setAttribute('aria-pressed', String(chosen && i === s.choice)));
          next.disabled = !chosen || s.choice !== beat.answer;
          if (theme==='midnight') next.textContent=familyAction(false);
          answer.textContent = chosen ? s.choice === beat.answer ? beat.evidence : beat.hint : '';
          listenToAnswer.replaceChildren();
          if (chosen && s.choice === beat.answer) listenToAnswer.append(el('p', {class:'palace-invite'}, quizBeforeFilm ? '그 뒤에 어떤 일이 일어났을까요? 영상에서 확인해 봐요.' : '이 답이 나온 순간을 영상에서 다시 찾아볼까요?'));
          if (chosen) {
            const kind = s.choice === beat.answer ? 'evidence' : 'hint';
            listenToAnswer.append(listenButton(clip + '-' + kind, '풀이 듣기', readStatus));
          }
        }
        beat.options.forEach((label, i) => options.append(el('button', {class:'palace-option', on:{click:function () {
          stopNarration(); s.choice = i; app.save(); showChoice();
          if(theme==='midnight'){ stop(); showPhoto(i===beat.answer?'family':'compare'); }
          answer.scrollIntoView({block:'nearest'});
        }}}, label)));
        panel.append(options, answer, listenToAnswer);
        showChoice();
      }
      if (beat.film || beat.options && !quizBeforeFilm) {
        // 동의한 장면 한 편만 요청한다. 영상이 막혀도 위의 글로 계속할 수 있다.
        const notice = el('div', {class:'palace-status', role:'status'});
        let invitation, prediction;
        function afterFilmPhoto(event) {
          stop();
          s[theme+'AfterFilm']=true;
          app.save();
          let place=photoChapter.after;
          if(theme==='midnight' && s.midnightPlace==='sheltered')place='sheltered';
          if(theme==='darkness' && s.darknessPlace==='light')place='light';
          if(theme==='hail' && s.hailPlace==='goshen')place='goshen';
          if(theme==='locust'){
            hero.dataset.locustTour=String(tour);
            if(['east','west'].includes(s.locustPlace))place=s.locustPlace;
          }
          showPhoto(cattle && s.cattlePlace==='herd' ? 'herd' : place);
          invitation.hidden=true;
          prediction.hidden=true;
          notice.replaceChildren(el('strong',{},dust ? '목자의 우리 관찰 기록' : photoChapter.place+' 관찰 기록'),el('p',{},beat.words),app.refChip(beat.ref),
            el('button',{type:'button',class:'watch-after-film',on:{click:watch.open}},'세 친구와 현장 살펴보기'));
          const predicted=[0,1].includes(s.filmGuesses?.[s.chapter]);
          playButton.textContent=predicted ? (s[theme+'FilmSeen']?'영상 다시 보기':watchLabel) : '어떻게 될지 예상하기';
          playButton.hidden=false;
          if(!frogs && s[theme+'FilmSeen'])playButton.textContent='다시 보기';
          // 사진을 연 단추가 사라져도 키보드 탐색은 열린 관찰 지점에서 계속한다.
          if(event?.type==='click'){
            const here='.hail-loupe, .kiln-reel input, .cattle-finder, .pf-pin, .midnight-pan, .locust-inset';
            const shown=node=>!node.disabled&&node.getClientRects().length>0;
            const nextSpot=Array.from(hero.querySelectorAll(here)).find(shown)||
              Array.from(fieldSlot.querySelectorAll('input[type=range], button')).find(shown);
            nextSpot?.focus({preventScroll:true});
            nextSpot?.scrollIntoView({block:'nearest',inline:'nearest'});
          }
          // 예상 단추까지 내린 자리에서 사진으로 바뀐다. 새 그림이 가려진 경우에만 현장으로 돌린다.
          if(['hail','locust','darkness'].includes(theme)&&hero.isConnected){
            const viewport=hero.closest('.palace-scroll').getBoundingClientRect();
            const bounds=hero.getBoundingClientRect();
            if(bounds.top<viewport.top||bounds.bottom>viewport.bottom){
              hero.scrollIntoView({block:'start',behavior:'instant'});
            }
          }
          if(!cattle && theme!=='kiln' && theme!=='hail' && theme!=='locust' && theme!=='darkness' && theme!=='midnight')next.textContent=photoChapter.next;
        }
        if(photoChapter)openAfterField=afterFilmPhoto;
        function shore(view) {
          if(video){const old=video;video=null;old.pause();old.removeAttribute('src');old.load();}
          s.firstShore=view;
          app.save();
          showField(view,true);
          invitation.hidden=true;
          notice.replaceChildren(el('strong',{},s.firstFilmEnded?'영상 뒤의 기록':'강가의 기록'),el('p',{},beat.words),app.refChip(beat.ref),
            el('button',{type:'button',class:'watch-after-film',on:{click:watch.open}},'세 친구와 현장 살펴보기'));
          playButton.textContent=s.firstFilmEnded?'영상 다시 보기':watchLabel;playButton.hidden=false;
          next.textContent='바로의 반응 확인하기';
        }
        function play() {
          if(mediaDialog){
        mediaDialog.querySelectorAll('video').forEach(movie=>movie.pause());
        mediaDialog.close(); mediaDialog=null;
      }
      app.palaceMidnight.cleanup?.();
          stopNarration(); camera.stop();
          if(photoChapter){
            fieldSlot.replaceChildren(); delete hero.dataset[theme+'View'];
            if(theme==='midnight' && beat.options)next.textContent=familyAction(false);
            if(theme==='locust')delete hero.dataset.locustSurvey;
            if(beat.film) {delete s[theme+'AfterFilm']; app.save(); prediction.hidden=true; invitation.hidden=true; next.textContent='글로 이어 보기';}
          }
          if(first){
            fieldSlot.replaceChildren(); delete hero.dataset.firstView;
            delete s.firstShore; app.save();
          }
          app.stopReading();
          if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
          const player = el('video', {controls:true, playsinline:true, preload:'none', tabindex:'0', 'aria-label':chapter.title + ' 영상'});
          player.defaultMuted = player.muted = window.OnyouCampaign?.sound() === false;
          video = player;
          syncScore();
          if(fieldChapter && beat.film){
            invitation.hidden=!!photoChapter;
            next.textContent='글로 이어 보기';
            const timeKey=first?'firstFilmAt':theme+'FilmAt';
            const resume=s[timeKey];
            player.addEventListener('loadedmetadata',()=>{
              if(video===player && Number.isFinite(resume) && resume>0 && resume<player.duration-1)player.currentTime=resume;
            },{once:true});
            function rememberTime(){
              if(video!==player || player.ended || !Number.isFinite(player.duration))return;
              const seconds=5*Math.floor(player.currentTime/5);
              if(seconds!==s[timeKey]){s[timeKey]=seconds;app.save();}
            }
            player.addEventListener('timeupdate',rememberTime);
          }
          player.addEventListener('play', stopNarration);
          hero.replaceChildren(player);
          player.addEventListener('error', function () {
            if (video !== player || !player.hasAttribute('src')) return;
            notice.textContent = '영상을 불러오지 못했어요. 다시 누르거나 글로 계속할 수 있어요.';
            if(photoChapter && beat.film)notice.append(el('button',{type:'button',class:'pf-action',on:{click:afterFilmPhoto}},photoChapter.place+' 사진으로 확인하기'));
            if(first && beat.film)notice.append(el('button',{type:'button',class:'pf-action',on:{click:()=>shore('jar')}},'강가 사진으로 확인하기'));
            playButton.textContent = '영상 다시 불러오기'; playButton.hidden = false;
          });
          player.addEventListener('ended', function () {
            if (video !== player) return;
            if(first && beat.film){
              s.firstFilmEnded=true;delete s.firstFilmAt;shore('jar');
              fieldSlot.querySelector('.pf-action')?.focus({preventScroll:true});
              hero.scrollIntoView({block:'nearest'});return;
            }
            if(photoChapter && beat.film){
              s[theme+'FilmSeen']=true; delete s[theme+'FilmAt']; afterFilmPhoto();
              if(!frogs)hero.querySelector('.hail-loupe, .kiln-reel input, .cattle-finder, .pf-pin:not([hidden])')?.focus({preventScroll:true});
              hero.scrollIntoView({block:'nearest'});return;
            }
            if(theme==='midnight' && beat.options){stop();showPhoto('family');}
            if(frogs) {stop();showPhoto(s.frogCompare || 'turned');}
            const outcome=chapter.beats[scene.after.beat];
            notice.replaceChildren(el('strong', {}, '영상 뒤의 기록'),el('p', {}, outcome.words),app.refChip(outcome.ref),
              el('button', {type:'button', class:'watch-after-film', on:{click:watch.open}}, '세 친구와 현장 살펴보기'));
            if(beat.film)next.textContent=nextLabel;
            playButton.textContent='영상 다시 보기'; playButton.hidden=false;
            notice.scrollIntoView({block:'nearest'});
          });
          playButton.hidden = true;
          notice.textContent = '';
          player.src = chapter.url;
          player.play().catch(function () {
            if (video === player && !player.error) notice.textContent = '영상의 재생 단추를 눌러 주세요.';
          });
          player.focus();
        }
        const playButton = el('button', {class:'palace-film-play', on:{click:()=>{
          if(beat.film && !chapter.beats[s.beat-1]?.options && ![0,1].includes(s.filmGuesses?.[s.chapter])){
            if(photoChapter){prediction.hidden=false;invitation.hidden=false;}
            // 고침 60 (12-18): 예상을 고르기 전에 이 단추를 누르면 첫 답에 초점만 옮겨 화면이 그대로였고, 둘째 답은 진행 줄 밑에
            // 가려지곤 했다 (아이 흉내 57판 11~13세가 메뚜기 장에서 이 단추만 거듭 누름. 8~10세 52판도 장마다 세 번씩 헛누름).
            // 예상 답 둘을 진행 줄 위로 올리고 답 단추를 잠깐 깜빡인다. 모든 나이, 새 문구 없음.
            const guessBox=prediction.querySelector('.palace-options');
            guessBox.querySelector('.palace-option').focus({preventScroll:true});
            const view=section.getBoundingClientRect(), ceil=view.top+8, floor=Math.min(view.bottom,footer.getBoundingClientRect().top)-12;
            const ask=prediction.querySelector('.palace-question').getBoundingClientRect(), box=guessBox.getBoundingClientRect();
            let shift=0;
            if(box.bottom>floor)shift=box.bottom-floor;
            else if(ask.top<ceil)shift=ask.top-ceil;
            // 질문과 답이 함께 들어가면 질문부터 보이게 한다. 들어가지 않으면 답 단추를 먼저 보인다.
            if(shift>0 && ask.top-shift<ceil && box.bottom-ask.top<=floor-ceil)shift=ask.top-ceil;
            section.scrollTop+=shift;
            guessBox.querySelectorAll('.palace-option').forEach(b=>{b.classList.remove('nudge');void b.offsetWidth;b.classList.add('nudge');});
            return;
          }
          play();
        }}},  beat.film ? watchLabel : '이 답의 장면 다시 보기');
        playFilm=play;
        if (beat.film) {
          const reading=el('details',{class:'palace-reading'},el('summary',{},'글로 장면 읽기'),words,sources,readStatus);
          invitation=el('p',{class:'palace-invite',role:'status'});
          const img=BO.palaceWatchImages?.[scene.photo] || 'assets/palace-watch/'+scene.photo+'.jpg';
          hero.replaceChildren(el('img',{src:img,alt:scene.place}));
          if (!chapter.beats[s.beat-1]?.options) {
            if (!Array.isArray(s.filmGuesses)) s.filmGuesses=[];
            const guesses=el('div',{class:'palace-options',role:'group','aria-label':scene.question});
            const sync=()=>{
              const guess=s.filmGuesses[s.chapter], picked=guess===0||guess===1;
              Array.from(guesses.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===guess)));
              playButton.textContent=picked?watchLabel:'어떻게 될지 예상하기';
              invitation.textContent=picked?'이제 네 예상과 실제로 일어난 일을 영상에서 비교해 봐요.':'어떻게 되었을지 먼저 예상해 보세요.';
            };
            scene.guesses.forEach((label,i)=>guesses.append(el('button',{class:'palace-option',on:{click:()=>{
              s.filmGuesses[s.chapter]=i;app.save();sync();playButton.focus();
            }}},label)));
            prediction=el('div',{},el('h2',{class:'palace-question'},scene.question),guesses);
            if(photoChapter){
              const direct=app.palaceWatch.young(s.chapter);
              prediction.append(el('button',{type:'button',class:'pf-action'+(direct?' pf-direct-photo':''),on:{click:afterFilmPhoto}},
                direct?'사진으로 살펴보기':photoChapter.place+' 사진으로 살펴보기'));
            }
            panel.append(prediction);
            sync();
          } else invitation.textContent='강물이 변한 뒤, 사람들과 바로는 어떻게 했을까요?';
          filmFooter=playButton;
          panel.append(invitation,notice,reading);
          next.textContent='글로 이어 보기';
          if(photoChapter){
            if(s[theme+'AfterFilm'])afterFilmPhoto();else showPhoto(photoChapter.before);
          }
          if(first && !startFilm && (s.firstShore==='jar'||s.firstShore==='bank'))shore(s.firstShore);
          else if(first)cue='palace-river';
        } else {
          panel.append(playButton,notice);
          const sync=()=>{playButton.hidden=s.choice!==beat.answer;};
          panel.querySelector('.palace-options').addEventListener('click',sync); sync();
        }
      }
      const previous = el('button', {class:'btn plain', on:{click:function () {
        const priorChapter=firstLine?s.chapter:s.chapter-1;
        const lines=chapters[priorChapter].beats;
        let n=firstLine?firstLine-1:lines.length-1;
        if(grouped && storyOnly(lines[n]))while(storyOnly(lines[n-1]))n--;
        go(priorChapter,n);
      }}}, '이전');
      previous.disabled = (revisit || s.chapter===0) && firstLine===0;
      const footer = el('div', {class:'sheet-foot pad palace-foot'}, tourNote, previous, next, filmFooter);
      if(filmFooter)footer.classList.add('palace-cinema-foot');
      if (final && !tour) {
        panel.append(el('p',{class:'palace-invite',id:'passover-preview-notice'},
          '어른용 미리보기예요. 목회자 감수 전이며 원정 조각과는 별개예요.'));
        panel.append(el('button', {class:'btn onpaper','aria-describedby':'passover-preview-notice',on:{click:function () {
          markRead(); detach(); s.finished = true; s.active = false; app.save(); app.openPassoverRoom(revisit);
        }}}, '유월절을 준비한 집 살펴보기'));
        if(!revisit)panel.append(el('button', {class:'palace-restart', on:{click:() => {markRead();go(0, 0);}}}, '첫 대화 다시 읽기'));
      }
      const when = beat.film ? '재앙 장면' : s.beat < filmIndex ? '재앙이 일어나기 전' : '재앙이 일어난 뒤';
      const section = el('main', {class:'palace-scroll'}, el('div', {class:'palace-headline'},
        el('p', {class:'palace-chapter'}, (s.chapter + 1) + ' / 10 · ' + when), heading, turnBar,
        fieldChapter ? el('div',{class:'pf-header-tools'},watch.bar,score.button) : watch.bar,
        (!fieldChapter && s.beat === 0 || beat.film && !photoChapter) ? el('p', {class:'watch-intro'}, '『탐험대 이야기』 최온 · ' + BO.palaceWatchScenes[s.chapter].call) : null), fieldChapter ? el('div',{class:'pf-scene'},hero,fieldSlot) : hero, panel);
      const readingMode=canPick?
        el('button',{type:'button',class:'pillbtn palace-mode','aria-pressed':String(tourPicker),
          title:'이번 장의 세 대목 중 보고 싶은 곳을 골라요.',on:{click:()=>{
            s.pickTurns=!tourPicker;
            stop();app.save();draw(false);
          }}},tourPicker?'하나씩 읽기':'대목 고르기'):
        tour?el('span', {}, '모세와 바로의 대화'):
        el('button',{type:'button',class:'pillbtn palace-mode','aria-pressed':String(grouped),
          title:'대화는 한곳에 모으고 영상과 단서 맞추기는 따로 봐요.',on:{click:()=>{
            main.groupWords=!grouped;
            stop();app.save();draw(false);
          }}}, grouped?'하나씩 읽기':'묶어 읽기');
      const nav = el('div', {class:'palace-nav pad'}, el('button', {class:'pillbtn', on:{click:exit}},
        from === 'passover' ? '← 탐험으로' : tour ? '← 원정 화면' : '← 돌아가기'), readingMode,
        el('button', {class:'pillbtn palace-river-link', on:{click:function () {
          detach(); app.openNile();
        }}}, '나일강 물길 탐험'));
      const screen=el('div', {class:'screen palace-screen'}, nav, section, footer, watch.dialog);
      // 아이 흉내 12~17판 (12-17): 할 일을 마친 뒤에도 아래 안내 글이 옛 할 일을 말하고 있었다 (흑암 어두운 방 사진 등).
      // 누르고 나면 보이는 안내 글만 지금 남은 할 일로 고치거나 숨긴다. 숨은 글은 지금처럼 '다음'을 누를 때만 나온다.
      // 사진 창 가운데 body에 붙는 것이 있어 문서 전체에서 듣고, 이 화면이 사라지면 스스로 뗀다.
      // 누름(click), 합성 click이 빠진 짧은 터치(pointerup, 떠나라고 한 밤 행렬), 손잡이를 자판으로 옮김(keyup, 메뚜기 바람).
      if (tour) {
        const noteEvents=['click','pointerup','keyup'];
        const refreshNote=()=>setTimeout(()=>{
          if(!tourNote.isConnected){for(const type of noteEvents)document.removeEventListener(type,refreshNote,true);return;}
          if(tourNote.hidden)return;
          const need=tourNeed();
          tourNote.hidden=!need;tourNote.textContent=need?'『탐험대 이야기』 '+need:'';
        },0);
        for(const type of noteEvents)document.addEventListener(type,refreshNote,true);
      }
      if(tourPicker)screen.classList.add('palace-tour-turns');
      if(fieldChapter){
        score.button.classList.add('pf-music');
        for(const event of ['pointerdown','keydown','click'])screen.addEventListener(event,score.gesture,true);
        syncScore();
      }
      app.show(screen);
      if (tour) app.campaignNote?.(entryChapter, tourNeed() || '읽던 곳 · ' + beat.ref);
      if (focus) heading.focus({preventScroll:true});
      else if (!tour || canPick) readingMode.focus({preventScroll:true});
      // 집 사진으로 바로 돌아온 작은 화면에서는 하단 진행 줄이 쉬기를 가릴 수 있다.
      if (focus && theme==='midnight' && beat.film && s.midnightAfterFilm && app.state.tier==='t1') {
        const rest=fieldSlot.querySelector('.midnight-breathe');
        if (rest) queueMicrotask(()=>{
          if (!rest.isConnected || document.activeElement!==heading || startFilm) return;
          if (rest.getBoundingClientRect().bottom>footer.getBoundingClientRect().top) {
            rest.focus({preventScroll:true});
            rest.scrollIntoView({block:'nearest',inline:'nearest'});
          }
        });
      }
      // 아이 흉내 51판 (12-17, 고침 57): 왕궁 대화를 따로 읽을 때 '단서 맞추기'에 막 오면, 개구리 장(390×844)은 답 단추 둘이
      // 하단 진행 줄 밑에 가려져 잠긴 '다음'만 보였다. 원정의 '떠나라고 한 밤'도 320×568에서 같았다.
      // 맞는 답을 아직 고르지 않았으면 답 단추가 진행 줄 위에 보이게 읽는 칸을 민다. 이미 보이면 그대로다.
      // 고침 59 (12-18): 처음에는 8~10세만 밀었다. 아이 흉내 55·56판(11~13세·14~19세)도 같은 자리에서 답 단추를 못 찾고
      // 고른 탭만 거듭 누르다 선택 놀이로 빠져, 모든 나이로 넓혔다.
      if (focus && beat.options && s.choice!==beat.answer) {
        const choices=panel.querySelector('.palace-options');
        if (choices) queueMicrotask(()=>{
          if (!choices.isConnected || startFilm) return;
          const hidden=choices.getBoundingClientRect().bottom-footer.getBoundingClientRect().top;
          if (hidden>0) section.scrollTop+=hidden+12;
        });
      }
      watch.resume();
      if (startFilm) playFilm?.();
    }
    if (s.finished && s.chapter === chapters.length - 1 && s.beat === chapters[s.chapter].beats.length - 1) {
      // 끝에서 나간 다음에는 아이가 다시 처음부터 읽을 수 있다.
      s.finished = false;
      if(entryChapter!==undefined)go(entryChapter,0);else go(0,0);
    } else draw(true);
  }
  app.palace = {open, resuming:() => valid(app.state.palace) && app.state.palace.active === true};
})();
