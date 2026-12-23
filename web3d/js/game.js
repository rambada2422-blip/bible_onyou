/* 성경 탐험대 3D 샘플 — 떨기나무 장면 하나.
 * 주인공을 직접 움직여 탐험하고, 말씀 조각 3개를 모으고, 사건을 지켜본 뒤 관문을 지난다.
 * 대본은 2D 시범판과 같은 web/js/content.js(독립 검증을 거친 문장)를 그대로 쓴다.
 */
/* 역할별 파일은 함수를 먼저 등록한 뒤, 원래 game.js 순서로 초기화한다.
 * G는 모듈 사이에서 바뀌는 상태와 함수를 연결하는 비공개 객체다.
 * 모든 초기화가 끝난 뒤 화면과 프레임을 시작한다. */
(function () {
  'use strict';
  // 고침 106 (12-19): 휴대폰에서 그림·영상을 길게 누르면 안드로이드 크롬·삼성 인터넷이 '이미지 다운로드·새 탭에서 열기' 같은
  // 브라우저 메뉴를 띄운다. 아이가 그림을 누르고 있다가 그 메뉴로 게임 밖에 나가지 않게, 그림·영상·그림판 위의 메뉴만 막는다.
  // 글자 칸 (장·절 적기)과 링크는 그대로 둔다. 아이폰 사파리는 스타일의 '-webkit-touch-callout: none'이 막는다.
  if (!window.__onyouImageMenu) {
    window.__onyouImageMenu = true;
    document.addEventListener('contextmenu', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      if (target.closest('img, video, canvas, svg') && !target.closest('a[href], input, textarea, [contenteditable]')) event.preventDefault();
    });
  }
  var G = {}, modules = BO3D.gameModules;
  var initialize = [
    modules.scene(G),
    modules.ui(G),
    modules.awe(G),
    modules.exploration(G),
    modules.travel(G),
    modules.jordan(G),
    modules.story(G),
    modules.controls(G),
    modules.loop(G),
    modules.debug(G)
  ];
  modules.save(G);
  for (var i = 0; i < initialize.length; i++) {
    if (initialize[i]() === false) return;
  }

  // 3D 단일 파일에는 원정 스크립트가 없다. 같은 기기에서 소리를 끄고 왔으면
  // 첫 입장·이어 하기에도 반영하고 원정 저장은 이곳에서 고치지 않는다.
  try { G.quietEntry = JSON.parse(localStorage.getItem('onyou.campaign.v1'))?.sound === false; }
  catch (_) { G.quietEntry = false; }
  if (G.quietEntry) G.setMuted(true);
  function campaignMute() {
    G.quietEntry = true;
    G.setMuted(true);
    if (G.prologue) G.prologue.mute();
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== 'onyou.campaign.v1') return;
    try { if (JSON.parse(e.newValue)?.sound === false) campaignMute(); } catch (_) {}
  });
  window.addEventListener('onyou-soundchange', function (e) {
    if (e.detail === false) campaignMute();
  });
  G.resize();
  if (new URLSearchParams(location.search).get('mission') === 'prologue') modules.prologue(G);
  else G.menu();
  requestAnimationFrame(G.frame);
})();
