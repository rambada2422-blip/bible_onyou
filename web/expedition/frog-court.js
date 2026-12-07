/* 둘째 재앙 · 가족 카드 뒤에 여는 기록 수첩 (카드 frog-court-witness. 화면 제목은 "둘째 재앙 기록 수첩").
 * 본문과 차례의 기준: docs/출애굽기/원고/07_개구리가_들어온_집.md (3판, 목회자 미감수).
 * 수첩 전체가 『탐험대 이야기』이므로 머리말(eyebrow)에 한 번 표시한다. 성경에서 온 글에는 장절을 붙인다.
 * 이 모듈은 수첩 안의 진척만 다룬다. 본편 정답·보상·가족 카드·도감·다음 미션 해금은 바꾸지 않는다.
 *
 * window.FrogCourt.open(root, {tier, verses, saved, endingSeen, familySeen, userOptIn, onChange, onComplete, onClose})
 *   - endingSeen·familySeen·userOptIn이 모두 정확히 true일 때만 그린다. 아니면 아무것도 그리지 않고 콜백도 부르지 않는다.
 *   - tier: 0(8~10세) · 1(11~13세) · 2(14~19세). 그 밖의 값이면 열지 않는다.
 *   - verses: {'8:7': '…', '8:8': '…', '8:12': '…', '8:15': '…'} 본편이 가진 원문. 화면에는 언제나 아래 FALLBACK(07 원고 2절의
 *     확정 원문)만 쓴다. 넘겨받은 글이 이와 다르면 화면에 쓰지 않고 console.warn만 남긴다 (본편 원문 파일이 아직 틀릴 수 있다).
 *   - saved: 앞서 onChange로 받은 값. 같은 tier의 맞는 연결만 되살린다.
 *   - onChange(state): 수첩 안의 진척이 바뀔 때. onComplete(state): 마지막 칸을 처음 이었을 때 한 번만.
 */
