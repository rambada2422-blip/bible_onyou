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
    // 그림 속 나무를 실제 수로 오해하지 않도록 출 15:27에 따른 기호를 따로 센다.
    const young=app.state.tier==='t1';
    const groups=el('details',{class:'elim-groups'+(young?' el-oneline':'')});
    const legend=el('summary',{},'물샘과 종려나무 세기');
    const collection=el('div',{class:'elim-count'});
    const field=BO.elimLens.inventory();
    const copy=field?app.tapAfterDrag(button('그늘막에서 센 묶음 옮기기',()=>{
      saved.symbols|=field;
      app.save();render();
      feedback.textContent='그늘막과 수첩에서 센 묶음을 합쳤어요. 같은 묶음은 한 번만 세요.';
      focusRow(rows.find((b,i)=>!(saved.symbols&(1<<i)))||compare);
    },'cs-step')):null;
    const feedback=el('p',{role:'status'});
    const compare=button('기록 대조',check,'cs-step');
    const again=button('다시 세기',()=>{
      saved.symbols=0;app.save();render();
      feedback.textContent=young?'맨 위 물샘 한 줄부터 세어 봐요.':'원하는 묶음부터 세어 봐요.';
      focusRow(rows[0]);
    },'cs-step');
    // 피드백이 길어질 때에도 다시 누를 단추가 화면 아래에 걸리지 않게 한다.
    function focusRow(node){
      node.focus({preventScroll:true});
      reveal(node);
    }
    function reveal(node){
      const r=node.getBoundingClientRect();
      if(r.bottom>window.innerHeight-8||r.top<8)node.scrollIntoView({block:'center',behavior:'instant'});
    }
    const guide=el('p',{},young?'한 줄씩 짚어 세어요.':'출 15:27을 따라 수첩에 옮긴 기호예요. 한 줄씩 짚으며 세어 봐요.');
    groups.append(legend,el('div',{class:'el-sheet'},guide,copy,collection,feedback,
      el('div',{class:'cs-actions'},compare,again)));
    saved.symbols=Number.isInteger(saved.symbols)?saved.symbols&1023:0;
    const rows=[],counts=[];
    for(const [name,shape,n,total] of [['물샘','spring',4,3],['종려나무','palm',10,7]]){
      const count=el('strong',{});
      const stack=el('section',{class:'elim-stack'},count);
      const start=rows.length;
      for(let i=0;i<total;i++){
        const k=rows.length;
        const row=button('',()=>{
          saved.symbols^=1<<k;app.save();render();
          if(young)(rows.find(b=>!b.hidden)||compare).focus({preventScroll:true});
          feedback.textContent=name+' '+(i+1)+'번째 묶음'+(saved.symbols&(1<<k)?'을 셌어요.':'을 다시 볼게요.');
          if(effectsEnabled&&score.button.dataset.muted!=='true')sound.play(shape==='spring'?'ripple':'leaves','elim');
        },'elim-row');
        row.setAttribute('aria-label',name+' '+(i+1)+'번째 묶음 · '+n+'개');
        for(let j=0;j<n;j++)row.append(el('i',{class:'elim-'+shape,'aria-hidden':'true'}));
        stack.append(row);rows.push(row);
      }
      counts.push(()=>{
        const checked=rows.slice(start,start+total).filter((_,i)=>saved.symbols&(1<<(start+i))).length;
        count.textContent=name+' · '+(checked*n);
      });
      collection.append(stack);
    }
    function render(){
      counts.forEach(f=>f());
      if(copy)copy.disabled=(saved.symbols&field)===field;
      rows.forEach((b,i)=>{b.classList.remove('elim-missed');b.setAttribute('aria-pressed',String(!!(saved.symbols&(1<<i))));});
      legend.textContent=young&&groups.open?'물가 그림으로 돌아가기':'물샘과 종려나무 세기'+(saved.symbols===1023?' ✓':'');
      if(young){
        const i=rows.findIndex((_,n)=>!(saved.symbols&(1<<n)));
        rows.forEach((b,n)=>b.hidden=n!==i);
        if(copy)copy.hidden=copy.disabled;
        again.hidden=!!copy&&!copy.hidden;
        guide.textContent=i<0?'다 셌어요. 온우의 기록과 맞춰 봐요.':
          i<3?'물샘 네 곳씩 묶었어요. 한 줄만 짚어요.':'종려나무 열 그루씩 묶었어요. 한 줄만 짚어요.';
      }
    }
    function check(){
      const missing=rows.find((b,i)=>!(saved.symbols&(1<<i)));
      if(missing){
        feedback.textContent='아직 세지 않은 줄이 있어요. 테두리 안의 기호를 짚어 봐요.';
        missing.classList.add('elim-missed');focusRow(missing);
      }else{
        feedback.textContent='물샘 12곳, 종려나무 70그루예요. 출 15:27에서 확인해요.';
        focusRow(compare);
        if(effectsEnabled&&score.button.dataset.muted!=='true')sound.play('found','elim');
      }
    }
    if(young)groups.addEventListener('toggle',()=>{
      render();if(groups.open)dialog.scrollTop=0;
    });
    render();
    const dialog = el('dialog', {class:'ts-dialog cs-dialog elim-dialog', 'aria-labelledby':'elim-study-title'},
      el('article', {class:'ts-page'},
        el('nav', {class:'ts-nav'}, back, score.button),
        el('header', {class:'ts-heading'}, el('small', {}, '『탐험대 이야기』 · 출애굽기 15:27'),
          el('h1', {id:'elim-study-title'}, '엘림의 샘과 종려나무')),
        el('div', {class:'ts-help cs-help'}, actor, el('div', {}, role, status)),
        el('figure', {class:'cs-card'}, frame, caption), tools, el('div', {class:'cs-actions'}, seal),groups));
    function describe() {
      const campVisible = percent >= 72;
      target.dataset.spot = saved.water ? 'tent' : 'water';
      target.hidden = saved.water && !campVisible || saved.tent === true;
      target.setAttribute('aria-label', saved.water ? '물가의 장막 짚기' : '물결이 보이는 샘 짚기');
      tools.hidden = !saved.water;groups.hidden=!saved.tent;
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
      if (effectsEnabled && score.button.dataset.muted!=='true') sound.play(first ? 'ripple' : 'shutter', 'elim');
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
    window.addEventListener('resize',()=>{
      const active=document.activeElement;
      if(dialog.open&&groups.open&&groups.contains(active))reveal(active);
    },{signal:controller.signal});
    dialog.addEventListener('close', () => {
      controller.abort(); score.close(); sound.stop(); dialog.remove(); leave();
    }, {once:true});
    paint(); describe(); document.body.append(dialog); dialog.showModal();
    if (saved.reading === '15:27') read();
  }
  BO.elimStudy = {open};
})();
