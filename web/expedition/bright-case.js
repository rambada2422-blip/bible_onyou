/* M13 밝은 집 옆 여행자 장비함 각인 읽기 (독립 터치 모듈)
 * 근거: docs/출애굽기/원고/13_흑암과_빛이_있는_거처.md (2판 3·4·8절, 목회자 미감수)
 * API: window.BrightCase.open(root, { place, markedHome, lamp, shade, alreadyRead, reducedMotion, onRead })
 */
(function (global) {
  'use strict';

  var INSCRIPTION_TEXT = '『탐험대 이야기』 밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.';
  var STYLE_ID = 'bo-bright-case-style';
  var cleanups = typeof WeakMap === 'function' ? new WeakMap() : null;
  var instanceSeq = 0;

  var CSS_TEXT = [
    '.bo-bc-root{box-sizing:border-box;width:100%;max-width:440px;margin:0 auto;color:#2b2116;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.45;}',
    '.bo-bc-root *,.bo-bc-root *::before,.bo-bc-root *::after{box-sizing:border-box;}',
    '.bo-bc-case{position:relative;overflow:hidden;contain:layout paint;border-radius:16px;background:#f7f1e3;border:2px solid #8a6b43;padding:12px;box-shadow:inset 0 0 0 2px #dfd0b4;}',
    '.bo-bc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;}',
    '.bo-bc-title{margin:0;font-size:15px;font-weight:700;color:#3c2a17;letter-spacing:-0.01em;}',
    '.bo-bc-badge{flex:0 0 auto;font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:#eadbc0;color:#4f381c;border:1px solid #c2a57a;}',
    '.bo-bc-interior{position:relative;width:100%;aspect-ratio:16/10;min-height:164px;border-radius:12px;overflow:hidden;contain:layout paint;background:#2a1d13;border:2px solid #593e24;}',
    '.bo-bc-svg{display:block;width:100%;height:100%;}',
    '.bo-bc-layer-lamp,.bo-bc-layer-shade,.bo-bc-layer-glare,.bo-bc-layer-crisp,.bo-bc-layer-faint{transition:opacity 240ms ease,transform 240ms ease;}',
    '.bo-bc-case[data-reduced-motion="true"] *{transition:none !important;animation:none !important;}',
    '@media (prefers-reduced-motion:reduce){.bo-bc-case *{transition:none !important;animation:none !important;}}',
    '.bo-bc-case[data-lamp="false"] .bo-bc-layer-lamp{opacity:0;transform:translate(-10px,6px);}',
    '.bo-bc-case[data-lamp="true"] .bo-bc-layer-lamp{opacity:1;transform:translate(0,0);}',
    '.bo-bc-case[data-shade="false"] .bo-bc-layer-shade{opacity:0;transform:translate(10px,-8px);}',
    '.bo-bc-case[data-shade="true"] .bo-bc-layer-shade{opacity:1;transform:translate(0,0);}',
    '.bo-bc-case[data-state="lamp-only"] .bo-bc-layer-glare{opacity:0.78;}',
    '.bo-bc-case:not([data-state="lamp-only"]) .bo-bc-layer-glare{opacity:0;}',
    '.bo-bc-case[data-state="revealed"] .bo-bc-layer-crisp{opacity:1;}',
    '.bo-bc-case:not([data-state="revealed"]) .bo-bc-layer-crisp{opacity:0;}',
    '.bo-bc-case[data-state="idle"] .bo-bc-layer-faint{opacity:0.26;}',
    '.bo-bc-case[data-state="lamp-only"] .bo-bc-layer-faint{opacity:0.42;}',
    '.bo-bc-case[data-state="shade-only"] .bo-bc-layer-faint{opacity:0.34;}',
    '.bo-bc-case[data-state="revealed"] .bo-bc-layer-faint{opacity:0.15;}',
    '.bo-bc-status{margin:10px 0 0;padding:8px 10px;border-radius:10px;background:#efe4ce;color:#3d2b18;font-size:13.5px;min-height:42px;display:flex;align-items:center;}',
    '.bo-bc-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px;}',
    '.bo-bc-tool{appearance:none;-webkit-appearance:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:58px;padding:8px 10px;border-radius:12px;border:2px solid #8c6a3f;background:#fffaf0;color:#2f2113;font:inherit;font-size:14px;font-weight:700;cursor:pointer;touch-action:manipulation;text-align:center;}',
    '.bo-bc-tool:hover{background:#fbf0d9;}',
    '.bo-bc-tool:focus-visible{outline:3px solid #1e5aa8;outline-offset:2px;}',
    '.bo-bc-tool[aria-pressed="true"]{background:#3b2917;color:#fff6e2;border-color:#d4a24c;}',
    '.bo-bc-tool-sub{font-size:11.5px;font-weight:500;opacity:0.85;}',
    '.bo-bc-tool[aria-pressed="true"] .bo-bc-tool-sub{color:#f5d896;opacity:1;}',
    '.bo-bc-inscription-box{margin-top:10px;padding:10px 12px;border-radius:12px;background:#fffcf4;border:2px solid #b07d32;}',
    '.bo-bc-inscription-box[hidden],.bo-bc-inscription-text[hidden]{display:none !important;}',
    '.bo-bc-inscription-tag{font-size:11.5px;font-weight:700;color:#78511a;margin:0 0 4px;}',
    '.bo-bc-inscription-text{margin:0;font-size:14.5px;font-weight:700;color:#2a1d0f;word-break:keep-all;}',
    '@media (max-width:340px){.bo-bc-tools{grid-template-columns:1fr;}}'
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
        /* ignore cleanup errors from detached nodes */
      }
      cleanups.delete(root);
    }
    if (typeof root.replaceChildren === 'function') {
      root.replaceChildren();
    } else {
      while (root.firstChild) root.removeChild(root.firstChild);
    }
  }

  function isEligible(options) {
    if (!options || typeof options !== 'object') return false;
    return (
      options.place === 'bright-home' &&
      options.markedHome === true &&
      options.lamp === true &&
      options.shade === true
    );
  }

  function buildCaseSvg(seq) {
    var clipId = 'bo-bc-clip-' + seq;
    var lampGlowId = 'bo-bc-glow-' + seq;
    var glareId = 'bo-bc-glare-' + seq;
    var shadeGradId = 'bo-bc-shade-' + seq;

    return (
      '<svg class="bo-bc-svg" viewBox="0 0 320 200" role="img" aria-label="여행자 장비함 안쪽 나무 판">' +
        '<defs>' +
          '<clipPath id="' + clipId + '"><rect x="14" y="14" width="292" height="172" rx="10"/></clipPath>' +
          '<radialGradient id="' + lampGlowId + '" cx="26%" cy="54%" r="64%">' +
            '<stop offset="0%" stop-color="#ffd978" stop-opacity="0.72"/>' +
            '<stop offset="55%" stop-color="#e3a642" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="#2a1d13" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="' + glareId + '" cx="52%" cy="50%" r="48%">' +
            '<stop offset="0%" stop-color="#fff4cf" stop-opacity="0.72"/>' +
            '<stop offset="65%" stop-color="#f2d590" stop-opacity="0.35"/>' +
            '<stop offset="100%" stop-color="#f2d590" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + shadeGradId + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#1d140d" stop-opacity="0.58"/>' +
            '<stop offset="100%" stop-color="#3a2819" stop-opacity="0.22"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 장비함 외곽 테두리와 놋쇠 모서리(함 내부로 한정) */
        '<rect x="4" y="4" width="312" height="192" rx="14" fill="#462f1b" stroke="#85613a" stroke-width="3"/>' +
        '<rect x="14" y="14" width="292" height="172" rx="10" fill="#2c1e14" stroke="#6d4e2e" stroke-width="2"/>' +
        '<circle cx="24" cy="24" r="3" fill="#b3894b"/>' +
        '<circle cx="296" cy="24" r="3" fill="#b3894b"/>' +
        '<circle cx="24" cy="176" r="3" fill="#b3894b"/>' +
        '<circle cx="296" cy="176" r="3" fill="#b3894b"/>' +
        '<g clip-path="url(#' + clipId + ')">' +
          /* 안쪽 나무 판과 결 */
          '<rect x="44" y="34" width="232" height="132" rx="8" fill="#3a2719" stroke="#62462b" stroke-width="2"/>' +
          '<path d="M52 54H268M52 146H268" stroke="#4f3622" stroke-width="1.5" stroke-dasharray="6 5"/>' +
          /* 희미한 기본 새김 홈 (조작 전) */
          '<g class="bo-bc-layer-faint" fill="none" stroke="#8f6f4b" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="78" y="58" width="164" height="84" rx="6" stroke-width="1.5" stroke-dasharray="4 4"/>' +
            '<path d="M104 86h112M104 102h92M104 118h104" stroke-width="2"/>' +
            '<circle cx="94" cy="102" r="5" stroke-width="1.5"/>' +
          '</g>' +
          /* 08 기름 등불 (장비함 왼쪽 안쪽) */
          '<g class="bo-bc-layer-lamp">' +
            '<rect x="14" y="14" width="292" height="172" fill="url(#' + lampGlowId + ')"/>' +
            '<path d="M36 112c0-10 10-16 20-16h12c6 0 11 4 12 10l-4 12c-2 5-7 8-13 8H49c-8 0-13-6-13-14z" fill="#b9833a" stroke="#f0c874" stroke-width="1.8"/>' +
            '<path d="M78 101c6-5 12-5 15 0-3 6-9 8-15 5z" fill="#ffe48f"/>' +
            '<path d="M40 104c-6 0-10 4-10 10s4 10 10 10" fill="none" stroke="#d8a85a" stroke-width="2.2"/>' +
          '</g>' +
          /* 등불만 켰을 때의 내부 눈부심 (가리개 맞추기 전) */
          '<g class="bo-bc-layer-glare">' +
            '<ellipse cx="164" cy="100" rx="108" ry="52" fill="url(#' + glareId + ')"/>' +
          '</g>' +
          /* 11 가리개 (장비함 오른쪽 안쪽 위에서 눈부심 차단) */
          '<g class="bo-bc-layer-shade">' +
            '<rect x="14" y="14" width="292" height="172" fill="url(#' + shadeGradId + ')"/>' +
            '<path d="M214 20h84v52l-18 12h-66z" fill="#6b543b" stroke="#c8ad84" stroke-width="2"/>' +
            '<path d="M224 32h64M224 44h64M224 56h64M224 68h54" stroke="#9e825f" stroke-width="1.5"/>' +
            '<rect x="210" y="20" width="6" height="68" rx="3" fill="#b49263"/>' +
          '</g>' +
          /* 등불 + 가리개 모두 맞췄을 때 또렷해진 안쪽 각인 무늬 */
          '<g class="bo-bc-layer-crisp" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="76" y="54" width="168" height="92" rx="7" fill="#2d1e12" fill-opacity="0.72" stroke="#f4cf7a" stroke-width="2.2"/>' +
            '<rect x="82" y="60" width="156" height="80" rx="4" stroke="#c69546" stroke-width="1.2"/>' +
            '<path d="M98 84h24m10 0h90M98 100h108M98 116h86m12 0h26" stroke="#fde5a4" stroke-width="2.6"/>' +
            '<path d="M100 130l6-6 6 6 6-6 6 6" stroke="#e4b358" stroke-width="1.8"/>' +
            '<circle cx="212" cy="127" r="6" stroke="#f4cf7a" stroke-width="1.8"/>' +
            '<path d="M212 123v8M208 127h8" stroke="#f4cf7a" stroke-width="1.5"/>' +
          '</g>' +
        '</g>' +
      '</svg>'
    );
  }

  function open(root, options) {
    if (!root || typeof root.appendChild !== 'function') {
      return { open: false, read: false, destroy: function () {} };
    }

    clearRoot(root);

    if (!isEligible(options)) {
      return { open: false, read: false, destroy: function () {} };
    }

    var doc = root.ownerDocument || global.document;
    ensureStyle(doc);

    var alreadyRead = options.alreadyRead === true;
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

    var state = {
      lamp: alreadyRead,
      shade: alreadyRead,
      completed: alreadyRead,
      notified: alreadyRead
    };

    var seq = ++instanceSeq;
    var wrapper = doc.createElement('div');
    wrapper.className = 'bo-bc-root';

    var panel = doc.createElement('section');
    panel.className = 'bo-bc-case';
    panel.setAttribute('aria-label', '밝은 집 옆 여행자 장비함');
    panel.setAttribute('data-bright-case', 'open');
    panel.setAttribute('data-reduced-motion', String(prefersReduced));

    var head = doc.createElement('div');
    head.className = 'bo-bc-head';
    var title = doc.createElement('h2');
    title.className = 'bo-bc-title';
    title.textContent = '여행자 장비함 안쪽';
    var badge = doc.createElement('span');
    badge.className = 'bo-bc-badge';
    badge.textContent = '선택 활동';
    head.appendChild(title);
    head.appendChild(badge);

    var interior = doc.createElement('div');
    interior.className = 'bo-bc-interior';
    interior.setAttribute('data-case-interior', 'true');
    interior.innerHTML = buildCaseSvg(seq);

    var status = doc.createElement('p');
    status.className = 'bo-bc-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    var tools = doc.createElement('div');
    tools.className = 'bo-bc-tools';

    var lampBtn = doc.createElement('button');
    lampBtn.type = 'button';
    lampBtn.className = 'bo-bc-tool';
    lampBtn.setAttribute('data-tool', 'lamp');
    lampBtn.innerHTML = '<span>기름 등불 맞대기</span><span class="bo-bc-tool-sub">08 장비 · 안쪽 비추기</span>';

    var shadeBtn = doc.createElement('button');
    shadeBtn.type = 'button';
    shadeBtn.className = 'bo-bc-tool';
    shadeBtn.setAttribute('data-tool', 'shade');
    shadeBtn.innerHTML = '<span>가리개 맞추기</span><span class="bo-bc-tool-sub">11 장비 · 눈부심 가리기</span>';

    tools.appendChild(lampBtn);
    tools.appendChild(shadeBtn);

    var inscriptionBox = doc.createElement('div');
    inscriptionBox.className = 'bo-bc-inscription-box';
    inscriptionBox.hidden = !state.completed;

    var inscriptionTag = doc.createElement('div');
    inscriptionTag.className = 'bo-bc-inscription-tag';
    inscriptionTag.textContent = '새긴 글 기록';

    var inscriptionEl = doc.createElement('p');
    inscriptionEl.className = 'bo-bc-inscription-text';
    inscriptionEl.setAttribute('data-inscription', '');
    inscriptionEl.hidden = !state.completed;
    inscriptionEl.textContent = INSCRIPTION_TEXT;

    inscriptionBox.appendChild(inscriptionTag);
    inscriptionBox.appendChild(inscriptionEl);

    panel.appendChild(head);
    panel.appendChild(interior);
    panel.appendChild(status);
    panel.appendChild(tools);
    panel.appendChild(inscriptionBox);
    wrapper.appendChild(panel);
    root.appendChild(wrapper);

    function sync() {
      var mode = 'idle';
      if (state.completed) {
        mode = 'revealed';
      } else if (state.lamp && !state.shade) {
        mode = 'lamp-only';
      } else if (!state.lamp && state.shade) {
        mode = 'shade-only';
      }

      panel.setAttribute('data-lamp', String(state.lamp));
      panel.setAttribute('data-shade', String(state.shade));
      panel.setAttribute('data-state', mode);

      lampBtn.setAttribute('aria-pressed', String(state.lamp));
      shadeBtn.setAttribute('aria-pressed', String(state.shade));

      if (state.completed) {
        inscriptionBox.hidden = false;
        inscriptionEl.hidden = false;
        status.textContent = '등불과 가리개가 맞물려 장비함 안의 새긴 글이 또렷해졌어요.';
      } else {
        inscriptionBox.hidden = true;
        inscriptionEl.hidden = true;
        if (mode === 'lamp-only') {
          status.textContent = '기름 등불이 나무 판을 비추지만 눈부심이 남아요. 가리개를 맞춰 보세요.';
        } else if (mode === 'shade-only') {
          status.textContent = '가리개로 눈부심을 막아 두었어요. 이제 기름 등불을 맞대어 보세요.';
        } else {
          status.textContent = '장비함 안쪽 나무 판에 희미한 홈이 있어요. 등불과 가리개를 차례로 맞대어 보세요.';
        }
      }
    }

    function activateTool(toolName) {
      if (state.completed) {
        status.textContent = '이미 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.';
        return;
      }

      if (toolName === 'lamp') {
        state.lamp = !state.lamp;
      } else if (toolName === 'shade') {
        state.shade = !state.shade;
      }

      if (state.lamp && state.shade) {
        state.completed = true;
        sync();
        if (!state.notified) {
          state.notified = true;
          if (typeof options.onRead === 'function') {
            options.onRead();
          }
        }
        return;
      }

      sync();
    }

    function onLampClick() {
      activateTool('lamp');
    }

    function onShadeClick() {
      activateTool('shade');
    }

    lampBtn.addEventListener('click', onLampClick);
    shadeBtn.addEventListener('click', onShadeClick);

    sync();

    function destroy() {
      lampBtn.removeEventListener('click', onLampClick);
      shadeBtn.removeEventListener('click', onShadeClick);
      if (wrapper.parentNode === root) {
        root.removeChild(wrapper);
      }
    }

    if (cleanups) {
      cleanups.set(root, destroy);
    }

    return {
      open: true,
      read: state.completed,
      destroy: destroy
    };
  }

  global.BrightCase = Object.freeze({
    open: open
  });
})(typeof window !== 'undefined' ? window : globalThis);