(function () {
  'use strict';

  const CREDIT = '성경전서 개역한글판 © 대한성서공회 1961';
  const TAG = '『탐험대 이야기』';
  // 07 원고 2절 원문 표의 확정 표기 (대한성서공회 누리집 version=HAN, 2026-12-02 대조).
  const FALLBACK = Object.freeze({
    '8:7': '술객들도 자기 술법대로 이와 같이 행하여 개구리로 애굽 땅에 올라오게 하였더라',
    '8:8': '바로가 모세와 아론을 불러 이르되 여호와께 구하여 개구리를 나와 내 백성에게서 떠나게 하라 내가 이 백성을 보내리니 그들이 여호와께 희생을 드릴 것이니라',
    '8:12': '모세와 아론이 바로를 떠나 나가서 바로에게 내리신 개구리에 대하여 모세가 여호와께 간구하매',
    '8:15': '그러나 바로가 숨을 통할 수 있음을 볼 때에 그 마음을 완강케 하여 그들을 듣지 아니하였으니 여호와의 말씀과 같더라'
  });
  // 기록 칸. 올바른 쌍: 8:7/imitate, 8:8/plea, 8:12/prayer, 8:15/refusal.
  const WITNESS = Object.freeze({
    imitate: { ref: '8:7', label: '술객들이 한 일' },
    plea: { ref: '8:8', label: '바로가 한 부탁' },
    prayer: { ref: '8:12', label: '모세가 한 간구' },
    refusal: { ref: '8:15', label: '그 뒤 바로가 한 일' }
  });
  // 8~10세는 원문 대신 장절이 붙은 자체 풀이와 그림 한 장을 본다.
  const PLAIN = Object.freeze({
    '8:8': '바로는 모세와 아론에게, 여호와께 기도해서 개구리가 물러가게 해 달라고 부탁했어요. 그러면 백성을 보내 주겠다고 했어요.',
    '8:12': '모세는 바로를 떠나 나가서, 여호와께 간절히 기도했어요.'
  });
  const TIERS = Object.freeze([
    { slots: ['plea'], notes: ['8:12', '8:8'],
      intro: '휴의 수첩에 바로가 한 부탁을 적어 둘 칸이 있어요. 맞는 쪽지를 골라 칸에 붙여요.',
      done: '수첩에 바로가 한 부탁을 적었어요.' },
    { slots: ['plea', 'prayer'], notes: ['8:12', '8:8'],
      intro: '바로가 한 부탁과 모세가 한 간구를 수첩의 두 칸에 나눠 적어요. 쪽지를 짚으면 그 절의 말씀이 보여요.',
      done: '수첩에 바로의 부탁과 모세의 간구를 나눠 적었어요.' },
    { slots: ['imitate', 'plea', 'prayer', 'refusal'], notes: ['8:12', '8:15', '8:7', '8:8'],
      intro: '둘째 재앙 동안 있었던 네 가지 일을 수첩의 네 칸에 이어요. 쪽지를 짚으면 그 절의 말씀이 보여요.',
      done: '네 칸을 모두 이었어요. 둘째 재앙 동안 있었던 일이 차례대로 수첩에 남았어요.' }
  ]);
  const MSG = Object.freeze({
    how: '쪽지를 먼저 짚고, 그다음 붙일 칸을 짚어요.',
    picked: '쪽지를 골랐어요. 이제 붙일 칸을 짚어요.',
    needNote: '쪽지를 먼저 짚어요.',
    wrong0: '이 쪽지는 모세가 한 기도예요. 바로가 한 부탁이 적힌 쪽지를 찾아봐요.',
    wrong: '이 쪽지는 이 칸의 일이 아니에요. 쪽지의 말씀을 다시 읽고 맞는 칸을 찾아봐요.',
    right: '수첩에 붙였어요.',
    again: '다시 이어 보기',
    close: '수첩 닫기'
  });
  // 그림 한 장 (8~10세, 바로의 부탁 8:8만). 하나님은 그리지 않는다. 장소나 기도한 지점, 본문에 없는 몸짓도 그리지 않는다.
  const PICTURE = Object.freeze({
    '8:8': '<svg viewBox="0 0 96 72" aria-hidden="true"><rect x="2" y="2" width="92" height="68" rx="9" fill="#efe3c5"/><path d="M22 58v-20q0-11 11-11h4q11 0 11 11v20z" fill="#3d6f8a"/><circle cx="35" cy="20" r="8" fill="#c98f5f"/><path d="M27 14l3-7 5 5 5-5 3 7z" fill="#d9a53a"/><path d="M56 14h30a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H66l-8 7 1-7h-3a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5z" fill="#fff9ea" stroke="#8a6a3a"/><circle cx="63" cy="26" r="3" fill="#5f8a3a"/><circle cx="72" cy="26" r="3" fill="#5f8a3a"/><circle cx="81" cy="26" r="3" fill="#5f8a3a"/></svg>'
  });
  const ALT = Object.freeze({ '8:8': '부탁하는 바로의 그림' });

  function injectStyle(doc) {
    if (doc.getElementById('frog-court-style')) return;
    const css = `
.fc{font:16px/1.5 system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#22332f;background:#fff9eb;border:1px solid #bbad8b;border-radius:16px;padding:clamp(14px,3.5vw,24px);max-width:560px;margin:0 auto;box-sizing:border-box}
.fc *{box-sizing:border-box}
.fc .fc-eyebrow{margin:0;color:#785324;font-size:.78rem;font-weight:700;letter-spacing:.06em}
.fc h2{margin:.2em 0 .35em;font-size:clamp(1.35rem,4.5vw,1.9rem);font-family:"Noto Serif CJK KR","AppleMyungjo",Batang,serif}
.fc p{margin:.4em 0}
.fc .fc-how{color:#55645c;font-size:.92rem}
.fc h3{margin:.9em 0 .35em;font-size:.95rem;color:#5b4423}
.fc-notes,.fc-slots{display:grid;gap:8px}
.fc-notes{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}
.fc button{font:inherit;cursor:pointer;min-height:44px;border-radius:10px;-webkit-tap-highlight-color:transparent}
.fc button:focus-visible{outline:3px solid #c98a1c;outline-offset:2px}
.fc-note{border:1px dashed #a88d5a;background:#fffdf5;color:#2b3a33;padding:8px 10px;text-align:left;display:grid;gap:4px;justify-items:start}
.fc-note svg{width:100%;max-width:120px;height:auto}
.fc-note[aria-pressed="true"]{border:2px solid #c98a1c;background:#fff1c7}
.fc-note[disabled]{opacity:.45;cursor:default}
.fc-ref{font-weight:750}
.fc-read{min-height:3.2em;border-left:3px solid #b98a45;background:#efe8d5;padding:8px 12px;border-radius:0 8px 8px 0;margin-top:10px}
.fc-read:empty{display:none}
.fc-read blockquote{margin:0;white-space:pre-line}
.fc-credit{display:block;font-size:.75rem;color:#55665c;margin-top:4px}
.fc-slot{border:1px solid #6f8a7a;background:#284742;color:#fff5de;padding:10px 12px;text-align:left;display:grid;gap:4px}
.fc-slot[data-filled="true"]{background:#e9f1e2;color:#22332f;border-color:#7e9b6f;cursor:default}
.fc-slot small{font-size:.86rem;line-height:1.4}
.fc-credit-line{font-size:.75rem;color:#55665c;margin:6px 0 0}
.fc-status{min-height:1.5em;margin-top:10px;color:#6a4a1d;font-weight:650}
.fc-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.fc-actions button{border:1px solid #8a7a55;background:#173237;color:#fff5de;padding:8px 16px}
.fc-actions .fc-primary{background:#f1ca7b;color:#25302a;border-color:#d9b062}
@media (max-width:360px){.fc-notes{grid-template-columns:1fr 1fr}.fc{font-size:15px}}`;
    const style = doc.createElement('style');
    style.id = 'frog-court-style';
    style.textContent = css;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function el(doc, tag, attrs, text) {
    const node = doc.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      if (attrs[k] === false || attrs[k] == null) continue;
      node.setAttribute(k, attrs[k] === true ? '' : String(attrs[k]));
    }
    if (text != null) node.textContent = text;
    return node;
  }
  function safe(fn, value) {
    if (typeof fn !== 'function') return;
    try { fn(value); } catch (err) { if (window.console) console.error('FrogCourt callback', err); }
  }
  function copy(state) { return { v: 1, tier: state.tier, links: Object.assign({}, state.links), done: state.done }; }

  // 앞서 저장한 값에서 같은 tier의 '맞는 연결'만 되살린다. 틀린 값이나 다른 tier의 값은 버린다.
  function restore(saved, tier) {
    const plan = TIERS[tier];
    const state = { tier, links: {}, done: false };
    if (!saved || typeof saved !== 'object' || saved.tier !== tier) return state;
    const links = saved.links && typeof saved.links === 'object' ? saved.links : {};
    for (const slot of plan.slots) if (links[slot] === WITNESS[slot].ref) state.links[slot] = links[slot];
    state.done = saved.done === true;
    return state;
  }

  const instances = new WeakMap();
  let serial = 0;

  function open(root, options) {
    const opts = options || {};
    const closed = { open: false, close() {}, state() { return null; } };
    if (!root || root.nodeType !== 1) return closed;
    const prior = instances.get(root);
    if (prior) prior.close(true);
    // 세 조건이 모두 정확히 true일 때만 연다. 닫힌 상태에서는 아무것도 그리지 않고 콜백도 부르지 않는다.
    if (opts.endingSeen !== true || opts.familySeen !== true || opts.userOptIn !== true) return closed;
    const tier = opts.tier;
    if (tier !== 0 && tier !== 1 && tier !== 2) return closed;

    const doc = root.ownerDocument;
    injectStyle(doc);
    const plan = TIERS[tier];
    const verses = FALLBACK;
    if (opts.verses && typeof opts.verses === 'object') {
      for (const ref of Object.keys(FALLBACK)) {
        const given = opts.verses[ref];
        if (typeof given === 'string' && given !== FALLBACK[ref] && window.console) {
          console.warn('FrogCourt: 넘겨받은 ' + ref + ' 원문이 1961판 확정 표기와 달라 화면에 쓰지 않는다.');
        }
      }
    }
    const state = restore(opts.saved, tier);
    let selected = null;
    let alive = true;

    const titleId = 'fc-title-' + (++serial);
    const box = el(doc, 'section', { class: 'fc', role: 'region', 'aria-labelledby': titleId, 'data-tier': tier });
    box.append(
      el(doc, 'p', { class: 'fc-eyebrow' }, TAG + ' · 선택 활동 · 출애굽기 8장'),
      el(doc, 'h2', { id: titleId }, '둘째 재앙 기록 수첩'),
      el(doc, 'p', null, plan.intro),
      el(doc, 'p', { class: 'fc-how' }, MSG.how)
    );
    box.append(el(doc, 'h3', null, '증거 쪽지'));
    const noteWrap = el(doc, 'div', { class: 'fc-notes', role: 'group', 'aria-label': '증거 쪽지' });
    const noteButtons = {};
    for (const ref of plan.notes) {
      const b = el(doc, 'button', { type: 'button', class: 'fc-note', 'data-verse': ref, 'aria-pressed': 'false' });
      if (tier === 0 && PICTURE[ref]) {
        const pic = el(doc, 'span', { role: 'img', 'aria-label': ALT[ref] });
        pic.innerHTML = PICTURE[ref];
        b.append(pic);
      }
      b.append(el(doc, 'span', { class: 'fc-ref' }, '출애굽기 ' + ref));
      b.addEventListener('click', () => pick(ref));
      noteButtons[ref] = b;
      noteWrap.append(b);
    }
    box.append(noteWrap);
    const read = el(doc, 'div', { class: 'fc-read', 'aria-live': 'polite' });
    box.append(read);
    box.append(el(doc, 'h3', null, '수첩의 기록 칸'));
    const slotWrap = el(doc, 'div', { class: 'fc-slots', role: 'group', 'aria-label': '수첩의 기록 칸' });
    const slotButtons = {};
    for (const slot of plan.slots) {
      const b = el(doc, 'button', { type: 'button', class: 'fc-slot', 'data-witness': slot, 'data-filled': 'false' });
      b.addEventListener('click', () => place(slot));
      slotButtons[slot] = b;
      slotWrap.append(b);
    }
    box.append(slotWrap);
    if (tier > 0) box.append(el(doc, 'p', { class: 'fc-credit-line' }, '칸에 붙인 말씀: ' + CREDIT));
    const status = el(doc, 'p', { class: 'fc-status', role: 'status', 'aria-live': 'polite' });
    box.append(status);
    const actions = el(doc, 'div', { class: 'fc-actions' });
    const againBtn = el(doc, 'button', { type: 'button' }, MSG.again);
    const closeBtn = el(doc, 'button', { type: 'button', class: 'fc-primary' }, MSG.close);
    againBtn.addEventListener('click', again);
    closeBtn.addEventListener('click', () => close(false));
    actions.append(againBtn, closeBtn);
    box.append(actions);

    function textOf(ref) { return tier === 0 ? PLAIN[ref] : verses[ref]; }
    function showReading(ref) {
      read.textContent = '';
      const q = el(doc, 'blockquote', null, textOf(ref));
      const c = el(doc, 'span', { class: 'fc-credit' }, tier === 0 ? '출애굽기 ' + ref + ' · 쉬운 풀이' : '출애굽기 ' + ref + ' · ' + CREDIT);
      read.append(q, c);
    }
    function paint() {
      const used = new Set(Object.values(state.links));
      for (const ref of plan.notes) {
        const b = noteButtons[ref];
        const isUsed = used.has(ref);
        b.disabled = isUsed || state.done && Object.keys(state.links).length === plan.slots.length;
        b.setAttribute('aria-pressed', selected === ref ? 'true' : 'false');
      }
      for (const slot of plan.slots) {
        const b = slotButtons[slot];
        const ref = state.links[slot];
        b.textContent = '';
        b.append(el(doc, 'strong', null, WITNESS[slot].label));
        if (ref) {
          b.dataset.filled = 'true';
          b.setAttribute('aria-disabled', 'true');
          b.append(el(doc, 'small', null, '출애굽기 ' + ref + ' · ' + textOf(ref)));
        } else {
          b.dataset.filled = 'false';
          b.removeAttribute('aria-disabled');
          b.append(el(doc, 'small', null, '비어 있는 칸'));
        }
      }
      const complete = Object.keys(state.links).length === plan.slots.length;
      againBtn.hidden = !complete;
      if (complete) status.textContent = plan.done;
    }
    function pick(ref) {
      if (!alive || noteButtons[ref].disabled) return;
      selected = ref;
      showReading(ref);
      status.textContent = MSG.picked;
      paint();
    }
    function place(slot) {
      if (!alive || state.links[slot]) return;
      if (!selected) { status.textContent = MSG.needNote; return; }
      if (WITNESS[slot].ref !== selected) {
        status.textContent = tier === 0 && selected === '8:12' ? MSG.wrong0 : MSG.wrong;
        return;
      }
      state.links[slot] = selected;
      selected = null;
      read.textContent = '';
      status.textContent = MSG.right;
      const complete = Object.keys(state.links).length === plan.slots.length;
      const first = complete && !state.done;
      if (first) state.done = true;
      paint();
      safe(opts.onChange, copy(state));
      if (first) safe(opts.onComplete, copy(state));
    }
    function again() {
      if (!alive) return;
      state.links = {};
      selected = null;
      read.textContent = '';
      status.textContent = MSG.how;
      paint();
      safe(opts.onChange, copy(state));
    }
    function close(silent) {
      if (!alive) return;
      alive = false;
      box.remove();
      instances.delete(root);
      if (!silent) safe(opts.onClose, copy(state));
    }

    root.append(box);
    paint();
    if (Object.keys(state.links).length < plan.slots.length) status.textContent = MSG.how;
    const handle = { open: true, close: () => close(false), state: () => copy(state) };
    instances.set(root, { close });
    return handle;
  }

  window.FrogCourt = Object.freeze({ open, version: 1 });
})();
