/* 2D 시범판의 저장과 공통 도구. */
(function () {
  'use strict';
  var C = BO.content, IC = BO.icons, ART = BO.art || {};
  var KEY = 'bo_demo_v1';
  var root = document.getElementById('app');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 저장 (이 기기에만, 실패해도 게임은 돌아간다) ── */
  function fresh() { return { v: 1, tier: null, char: null, done: {}, cards: [], notes: {}, routed: false }; }
  function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function validSave(saved) {
    if (!isRecord(saved) || saved.v !== 1) return false;
    var unselected = saved.tier === null && saved.char === null;
    var selected = C.tiers.some(function (tier) { return tier.id === saved.tier; }) &&
      typeof saved.char === 'string' && Object.prototype.hasOwnProperty.call(C.chars, saved.char);
    return (unselected || selected) &&
      typeof saved.routed === 'boolean' &&
      isRecord(saved.done) && Object.keys(saved.done).every(function (id) { return typeof saved.done[id] === 'boolean'; }) &&
      Array.isArray(saved.cards) && saved.cards.every(function (card) {
        return isRecord(card) && typeof card.ref === 'string' && typeof card.title === 'string' &&
          typeof card.scene === 'string' && typeof card.bonus === 'boolean';
      }) &&
      isRecord(saved.notes) && Object.keys(saved.notes).every(function (id) {
        return typeof saved.notes[id] === 'string';
      });
  }
  /* 내용 수정으로 장면 id가 바뀌거나 빠져도 그 장면의 메모 때문에 2D 기록 전체를 버리지 않는다 (12-16 저장 점검 H5).
     지금 없는 장면의 메모는 oldNotes로 옮겨 그대로 남긴다. 장면이 다시 생기면 손으로 되찾을 수 있다. */
  function keepOldNotes(saved) {
    Object.keys(saved.notes).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(C.scenes, id)) return;
      if (!isRecord(saved.oldNotes)) saved.oldNotes = {};
      saved.oldNotes[id] = saved.notes[id];
      delete saved.notes[id];
    });
    return saved;
  }
  var previousSave = null, damagedSave = false;
  function load() {
    try {
      previousSave = localStorage.getItem(KEY);
      var saved = JSON.parse(previousSave);
      if (validSave(saved)) return keepOldNotes(saved);
    } catch (e) { /* 저장 값이 깨졌거나 저장소를 열 수 없는 환경 */ }
    damagedSave = previousSave !== null;
    return fresh();
  }
  function save() {
    try {
      // 오래 열어 둔 탭이 다른 탭의 새 탐험을 덮지 않게 한다.
      if (localStorage.getItem(KEY) !== previousSave) {
        window.OnyouCampaign?.warnStorage('stale');
        return false;
      }
      var data = JSON.stringify(app.state);
      if (data === previousSave) return true;
      // 보관 칸은 세 개 (원정 길·고센과 같다). 한 기기에서 두 번째로 못 읽는 일이 생겨도 새 기록을 이어 쓴다 (12-16 저장 점검 H5).
      if (damagedSave && !window.OnyouCampaign?.keepUnreadable(KEY, previousSave, 3)) throw Error('기존 기록 보존');
      localStorage.setItem(KEY, data);
      previousSave = data;
      if (damagedSave) window.OnyouCampaign.warnStorage('damaged');
      damagedSave = false;
      return true;
    } catch (e) {
      window.OnyouCampaign?.warnStorage('full');
      return false;
    }
  }

  /* ── 작은 도구 ── */
  function el(tag, props) {
    var n = document.createElement(tag), i, k;
    props = props || {};
    for (k in props) {
      if (k === 'class') n.className = props[k];
      else if (k === 'text') n.textContent = props[k];
      else if (k === 'html') n.innerHTML = props[k];
      else if (k === 'on') { for (var ev in props.on) n.addEventListener(ev, props.on[ev]); }
      else if (props[k] !== null && props[k] !== undefined && props[k] !== false) n.setAttribute(k, props[k]);
    }
    for (i = 2; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }
  function add(n, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(function (x) { add(n, x); });
    else n.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
  function tapAfterDrag(button) {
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
  function tx(v) { return typeof v === 'string' ? v : (v[app.state.tier] || v.t2); }
  var uriCache = {};
  function uri(key) {
    if (!ART[key]) return '';
    if (BO.rasterURLs && BO.rasterURLs[key]) return BO.rasterURLs[key];
    return uriCache[key] || (uriCache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART[key]));
  }
  function pic(key, cls, alt) {
    if (!ART[key]) return el('span', { class: (cls || '') + ' noart', 'aria-hidden': 'true' });
    return el('img', { class: cls || '', src: uri(key), alt: alt || '' });
  }
  function icon(name) { var s = el('span', { html: IC[name] || '' }); return s.firstChild; }
  function refChip(ref, dark) { return el('span', { class: 'ref' + (dark ? ' dark' : '') }, icon('bookline'), ref); }
  function show(node) {
    root.className = 'app ' + (app.state.tier || 't2');
    root.replaceChildren(node);
  }
  function tierInfo() { return C.tiers.filter(function (t) { return t.id === app.state.tier; })[0]; }
  function bookName(ref) {
    return ref.replace(/^출 /, '출애굽기 ').replace(/^창 /, '창세기 ').replace(/^수 /, '여호수아 ').replace(/(\d+):/, '$1장 ').replace(/$/, '절');
  }
  /* ── 시간 이동 연출 ── */
  function warp(kicker, title, sub, then) {
    var o = el('div', { class: 'warp sky fadein', role: 'status' },
      el('div', { class: 'in' },
        pic('timemachine', '', ''),
        el('div', { class: 'k', text: kicker }),
        el('h2', { text: title }),
        sub ? el('p', { text: sub }) : null));
    root.appendChild(o);
    setTimeout(then, reduced ? 700 : 1700);
  }

  var app = BO.app2d = {
    state: load(), fresh: fresh, save: save,
    el: el, add: add, tapAfterDrag: tapAfterDrag, tx: tx, pic: pic, icon: icon, refChip: refChip,
    show: show, tierInfo: tierInfo, bookName: bookName, warp: warp
  };
})();
