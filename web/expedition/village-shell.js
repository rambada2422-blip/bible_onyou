/* 고센 마을 창 (최종판 P5, 12-16). 원정 지도(#road-goshen) 위에 3D 고센 마을을 한 겹 띄운다.
   마을은 web/goshen의 같은 3D 현장(world.js)을 쓴다. 묶음판은 #packed-village 사본을, 원본은 goshen/index.html을 연다.
   마을이 보내는 말: ready(그려짐) · puzzle(수첩 모형 펴기) · gear(다음 현장 준비) · close(지도로) · nogl(3D를 못 그림).
   창을 닫을 때는 종이 넘김(0.22초)을 보이고, 닫은 손가락의 남은 이벤트만 거르고 지도를 새로 누르면 바로 받는다 (GPT C 움직임표). */
(function () {
  'use strict';
  const key = 'onyou.goshen-village.v1';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shell = null, frame = null, wipe = null, handler = null, failed = false, closing = false, readyTimer = 0, waiting = false;
  // 화면 방식은 현재 주소에만 남긴다. 같은 기기의 다른 아이와 마을 기록을 함께 바꾸지 않는다.
  let preferPaper = new URLSearchParams(location.search).get('village') === 'paper';
  function setPaper(value) {
    if (preferPaper === value) return;
    preferPaper = value;
    const url = new URL(location.href);
    if (value) url.searchParams.set('village', 'paper');
    else url.searchParams.delete('village');
    try { history.replaceState(history.state, '', url.href); } catch (_) {}
  }
  function step() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return saved && saved.v === 1 && typeof saved.step === 'string' ? saved.step : null;
    } catch (_) { return null; }
  }
  function swallow() {
    // The iframe's final release can arrive on the newly exposed map.
    // A press that began on the map is already a separate action.
    const fingers = new Set(), controller = new AbortController();
    const listen = (type, fn) => document.addEventListener(type, fn, {capture:true,signal:controller.signal});
    const block = e => {e.preventDefault();e.stopImmediatePropagation();};
    let releasedOn = null;
    listen('pointerdown', e => {fingers.add(e.pointerId);releasedOn=null;});
    listen('pointercancel', e => fingers.delete(e.pointerId));
    listen('pointerup', e => {
      if (fingers.delete(e.pointerId)) releasedOn=e.target;
      else block(e);
    });
    listen('click', e => {
      if (e.detail && !releasedOn?.contains(e.target) && !e.target.contains(releasedOn)) block(e);
      releasedOn=null;
    });
    listen('keydown', e => {if (e.repeat) block(e);});
    setTimeout(() => controller.abort(), 250);
  }
  function reveal() {
    clearTimeout(readyTimer);
    if (shell) shell.dataset.state = 'ready';
  }
  // 마을이 2.5초 안에 'ready'를 못 보내면 종이만 걷고 '원정 지도로' 단추는 남긴다 (마을이 끝내 안 그려져도 나갈 수 있게, 12-17).
  function uncover() {
    if (shell && shell.dataset.state === 'loading') shell.dataset.state = 'shown';
  }
  function build() {
    shell = document.createElement('dialog');
    shell.id = 'village-shell';
    shell.setAttribute('aria-label', '고센 마을 탐험');
    const leave = document.createElement('button');
    leave.type = 'button'; leave.id = 'leave-village'; leave.textContent = '원정 지도로';
    wipe = document.createElement('div');
    wipe.className = 'vs-wipe'; wipe.setAttribute('aria-hidden', 'true');
    wipe.innerHTML = '<span>고센 마을</span>';
    const choice = document.createElement('div');
    choice.className = 'vs-choice';
    const note = document.createElement('div');
    note.className = 'vs-wait-note';
    note.id = 'vs-wait-note';
    note.setAttribute('role', 'status');
    const face = document.querySelector('.rd-friend-face');
    if (face) {
      const portrait = document.createElement('img');
      portrait.alt = '';
      portrait.src = face.src;
      note.append(portrait);
    }
    const words = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = '고센 마을을 여는 중…';
    const detail = document.createElement('span');
    detail.textContent = '기다리는 동안 수첩에서 수레를 밀 수 있어.';
    words.append(title, detail);
    note.append(words);
    const paper = document.createElement('span');
    paper.className = 'vs-paper-label';
    paper.textContent = '수첩으로 먼저 놀기';
    const map = document.createElement('span');
    map.className = 'vs-map-label';
    map.textContent = leave.textContent;
    leave.replaceChildren(map, paper);
    choice.append(note, leave);
    shell.append(choice, wipe);
    document.body.append(shell);
    leave.addEventListener('click', () => close(shell.dataset.state === 'shown' ? 'paper' : 'close'));
    shell.addEventListener('cancel', event => { event.preventDefault(); close('close'); });
    addEventListener('message', event => {
      if (!shell.open || closing || event.source !== frame.contentWindow) return;
      const data = event.data;
      if (!data || data.type !== 'onyou-village') return;
      if (data.step === 'ready') { reveal(); return; }
      if (data.step === 'nogl') { failed = true; close('nogl'); return; }
      if (['puzzle', 'paper', 'gear', 'close'].includes(data.step)) close(data.step);
    });
  }
  function load() {
    const packed = document.getElementById('packed-village');
    if (packed) { frame.srcdoc = JSON.parse(packed.textContent); return; }
    // 한 파일 판을 마을 주소(#road-goshen)로 바로 열면 이 줄이 문서 끝에 묶어 둔 마을 사본보다 먼저 돈다.
    // 문서를 다 읽은 뒤 다시 찾고, 그래도 없을 때만 곁의 마을 파일을 연다 (12-17: 한 파일만 있으면 빈 화면이던 것).
    if (document.readyState === 'loading') {
      // 다 읽기 전에 창을 닫았다 다시 열어도 한 번만 기다린다.
      if (!waiting) {
        waiting = true;
        document.addEventListener('DOMContentLoaded', () => { waiting = false; if (shell && shell.open && !closing) load(); }, {once: true});
      }
      return;
    }
    // 원본 폴더(web/)에서는 goshen/index.html, 사이트 묶음에서는 goshen.html이 같은 마을이다.
    frame.src = document.querySelector('script[src$="expedition/road.js"]') ? 'goshen/index.html?mission=village' : 'goshen.html?mission=village';
  }
  function open(onClose) {
    if (failed || closing) return false;
    if (!shell) build();
    if (shell.open) return true;
    setPaper(false);
    handler = onClose;
    shell.dataset.state = 'loading';
    frame = document.createElement('iframe');
    frame.id = 'village-frame'; frame.title = '고센 마을';
    shell.insertBefore(frame,wipe);
    load();
    shell.showModal();
    // 그림이 늦게 와도 2.5초 뒤에는 종이를 걷는다 (마을이 'ready'를 못 보낸 경우). 나가는 단추는 마을이 'ready'를 보낼 때까지 둔다.
    readyTimer = setTimeout(uncover, 2500);
    return true;
  }
  function close(reason) {
    if (!shell || !shell.open || closing) return;
    if (reason === 'paper') setPaper(true);
    closing = true;
    clearTimeout(readyTimer);
    shell.dataset.state = 'closing';
    setTimeout(() => {
      shell.close();
      // Removing this browsing context avoids a blank iframe entry in the Back history.
      frame.remove();
      frame = null;
      closing = false;
      // 3D를 못 그려 창이 스스로 닫힐 때(nogl)는 닫은 손가락이 없으니 입력을 버리지 않는다.
      if (reason !== 'nogl') swallow();
      const done = handler; handler = null;
      done?.(reason);
    }, reduced() ? 0 : 220);
  }
  window.VillageShell = {
    open, close, step,
    get prefersPaper() { return preferPaper; },
    get failed() { return failed; },
    get isOpen() { return Boolean(shell && shell.open); }
  };
})();
