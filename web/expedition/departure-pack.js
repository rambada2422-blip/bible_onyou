/* M14 바로의 부름 뒤 세 친구의 짐 꾸리기 (독립 타이밍 터치 모듈)
 * 근거: docs/출애굽기/원고/14_유월절의_밤과_출발.md (2판 3·4·8절, 목회자 미감수)
 * API: window.DeparturePack.open(root, { phase, tier, reducedMotion, saved, onChange, onReady })
 */
(function (global) {
  'use strict';

  var STYLE_ID = 'bo-departure-pack-style';
  var cleanups = typeof WeakMap === 'function' ? new WeakMap() : null;
  var instanceSeq = 0;

  /* 연령별 타이밍(ms): 0(8~10세) → 1(11~13세) → 2(14~19세) 순으로 맞춤 창이 좁아지며 모두 8초 이내 종료 */
  var TIER_TIMINGS = [
    { tier: 0, label: '8~10세', openAt: 1400, closeAt: 4600 },
    { tier: 1, label: '11~13세', openAt: 1500, closeAt: 3700 },
    { tier: 2, label: '14~19세', openAt: 1600, closeAt: 3000 }
  ];

  var CSS_TEXT = [
    '.bo-dp-root{box-sizing:border-box;width:100%;max-width:440px;margin:0 auto;color:#271e15;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.45;}',
    '.bo-dp-root *,.bo-dp-root *::before,.bo-dp-root *::after{box-sizing:border-box;}',
    '.bo-dp-card{position:relative;overflow:hidden;contain:layout paint;border-radius:16px;background:#f8f2e4;border:2px solid #8a6c45;padding:12px;box-shadow:inset 0 0 0 2px #e4d6ba;}',
    '.bo-dp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px;}',
    '.bo-dp-title{margin:0;font-size:15px;font-weight:700;color:#392817;letter-spacing:-0.01em;}',
    '.bo-dp-badge{flex:0 0 auto;font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:#ebddc2;color:#4f381d;border:1px solid #c4a87e;}',
    '.bo-dp-intro{margin:0 0 10px;font-size:13px;color:#4f3d28;word-break:keep-all;}',
    '.bo-dp-stage{position:relative;width:100%;aspect-ratio:16/10;min-height:164px;border-radius:12px;overflow:hidden;contain:layout paint;background:#efe5d0;border:2px solid #7c5e3a;}',
    '.bo-dp-svg{display:block;width:100%;height:100%;}',
    '.bo-dp-card[data-reduced-motion="true"] *{transition:none !important;animation:none !important;}',
    '@media (prefers-reduced-motion:reduce){.bo-dp-card *{transition:none !important;animation:none !important;}}',
    '.bo-dp-signal-bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px;}',
    '.bo-dp-step-lamp{padding:6px 6px;border-radius:8px;border:1.5px solid #c5b08c;background:#f3ead7;color:#624e35;font-size:12px;font-weight:700;text-align:center;}',
    '.bo-dp-step-lamp[data-active="true"]{background:#3f2d19;color:#fff7e5;border-color:#d49d3a;}',
    '.bo-dp-step-lamp[data-signal="open"][data-active="true"]{background:#1f6a42;color:#ffffff;border-color:#154c2f;}',
    '.bo-dp-meter{position:relative;height:14px;border-radius:999px;background:#dfd2b8;border:1.5px solid #8c6e47;margin-top:8px;overflow:hidden;}',
    '.bo-dp-meter-zone{position:absolute;top:0;bottom:0;background:#8bc79d;border-left:2px solid #266b43;border-right:2px solid #266b43;}',
    '.bo-dp-meter-needle{position:absolute;top:-1px;bottom:-1px;width:8px;margin-left:-4px;border-radius:4px;background:#3a2714;left:0%;}',
    '.bo-dp-card[data-reduced-motion="true"] .bo-dp-meter{display:none;}',
    '.bo-dp-status{margin:8px 0 0;padding:8px 10px;border-radius:10px;background:#efe4ce;color:#392817;font-size:13.5px;min-height:42px;display:flex;align-items:center;word-break:keep-all;}',
    '.bo-dp-actions{margin-top:10px;display:grid;gap:8px;}',
    '.bo-dp-btn{appearance:none;-webkit-appearance:none;width:100%;min-height:56px;padding:10px 14px;border-radius:12px;border:2px solid #7d5b34;background:#fffaf0;color:#2e2012;font:inherit;font-size:15px;font-weight:700;cursor:pointer;touch-action:manipulation;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;}',
    '.bo-dp-btn:hover{background:#f7ebd2;}',
    '.bo-dp-btn:focus-visible{outline:3px solid #1e5aa8;outline-offset:2px;}',
    '.bo-dp-btn-primary{background:#3d2b18;color:#fff8e8;border-color:#3d2b18;}',
    '.bo-dp-btn-primary:hover{background:#4f3820;}',
    '.bo-dp-btn[data-pack-window="early"]{background:#f5ecd9;color:#4a3722;border-color:#9e7d50;}',
    '.bo-dp-btn[data-pack-window="open"]{background:#1f6a42;color:#ffffff;border-color:#13472b;box-shadow:inset 0 0 0 2px #9ee0b8;}',
    '.bo-dp-btn-sub{font-size:12px;font-weight:500;opacity:0.9;}',
    '.bo-dp-btn[hidden]{display:none !important;}',
    '.bo-dp-route-box{margin-top:10px;padding:11px 12px;border-radius:12px;border:2px solid #96713d;background:#fffcf4;}',
    '.bo-dp-route-box[data-pack-route="near"]{border-color:#2c754b;background:#f4fbf6;}',
    '.bo-dp-route-box[data-pack-route="long"]{border-color:#9e6d32;background:#fff9ee;}',
    '.bo-dp-route-tag{font-size:12px;font-weight:700;margin:0 0 4px;color:#5a4122;}',
    '.bo-dp-route-box[data-pack-route="near"] .bo-dp-route-tag{color:#1f613c;}',
    '.bo-dp-route-text{margin:0;font-size:14px;font-weight:700;color:#271e15;word-break:keep-all;}',
    '.bo-dp-route-sub{margin:4px 0 0;font-size:12.5px;color:#4f3e2b;word-break:keep-all;}',
    /* 8~10세: 한 화면 글 1~2문장 (2차-05). 단계 등과 단추 밑글은 접고, 큰 글씨 한 줄과 신호 막대만 남긴다. */
    '.bo-dp-card[data-tier="0"] .bo-dp-signal-bar,.bo-dp-card[data-tier="0"] .bo-dp-btn-sub,.bo-dp-card[data-tier="0"] .bo-dp-route-sub{display:none;}',
    '.bo-dp-card[data-tier="0"] .bo-dp-intro,.bo-dp-card[data-tier="0"] .bo-dp-status{font-size:15px;}'
  ].join('');

  function ensureStyle(doc) {
    if (!doc || !doc.head) return;
    if (doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS_TEXT;
    doc.head.appendChild(style);
  }

  function clearRoot(root) {
    if (cleanups && cleanups.has(root)) {
      try {
        cleanups.get(root)();
      } catch (_err) {
        /* ignore cleanup errors */
      }
      cleanups.delete(root);
    }
    if (typeof root.replaceChildren === 'function') {
      root.replaceChildren();
    } else {
      while (root.firstChild) root.removeChild(root.firstChild);
    }
  }

  /* 8~10세 글 (2차-05): 같은 일을 한 문장씩만 말한다. 세 친구의 일은 탐험대 이야기이고 백성의 출발은 본문대로 그대로다. */
  var YOUNG = {
    intro: '『탐험대 이야기』 초록 신호가 켜지면 짐끈을 묶어요.',
    idle: '짐끈 잡기를 눌러요.',
    early: '초록 신호를 기다려요.',
    open: '지금 눌러요!',
    near: '제때 묶었어요.',
    long: '조금 늦었어요.',
    nearText: '세 친구가 백성을 가까이 뒤따라가요.',
    longText: '세 친구가 조금 더 걸어 백성을 뒤따라가요.'
  };

  function resolveTiming(tier) {
    if (tier === 1) return TIER_TIMINGS[1];
    if (tier === 2) return TIER_TIMINGS[2];
    return TIER_TIMINGS[0];
  }

  function buildPackSvg(seq) {
    var clipId = 'bo-dp-clip-' + seq;
    return (
      '<svg class="bo-dp-svg" viewBox="0 0 320 200" role="img" aria-label="세 시간 여행자의 천 가방과 짐끈 버클">' +
        '<defs>' +
          '<clipPath id="' + clipId + '"><rect x="4" y="4" width="312" height="192" rx="10"/></clipPath>' +
        '</defs>' +
        '<g clip-path="url(#' + clipId + ')">' +
          /* 쉼터 바닥과 여행자 가방 본체 */
          '<rect x="0" y="0" width="320" height="200" fill="#efe4cd"/>' +
          '<rect x="0" y="148" width="320" height="52" fill="#decba8"/>' +
          /* 짐 꾸리기 화면 (가방과 끈·버클) */
          '<g data-svg-pack="true">' +
            '<rect x="66" y="42" width="188" height="118" rx="22" fill="#8b633c" stroke="#53381e" stroke-width="3"/>' +
            '<rect x="82" y="54" width="156" height="94" rx="14" fill="#a77b4d" stroke="#684828" stroke-width="2"/>' +
            /* 가방 덮개 */
            '<path d="M74 62c0-14 14-22 30-22h112c16 0 30 8 30 22v22H74z" fill="#775230" stroke="#4f341b" stroke-width="2.5"/>' +
            /* 왼쪽·오른쪽 짐끈 (움직임 대상) */
            '<g data-strap-left="true">' +
              '<rect x="34" y="96" width="84" height="14" rx="7" fill="#d9b77a" stroke="#6c4d27" stroke-width="2"/>' +
              '<circle cx="110" cy="103" r="4" fill="#5e401d"/>' +
            '</g>' +
            '<g data-strap-right="true">' +
              '<rect x="202" y="96" width="84" height="14" rx="7" fill="#d9b77a" stroke="#6c4d27" stroke-width="2"/>' +
              '<circle cx="210" cy="103" r="4" fill="#5e401d"/>' +
            '</g>' +
            /* 가운데 놋쇠 버클 고리 */
            '<rect data-buckle-ring="true" x="140" y="88" width="40" height="30" rx="8" fill="#593d20" stroke="#e4b760" stroke-width="3.5"/>' +
            '<rect x="148" y="95" width="24" height="16" rx="4" fill="#3a2614" stroke="#b98a3c" stroke-width="1.5"/>' +
            /* 상태 배지 (SVG 안쪽 상단) */
            '<rect data-svg-badge-bg="true" x="98" y="14" width="124" height="22" rx="11" fill="#e6d6b8" stroke="#997748" stroke-width="1.5"/>' +
            '<text data-svg-badge-text="true" x="160" y="29" text-anchor="middle" font-size="11.5" font-weight="700" fill="#3c2a17">짐끈 준비</text>' +
          '</g>' +
          /* 합류 짧은 장면 (가까이 뒤따르기: near) */
          '<g data-svg-route="near" style="display:none">' +
            '<rect x="0" y="0" width="320" height="122" fill="#e6d9be"/>' +
            '<path d="M0 124Q160 112 320 124V200H0z" fill="#cbb38a"/>' +
            '<path d="M36 184Q154 156 292 140" fill="none" stroke="#937349" stroke-width="14" stroke-linecap="round"/>' +
            /* 앞서 걷는 무리(단순 실루엣) */
            '<g fill="#735a3d">' +
              '<circle cx="236" cy="120" r="7"/><rect x="231" y="128" width="10" height="19" rx="4"/>' +
              '<circle cx="256" cy="117" r="7"/><rect x="251" y="125" width="10" height="20" rx="4"/>' +
              '<circle cx="275" cy="119" r="6.5"/><rect x="270" y="127" width="9.5" height="18" rx="4"/>' +
            '</g>' +
            /* 가까이 뒤따르는 세 여행자(가방을 멘 모습) */
            '<g fill="#2d6646">' +
              '<circle cx="144" cy="134" r="7"/><rect x="139" y="142" width="10" height="20" rx="4"/>' +
              '<circle cx="164" cy="131" r="7"/><rect x="159" y="139" width="10" height="21" rx="4"/>' +
              '<circle cx="183" cy="133" r="6.5"/><rect x="178" y="141" width="9.5" height="19" rx="4"/>' +
            '</g>' +
            '<rect x="78" y="16" width="164" height="24" rx="12" fill="#1f6a42"/>' +
            '<text x="160" y="32" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">가방 매듭 완료 · 가까이 합류</text>' +
          '</g>' +
          /* 합류 짧은 장면 (조금 더 걸어 합류: long) */
          '<g data-svg-route="long" style="display:none">' +
            '<rect x="0" y="0" width="320" height="122" fill="#e6d9be"/>' +
            '<path d="M0 124Q160 112 320 124V200H0z" fill="#cbb38a"/>' +
            '<path d="M26 186Q108 176 146 154T292 138" fill="none" stroke="#937349" stroke-width="14" stroke-linecap="round"/>' +
            /* 앞서 걷는 무리(같은 길 앞쪽) */
            '<g fill="#735a3d">' +
              '<circle cx="242" cy="118" r="7"/><rect x="237" y="126" width="10" height="19" rx="4"/>' +
              '<circle cx="261" cy="116" r="7"/><rect x="256" y="124" width="10" height="20" rx="4"/>' +
              '<circle cx="280" cy="118" r="6.5"/><rect x="275" y="126" width="9.5" height="18" rx="4"/>' +
            '</g>' +
            /* 조금 뒤에서 길 모퉁이를 돌아 따라붙는 세 여행자 */
            '<g fill="#8c5a23">' +
              '<circle cx="62" cy="146" r="7"/><rect x="57" y="154" width="10" height="20" rx="4"/>' +
              '<circle cx="82" cy="144" r="7"/><rect x="77" y="152" width="10" height="20" rx="4"/>' +
              '<circle cx="101" cy="145" r="6.5"/><rect x="96" y="153" width="9.5" height="19" rx="4"/>' +
            '</g>' +
            '<rect x="66" y="16" width="188" height="24" rx="12" fill="#8c5a23"/>' +
            '<text x="160" y="32" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">끈을 다시 묶고 조금 더 걸어 합류</text>' +
          '</g>' +
        '</g>' +
      '</svg>'
    );
  }

  function open(root, options) {
    if (!root || typeof root.appendChild !== 'function') {
      return { open: false, route: null, destroy: function () {} };
    }

    clearRoot(root);

    if (!options || typeof options !== 'object' || options.phase !== 'after-call') {
      return { open: false, route: null, destroy: function () {} };
    }

    var doc = root.ownerDocument || global.document;
    ensureStyle(doc);

    var timing = resolveTiming(options.tier);
    var young = timing.tier === 0;
    var prefersReduced = false;
    if (options.reducedMotion === true) {
      prefersReduced = true;
    } else if (options.reducedMotion !== false && global.matchMedia) {
      try {
        prefersReduced = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      } catch (_err) {
        prefersReduced = false;
      }
    }

    var saved = options.saved && typeof options.saved === 'object' ? options.saved : null;
    var restoredRoute = saved && (saved.route === 'near' || saved.route === 'long') ? saved.route : null;
    var restoredReason = saved && typeof saved.reason === 'string' ? saved.reason : null;

    var state = {
      phase: restoredRoute ? 'done' : 'idle', /* 'idle' | 'packing' | 'done' */
      windowState: 'early',                   /* 'early' | 'open' */
      route: restoredRoute,                   /* null | 'near' | 'long' */
      reason: restoredReason,                 /* null | 'on-time' | 'early' | 'timeout' */
      notified: Boolean(restoredRoute),
      destroyed: false,
      startMs: 0,
      openTimer: null,
      closeTimer: null,
      rafId: null
    };

    var seq = ++instanceSeq;
    var wrapper = doc.createElement('div');
    wrapper.className = 'bo-dp-root';

    var card = doc.createElement('section');
    card.className = 'bo-dp-card';
    card.setAttribute('aria-label', '세 친구의 짐 꾸리기');
    card.setAttribute('data-departure-pack', 'open');
    card.setAttribute('data-tier', String(timing.tier));
    card.setAttribute('data-reduced-motion', String(prefersReduced));

    var head = doc.createElement('div');
    head.className = 'bo-dp-head';
    var title = doc.createElement('h2');
    title.className = 'bo-dp-title';
    title.textContent = '세 친구의 짐 꾸리기';
    var badge = doc.createElement('span');
    badge.className = 'bo-dp-badge';
    badge.textContent = timing.label;
    head.appendChild(title);
    head.appendChild(badge);

    var intro = doc.createElement('p');
    intro.className = 'bo-dp-intro';
    intro.textContent = young ? YOUNG.intro : '『탐험대 이야기』 세 친구가 짐을 서둘러 꾸려요. 늦으면 뒤따라가는 길이 조금 길어져요.';

    var stage = doc.createElement('div');
    stage.className = 'bo-dp-stage';
    stage.innerHTML = buildPackSvg(seq);

    var svgPack = stage.querySelector('[data-svg-pack]');
    var svgNear = stage.querySelector('[data-svg-route="near"]');
    var svgLong = stage.querySelector('[data-svg-route="long"]');
    var strapLeft = stage.querySelector('[data-strap-left]');
    var strapRight = stage.querySelector('[data-strap-right]');
    var buckleRing = stage.querySelector('[data-buckle-ring]');
    var svgBadgeBg = stage.querySelector('[data-svg-badge-bg]');
    var svgBadgeText = stage.querySelector('[data-svg-badge-text]');

    var signalBar = doc.createElement('div');
    signalBar.className = 'bo-dp-signal-bar';
    signalBar.setAttribute('aria-hidden', 'true');

    var lampReady = doc.createElement('div');
    lampReady.className = 'bo-dp-step-lamp';
    lampReady.setAttribute('data-signal', 'early');
    lampReady.textContent = '1. 준비';

    var lampOpen = doc.createElement('div');
    lampOpen.className = 'bo-dp-step-lamp';
    lampOpen.setAttribute('data-signal', 'open');
    lampOpen.textContent = '2. 지금 묶기';

    var lampDone = doc.createElement('div');
    lampDone.className = 'bo-dp-step-lamp';
    lampDone.setAttribute('data-signal', 'done');
    lampDone.textContent = '3. 합류';

    signalBar.appendChild(lampReady);
    signalBar.appendChild(lampOpen);
    signalBar.appendChild(lampDone);

    var meter = doc.createElement('div');
    meter.className = 'bo-dp-meter';
    meter.setAttribute('aria-hidden', 'true');
    var meterZone = doc.createElement('div');
    meterZone.className = 'bo-dp-meter-zone';
    var openPct = (timing.openAt / timing.closeAt) * 100;
    meterZone.style.left = openPct.toFixed(1) + '%';
    meterZone.style.width = (100 - openPct).toFixed(1) + '%';
    var meterNeedle = doc.createElement('div');
    meterNeedle.className = 'bo-dp-meter-needle';
    meter.appendChild(meterZone);
    meter.appendChild(meterNeedle);

    var status = doc.createElement('p');
    status.className = 'bo-dp-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    var actions = doc.createElement('div');
    actions.className = 'bo-dp-actions';

    var startBtn = doc.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'bo-dp-btn bo-dp-btn-primary';
    startBtn.setAttribute('data-pack-start', '');
    startBtn.innerHTML = '<span>짐끈 잡기</span><span class="bo-dp-btn-sub">누르면 가방 끈이 버클로 모여요</span>';

    var tieBtn = doc.createElement('button');
    tieBtn.type = 'button';
    tieBtn.className = 'bo-dp-btn';
    tieBtn.setAttribute('data-pack-tie', '');
    tieBtn.setAttribute('data-pack-window', 'early');
    tieBtn.hidden = true;
    tieBtn.innerHTML = '<span data-tie-label>잠깐 기다려요…</span><span class="bo-dp-btn-sub" data-tie-sub>초록 신호가 켜지면 한 번 눌러 묶어요</span>';

    var tieLabel = tieBtn.querySelector('[data-tie-label]');
    var tieSub = tieBtn.querySelector('[data-tie-sub]');

    actions.appendChild(startBtn);
    actions.appendChild(tieBtn);

    var routeSlot = doc.createElement('div');

    card.appendChild(head);
    card.appendChild(intro);
    card.appendChild(stage);
    card.appendChild(signalBar);
    card.appendChild(meter);
    card.appendChild(status);
    card.appendChild(actions);
    card.appendChild(routeSlot);
    wrapper.appendChild(card);
    root.appendChild(wrapper);

    function clearTimers() {
      if (state.openTimer !== null) {
        global.clearTimeout(state.openTimer);
        state.openTimer = null;
      }
      if (state.closeTimer !== null) {
        global.clearTimeout(state.closeTimer);
        state.closeTimer = null;
      }
      if (state.rafId !== null && typeof global.cancelAnimationFrame === 'function') {
        global.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    function setStrapProgress(progress) {
      var clamped = Math.max(0, Math.min(1, progress));
      var shift = clamped * 34;
      if (strapLeft) strapLeft.setAttribute('transform', 'translate(' + shift.toFixed(1) + ' 0)');
      if (strapRight) strapRight.setAttribute('transform', 'translate(' + (-shift).toFixed(1) + ' 0)');
      if (meterNeedle) meterNeedle.style.left = (clamped * 100).toFixed(1) + '%';
    }

    function renderRouteBox() {
      routeSlot.replaceChildren();
      if (!state.route) return;
      var box = doc.createElement('div');
      box.className = 'bo-dp-route-box';
      box.setAttribute('data-pack-route', state.route);

      var tag = doc.createElement('p');
      tag.className = 'bo-dp-route-tag';
      var mainText = doc.createElement('p');
      mainText.className = 'bo-dp-route-text';
      var subText = doc.createElement('p');
      subText.className = 'bo-dp-route-sub';

      if (young) {
        tag.textContent = state.route === 'near' ? '가까이 뒤따라가기' : '조금 더 걸어 합류하기';
        mainText.textContent = state.route === 'near' ? YOUNG.nearText : YOUNG.longText;
      } else if (state.route === 'near') {
        tag.textContent = '가까이 뒤따라가기';
        mainText.textContent = '짐끈을 제때 묶었어요! 세 친구가 떠나는 백성을 가까이 뒤따라 합류해요.';
        subText.textContent = '『탐험대 이야기』 세 친구는 가방 정리를 마치고 곧장 이스라엘 백성의 뒤를 따라 나섰어요.';
      } else {
        tag.textContent = '조금 더 걸어 합류하기';
        if (state.reason === 'early') {
          mainText.textContent = '끈을 조금 서둘러 묶어 다시 매느라 늦어졌지만, 조금 더 걸어 백성에게 합류해요.';
        } else {
          mainText.textContent = '짐을 정리하느라 한 박자 늦어졌지만, 조금 더 걸어 떠나는 백성에게 합류해요.';
        }
        subText.textContent = '『탐험대 이야기』 백성의 출발은 그대로 이어지고, 세 친구도 뒤따라 함께 길을 나서요.';
      }

      box.appendChild(tag);
      box.appendChild(mainText);
      box.appendChild(subText);
      routeSlot.appendChild(box);
    }

    function syncVisuals() {
      if (state.phase === 'idle') {
        svgPack.style.display = '';
        svgNear.style.display = 'none';
        svgLong.style.display = 'none';
        setStrapProgress(0);
        buckleRing.setAttribute('stroke', '#e4b760');
        buckleRing.setAttribute('fill', '#593d20');
        svgBadgeBg.setAttribute('fill', '#e6d6b8');
        svgBadgeText.setAttribute('fill', '#3c2a17');
        svgBadgeText.textContent = '짐끈 준비';
        lampReady.setAttribute('data-active', 'false');
        lampOpen.setAttribute('data-active', 'false');
        lampDone.setAttribute('data-active', 'false');
        startBtn.hidden = false;
        tieBtn.hidden = true;
        tieBtn.setAttribute('data-pack-window', 'early');
        status.textContent = young ? YOUNG.idle : '짐끈 잡기를 누르고, 버클에 초록 신호가 켜지면 한 번 눌러 묶어요.';
        renderRouteBox();
        return;
      }

      if (state.phase === 'packing') {
        svgPack.style.display = '';
        svgNear.style.display = 'none';
        svgLong.style.display = 'none';
        startBtn.hidden = true;
        tieBtn.hidden = false;
        tieBtn.setAttribute('data-pack-window', state.windowState);

        if (state.windowState === 'open') {
          if (prefersReduced) setStrapProgress(0.82);
          buckleRing.setAttribute('stroke', '#36a364');
          buckleRing.setAttribute('fill', '#1f6a42');
          svgBadgeBg.setAttribute('fill', '#1f6a42');
          svgBadgeText.setAttribute('fill', '#ffffff');
          svgBadgeText.textContent = '지금 묶기!';
          lampReady.setAttribute('data-active', 'false');
          lampOpen.setAttribute('data-active', 'true');
          lampDone.setAttribute('data-active', 'false');
          tieLabel.textContent = '지금 묶기!';
          tieSub.textContent = '버클이 맞물렸어요 — 한 번 눌러 고정해요';
          status.textContent = young ? YOUNG.open : '지금이에요! 짐끈을 한 번 눌러 버클을 묶어요.';
        } else {
          if (prefersReduced) setStrapProgress(0.18);
          buckleRing.setAttribute('stroke', '#e4b760');
          buckleRing.setAttribute('fill', '#593d20');
          svgBadgeBg.setAttribute('fill', '#f0dec0');
          svgBadgeText.setAttribute('fill', '#4f381c');
          svgBadgeText.textContent = '끈 모이는 중…';
          lampReady.setAttribute('data-active', 'true');
          lampOpen.setAttribute('data-active', 'false');
          lampDone.setAttribute('data-active', 'false');
          tieLabel.textContent = young ? '기다려요…' : '준비 중… (조금만 기다려요)';
          tieSub.textContent = '초록 신호가 켜질 때 눌러요';
          status.textContent = young ? YOUNG.early : '짐끈이 버클로 모이고 있어요. 초록 신호가 켜지면 눌러요.';
        }
        renderRouteBox();
        return;
      }

      /* phase === 'done' */
      svgPack.style.display = 'none';
      svgNear.style.display = state.route === 'near' ? '' : 'none';
      svgLong.style.display = state.route === 'long' ? '' : 'none';
      lampReady.setAttribute('data-active', 'false');
      lampOpen.setAttribute('data-active', 'false');
      lampDone.setAttribute('data-active', 'true');
      startBtn.hidden = true;
      tieBtn.hidden = true;
      if (young) status.textContent = state.route === 'near' ? YOUNG.near : YOUNG.long;
      else status.textContent = state.route === 'near'
        ? '짐을 제때 꾸렸어요. 세 친구가 가까이 뒤따라가요.'
        : '짐끈을 다시 매고 조금 더 걸어 세 친구가 뒤따라가요.';
      renderRouteBox();
    }

    function emitChange() {
      if (state.destroyed || typeof options.onChange !== 'function') return;
      options.onChange({
        version: 1,
        status: state.phase,
        route: state.route,
        tier: timing.tier,
        reason: state.reason
      });
    }

    function finish(route, reason) {
      if (state.destroyed || state.phase === 'done') return;
      clearTimers();
      state.phase = 'done';
      state.route = route;
      state.reason = reason;
      syncVisuals();
      emitChange();
      if (!state.notified) {
        state.notified = true;
        if (typeof options.onReady === 'function') {
          options.onReady(route);
        }
      }
    }

    function tickAnimation() {
      if (state.destroyed || state.phase !== 'packing' || prefersReduced) {
        state.rafId = null;
        return;
      }
      var elapsed = Date.now() - state.startMs;
      setStrapProgress(elapsed / timing.closeAt);
      if (typeof global.requestAnimationFrame === 'function') {
        state.rafId = global.requestAnimationFrame(tickAnimation);
      }
    }

    function onStartClick() {
      if (state.destroyed || state.phase !== 'idle') return;
      state.phase = 'packing';
      state.windowState = 'early';
      state.startMs = Date.now();
      syncVisuals();
      emitChange();

      state.openTimer = global.setTimeout(function () {
        state.openTimer = null;
        if (state.destroyed || state.phase !== 'packing') return;
        state.windowState = 'open';
        syncVisuals();
      }, timing.openAt);

      state.closeTimer = global.setTimeout(function () {
        state.closeTimer = null;
        if (state.destroyed || state.phase !== 'packing') return;
        finish('long', 'timeout');
      }, timing.closeAt);

      if (!prefersReduced && typeof global.requestAnimationFrame === 'function') {
        state.rafId = global.requestAnimationFrame(tickAnimation);
      }
    }

    function onTieClick() {
      if (state.destroyed || state.phase !== 'packing') return;
      if (state.windowState === 'open') {
        finish('near', 'on-time');
      } else {
        finish('long', 'early');
      }
    }

    startBtn.addEventListener('click', onStartClick);
    tieBtn.addEventListener('click', onTieClick);

    syncVisuals();

    function destroy() {
      state.destroyed = true;
      clearTimers();
      startBtn.removeEventListener('click', onStartClick);
      tieBtn.removeEventListener('click', onTieClick);
      if (wrapper.parentNode === root) {
        root.removeChild(wrapper);
      }
    }

    if (cleanups) {
      cleanups.set(root, destroy);
    }

    return {
      open: true,
      route: state.route,
      destroy: destroy
    };
  }

  global.DeparturePack = Object.freeze({
    open: open
  });
})(typeof window !== 'undefined' ? window : globalThis);
