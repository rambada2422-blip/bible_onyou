/* 출 15:27. 두 풍경은 같은 물가에 남긴 탐험대 기록이다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  function open(saved, leave, returnLabel) {
    const score = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const effectsEnabled = app.state.wilderness?.sound !== false;
    // The field's master mute also applies when revisiting it from the notebook.
    score.setPaused(!effectsEnabled);
    score.button.hidden ||= !effectsEnabled;
    const controller = new AbortController();
    const scenes = [false, true].map(later => {
      const picture = el('canvas');
      BO.drawWilderness(picture, 'elim', later);
      return picture;
    });
    const {width, height} = scenes[0];
    const picture = el('canvas', {width, height, 'aria-hidden':'true'});
    const g = picture.getContext('2d');
    const button = (label, click, cls) => el('button', {type:'button', class:cls, on:{click}}, label);
    let percent = saved.water && Number.isFinite(saved.percent) ? Math.min(100, Math.max(0, saved.percent)) : 0;
    const target = button('', mark, 'elim-target');
    const frame = el('div', {class:'elim-frame', role:'group', 'aria-label':'엘림의 물가 관찰 그림'}, picture, target);
    const slider = el('input', {type:'range', min:0, max:100, step:1, 'aria-label':'두 풍경 겹쳐 보기'});
    const tools = el('label', {class:'elim-compare'}, el('span', {}, '두 풍경 겹쳐 보기'), slider);
    const status = el('p', {role:'status', class:'ts-status'});
    const actor = el('span', {class:'cs-actor'});
    const role = el('strong');
    const caption = el('figcaption');
    const seal = button('말씀 펼치기 · 출 15:27', read, 'ts-seal');
    const back = button(returnLabel, () => dialog.close(), 'ts-back');
    const dialog = el('dialog', {class:'ts-dialog cs-dialog elim-dialog', 'aria-labelledby':'elim-study-title'},
      el('article', {class:'ts-page'},
        el('nav', {class:'ts-nav'}, back, score.button),
        el('header', {class:'ts-heading'}, el('small', {}, '『탐험대 이야기』 · 출애굽기 15:27'),
          el('h1', {id:'elim-study-title'}, '엘림의 샘과 종려나무')),
        el('div', {class:'ts-help cs-help'}, actor, el('div', {}, role, status)),
        el('figure', {class:'cs-card'}, frame, caption), tools, el('div', {class:'cs-actions'}, seal)));
    function describe() {
      const campVisible = percent >= 72;
      target.dataset.spot = saved.water ? 'tent' : 'water';
      target.hidden = saved.water && !campVisible || saved.tent === true;
      target.setAttribute('aria-label', saved.water ? '물가의 장막 짚기' : '물결이 보이는 샘 짚기');
      tools.hidden = !saved.water;
      const who = saved.tent ? 'onwoo' : saved.water ? 'hyu' : 'choeon';
      if (actor.dataset.who !== who) {
        actor.dataset.who = who;
        actor.replaceChildren(BO.wildFeel.portrait(who, saved.tent ? 'smile' : 'neutral'));
        role.textContent = {choeon:'최온 · 물결 찾기', hyu:'휴 · 풍경 대조', onwoo:'온우 · 말씀 대조'}[who];
      }
      const prompt = saved.tent ? '두 자리를 찾았어. 말씀에서 물가의 기록을 읽어 볼까?' :
        !saved.water ? '종려나무 아래, 물결이 보이는 곳을 짚어 봐.' :
        campVisible ? '같은 물가야. 새로 보이는 장막을 짚어 봐.' : '샘을 찾았어! 아래 손잡이를 오른쪽으로 밀어 보자.';
      if (status.textContent !== prompt) status.textContent = prompt;
      caption.textContent = saved.tent ? '관찰한 자리 2 / 2 · 물샘과 장막' :
        saved.water ? '관찰한 자리 1 / 2 · 물샘' : '관찰한 자리 0 / 2';
      slider.value = percent;
      slider.setAttribute('aria-valuetext', '물가에 장막이 보이는 그림 '+percent+'%');
      score.setCue(campVisible ? 'wild-tents' : 'wild-springs', .18);
    }
    function paint() {
      // Keep the two photographs registered when looking closer at the tents.
      g.save();
      if (saved.tent) {
        g.scale(2, 2);
        g.translate(-337, -114);
      }
      g.drawImage(scenes[0], 0, 0);
      const edge = Math.round(width * percent / 100);
      if (edge > 0) g.drawImage(scenes[1], 0, 0, edge, height, 0, 0, edge, height);
      if (edge > 0 && edge < width) {
        g.fillStyle = '#ffefd0'; g.fillRect(edge-1, 0, 3, height);
        g.fillStyle = '#40594c'; g.fillRect(edge+2, 0, 1, height);
      }
      g.restore();
    }
    function mark() {
      const first = !saved.water;
      if (first) saved.water = true;
      else saved.tent = true;
      if (effectsEnabled) sound.play(first ? 'ripple' : 'shutter', 'elim');
      const moveFocus = document.activeElement === target;
      app.save(); paint(); describe();
      if (moveFocus) (first ? slider : seal).focus({preventScroll:true});
    }
    picture.addEventListener('click', event => {
      const rect = picture.getBoundingClientRect();
      const x = (event.clientX - rect.left) * width / rect.width;
      const y = (event.clientY - rect.top) * height / rect.height;
      if (saved.tent) return;
      if (saved.water ? x <= width*percent/100 && BO.elimShore.tent(x,y) : BO.elimShore.water(g,x,y)) mark();
      else status.textContent = !saved.water ? '하늘 아래 초록빛 물가를 살펴봐.' :
        percent < 72 ? '오른쪽 물가까지 보이도록 손잡이를 밀어 봐.' : '종려나무 사이에 천으로 덮인 지붕이 보여.';
    });
    slider.addEventListener('input', () => {
      percent = Number(slider.value); saved.percent = percent;
      paint(); describe(); app.save();
    });
    function read() {
      saved.reading = '15:27'; app.save(); sound.stop(); score.setPaused(true);
      seal.focus({preventScroll:true});
      app.openFieldScroll('15:27', {'15:27':BO.wildScripture.verses['15:27']}, '15:27', () => {
        delete saved.reading; app.save(); score.setPaused(!effectsEnabled);
      });
    }
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type, score.gesture, true);
    for (const type of ['blur','pagehide']) window.addEventListener(type, sound.stop, {signal:controller.signal});
    document.addEventListener('visibilitychange', () => { if (document.hidden) sound.stop(); }, {signal:controller.signal});
    dialog.addEventListener('close', () => {
      controller.abort(); score.close(); sound.stop(); dialog.remove(); leave();
    }, {once:true});
    paint(); describe(); document.body.append(dialog); dialog.showModal();
    if (saved.reading === '15:27') read();
  }
  BO.elimStudy = {open};
})();
