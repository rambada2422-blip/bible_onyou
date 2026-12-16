/* N6. 사진 두 장을 찍은 뒤에만 여는 탐험대의 관찰 영상.
 * 원래 수첩, 사진 지도, 추리 단계, 카메라에는 손대지 않는다. */
window.BO3D = window.BO3D || {};
(function () {
  'use strict';
  function button(G) {
    if (!G.mapPhoto(G.clue.bed) || !G.mapPhoto(G.clue.people)) return null;
    var entry = G.el('button', {type:'button', class:'js6-open', 'aria-haspopup':'dialog',
      on:{click:function () { if (!document.querySelector('.js6')) open(G, entry); }}},
      G.el('span',{text:'내 사진 두 장과 영상 견주기'}), G.el('b',{text:'8초'}));
    return entry;
  }
  function open(G, entry) {
    var el = G.el, audio = G.FX && G.FX.audio;
    var original = audio && audio.levels(), timer, raf, stepEnd, attempt = 0, lastStep = 0;
    var shot = -1, lastFootfall = -1, closed = false, failed = false, still = false;
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var source = 'assets/jordan-observation.mp4';
    var movie = el('video',{playsinline:'', muted:'', preload:'auto', disablepictureinpicture:'',
      'aria-label':'탐험대가 본 강바닥과 건너는 무리', 'aria-describedby':'js6-caption'});
    movie.muted = true;
    var cue = el('span',{class:'js6-cue','aria-hidden':'true'});
    var find = el('span',{class:'js6-find','aria-hidden':'true',hidden:''});
    var caption = el('p',{id:'js6-caption',role:'status'});
    var notice = el('div',{class:'js6-notice',role:'status'});
    var bar = el('progress',{max:8,value:0,'aria-label':'영상 진행'});
    var play = el('button',{type:'button',text:'재생',on:{click:toggle}});
    var sound = el('button',{type:'button',hidden:!audio ? '' : null,on:{click:function () {
      G.snd.click(); syncSound();
      if (!audio.isMuted()) audio.start();
    }}});
    var leave = el('button',{type:'button',text:'건너뛰기',on:{click:close}});
    var photos = ['bed','people'].map(function (id,i) {
      var name = i ? '왼쪽 건너는 길' : '오른쪽 강바닥';
      return el('button',{type:'button','aria-label':'내 사진과 멈춰 보기 · '+name,on:{click:function () {
        if (closed || failed || movie.readyState < 1) return;
        pause();
        // 비교는 정지 화면이다. 다시 재생하면 원래 순서와 속도로 처음부터 본다.
        still = true;
        movie.currentTime = i ? 5.625 : 2.65;
        mark(movie.currentTime); controls();
      }}},el('img',{src:G.clue[id],alt:'내가 찍은 '+name,width:220,height:220}),
      el('b',{text:i?'② 왼쪽 사람들':'① 오른쪽 강바닥'}));
    });
    var dialog = el('dialog',{class:'js6','aria-labelledby':'js6-title'},
      el('h2',{id:'js6-title',text:'탐험대 관찰 영상 · 8초'}),
      el('div',{class:'js6-film'},movie,cue,find,notice,bar),caption,
      el('div',{class:'js6-pair'},photos),
      el('small',{text:reduced?'내 사진을 눌러 멈춘 장면과 견줘요.':'내 사진을 눌러 같은 자리를 찾아요.'}),
      el('div',{class:'js6-controls'},play,sound,leave));

    function mark(t) {
      var next = t < 3.5 ? 0 : 1;
      bar.value = t;
      if (shot === next) return;
      shot = next;
      photos.forEach(function (p,i) { p.setAttribute('aria-pressed', String(i === shot)); });
      cue.textContent = shot ? '② 왼쪽' : '① 오른쪽';
      caption.textContent = shot ? '② 앞줄의 발이 번갈아 땅을 디뎌요.' : '① 갈대 너머에 마른 강바닥이 보여요.';
    }
    function stopSound() {
      if (stepEnd) stepEnd();
      stepEnd = null;
    }
    function syncSound() {
      if (!audio) return;
      var off = audio.isMuted();
      sound.textContent = off ? '소리 켜기' : '소리 끄기';
      if (off || movie.paused || document.hidden || movie.readyState < 3) silence();
      else audio.glide('scene',original ? original.scene : 1,0.08);
    }
    function silence() {
      stopSound();
      if (audio) audio.glide('scene',0,0);
    }
    function controls() {
      // 정지 화면에서만 수첩의 번호와 같은 색의 모서리를 댄다. 사용자의 촬영 시점은 저장하지 않는다.
      // 2.65초의 (58,-6) 강바닥과 5.625초·8초의 앞줄 129번 인물 발밑을 영상에 투영한 자리.
      find.hidden = failed || !(still || movie.ended);
      if (!find.hidden) {
        find.style.left = movie.ended ? '87%' : shot ? '78%' : '56%';
        find.style.top = movie.ended ? '74%' : shot ? '79%' : '52%';
      }
      play.textContent = failed ? '재시도' : (still || movie.ended) ? '다시 보기' :
        !movie.paused ? '일시정지' : movie.currentTime ? '이어 보기' : '재생';
      leave.textContent = movie.ended || still ? '수첩으로' : '건너뛰기';
    }
    function stepAt(t) {
      // tools/art/jordan-observation.js의 129번 모델. 1.2 m/s, 신장의 0.625배마다 한 주기.
      return t < 3.5 ? 0 : Math.floor(((t-3.5)*1.2/(0.625*1.722076864)+0.11)*2);
    }
    function tick() {
      if (closed || movie.paused || failed || document.hidden) return;
      var t = movie.currentTime, step = stepAt(t);
      mark(t);
      // 느린 기기에서 놓친 발소리를 한꺼번에 울리지 않는다.
      if (t < 8 && step > lastStep && t - lastFootfall >= 0.22 && audio && !audio.isMuted()) {
        stopSound();
        stepEnd = audio.sandStep(step % 2 === 0);
        lastFootfall = t;
      }
      lastStep = step;
      raf = requestAnimationFrame(tick);
    }
    function message(text) {
      notice.hidden = !text;
      notice.textContent = text;
    }
    function wait() {
      if (closed || failed) return;
      silence();
      clearTimeout(timer);
      message('영상을 불러오는 중이에요.');
      timer = setTimeout(fail,15000);
    }
    function pause() {
      ++attempt;
      cancelAnimationFrame(raf); clearTimeout(timer);
      movie.pause(); silence(); controls();
      if (!failed) message('');
    }
    function fail() {
      if (closed || failed) return;
      failed = true;
      pause();
      message('영상을 열 수 없어요. 다시 시도하거나 수첩으로 돌아가세요.');
    }
    function load() {
      failed = still = false;
      mark(0); wait();
      movie.src = source;
      movie.load();
    }
    function toggle() {
      if (closed) return;
      if (failed) load();
      else if (!movie.paused) { pause(); return; }
      if (still || movie.ended) { movie.currentTime = 0; still = false; mark(0); }
      if (audio && !audio.isMuted()) { audio.start(); silence(); }
      var current = ++attempt;
      if (movie.readyState < 3) wait();
      movie.play().catch(function () { if (current === attempt) fail(); });
      controls();
    }
    function hide() { if (document.hidden) pause(); }
    function close() {
      if (closed) return;
      closed = true;
      pause();
      observer.disconnect();
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',close);
      movie.removeAttribute('src'); movie.load();
      if (audio) audio.glide('scene',original ? original.scene : 1,0.08);
      if (dialog.open) dialog.close();
      dialog.remove();
      if (entry.isConnected) entry.focus({preventScroll:true});
    }
    movie.onwaiting = wait;
    movie.onerror = fail;
    movie.oncanplay = function () {
      if (closed || failed) return;
      clearTimeout(timer);
      message('');
    };
    movie.onplaying = function () {
      if (closed || failed || movie.paused) return;
      if (document.hidden) { pause(); return; }
      syncSound();
      cancelAnimationFrame(raf);
      lastStep = stepAt(movie.currentTime);
      lastFootfall = -1;
      controls(); tick();
    };
    movie.onpause = function () { if (!closed && movie.paused) { silence(); controls(); } };
    movie.onended = function () { if (!closed) { mark(8); pause(); } };
    dialog.oncancel = function (e) { e.preventDefault(); close(); };
    dialog.onclose = close;
    var observer = new MutationObserver(syncSound);
    if (audio) observer.observe(G.snd,{attributes:true,attributeFilter:['aria-pressed']});
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',close);
    document.body.appendChild(dialog);
    dialog.showModal();
    play.focus({preventScroll:true});
    syncSound(); load();
  }
  BO3D.jordanStory = {button:button};
})();
