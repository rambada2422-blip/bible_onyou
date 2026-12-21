/* 고침 101 (12-19): 옛 사파리 (iOS·iPadOS 15)는 그림 틀에 맞춘 단위 cqw·cqh를 모른다.
   그러면 그림 위 동그라미와 살펴볼 곳의 자리 계산이 통째로 무효가 되어 0×0으로 왼쪽 위에 몰린다.
   그런 브라우저에서만 틀의 크기를 재어 --cqw·--cqh (틀 폭·높이의 1%)로 적어 둔다.
   CSS는 calc(N * var(--cqw, 1cqw))로 쓰므로, 이 단위를 아는 브라우저에서는 이 파일이 아무것도 하지 않고 계산도 그대로다. */
(function () {
  'use strict';
  var css = window.CSS;
  if (css && css.supports && css.supports('width', '1cqw')) return;
  if (!window.ResizeObserver || !window.MutationObserver) return;
  // CSS에서 container-type을 단 틀: 그림 위 단서 층과 우박 확대경은 폭·높이를 모두 재고,
  // 원정 현장 무대는 폭만 잰다 (container-type: inline-size).
  var FRAMES = '.hot-layer, .hail-loupe, .stage';
  var watched = [];
  function put(frame, name, value) {
    if (frame.style.getPropertyValue(name) !== value) frame.style.setProperty(name, value);
  }
  var sizes = new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var box = entries[i].contentRect, frame = entries[i].target;
      put(frame, '--cqw', box.width / 100 + 'px');
      if (!frame.classList.contains('stage')) put(frame, '--cqh', box.height / 100 + 'px');
    }
  });
  function watch(frame) {
    if (watched.indexOf(frame) < 0) { watched.push(frame); sizes.observe(frame); }
  }
  function look(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches(FRAMES)) watch(node);
    var inner = node.querySelectorAll(FRAMES);
    for (var i = 0; i < inner.length; i++) watch(inner[i]);
  }
  // 새로 붙은 틀은 그 화면을 그리기 전에 재고, 화면에서 빠진 틀은 더 재지 않는다.
  new MutationObserver(function (records) {
    for (var r = 0; r < records.length; r++) {
      var added = records[r].addedNodes;
      for (var n = 0; n < added.length; n++) look(added[n]);
    }
    watched = watched.filter(function (frame) {
      if (frame.isConnected) return true;
      sizes.unobserve(frame);
      return false;
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  look(document.documentElement);
})();
