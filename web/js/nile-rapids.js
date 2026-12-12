/* 탐험대의 일지를 배달하는 선택 도전. 한 칸씩 움직이고 물때에 따라 샛길이 열린다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const {courier:route, directions, start, sail} = BO.nileRoutes;
  const period = 2400;
  const penalty = 1500;
  const dispatchWindow = 8000;
  const defaultMessage = '갈대나 거품을 짚어 두 길을 비교해요. 배 옆 칸을 짚으면 출발해요.';
  const timeText = ms => (ms / 1000).toFixed(1) + '초';
  const clock = (mode, r) => mode === 'express' ? r.elapsed / period : r.beats / 2;
  const bankedTime = r => Math.round(r.elapsed + r.hits * penalty);
  // 이동한 칸만 보관한다. 물때를 기다리거나 막힌 순간은 노를 저은 발자취에 포함하지 않는다.
  const strokes={u:'up',l:'left',r:'right',d:'down'};
  const maxStrokes=256;
  function track(r) {
    if (typeof r.course!=='string'||r.course.length!==r.moves||r.moves>maxStrokes||/[^ulrd]/.test(r.course)) return null;
    const points=BO.nileRoutes.trace(route,Array.from(r.course,c=>strokes[c]));
    const last=points.at(-1);
    return points.length===r.moves+1 && last.x===r.x && last.y===r.y && last.found===r.found ? points : null;
  }

  function fresh() {
    return {...start(route), moves:0, beats:0, hits:0, elapsed:0, channels:0, rope:true, armed:false, direction:'right',course:''};
  }
  function restore(s) {
    const tile = s && route.rows[s.y]?.[s.x];
    if (!tile || tile === '#' || !Number.isInteger(s.x) || !Number.isInteger(s.y) ||
        ![s.moves,s.hits,s.beats].every(v => Number.isSafeInteger(v) && v >= 0) ||
        !Number.isFinite(s.elapsed) || s.elapsed < 0) return fresh();
    return {...fresh(), x:s.x,y:s.y,found:s.found === true,arrived:tile === 'D',
      moves:s.moves,beats:s.beats,hits:s.hits,elapsed:s.elapsed,course:track(s)?s.course:(s.moves===0&&s.x===route.start.x&&s.y===route.start.y?'':null),
      channels:[1,2,3].includes(s.channels) ? s.channels : 0,rope:s.rope === true,
      armed:s.rope === true && s.armed === true, direction:Object.hasOwn(directions,s.direction) ? s.direction : 'right'};
  }
  function open(back) {
    const saved = app.state.nileCourier || {};
    let mode = saved.mode === 'practice' ? 'practice' : 'express';
    const runs = {express:restore(saved.express),practice:restore(saved.practice)};
    const best = {};
    let letters=[1,2,3].includes(saved.letters)?saved.letters:0;
    const mailRoutes={};
    // 우표를 바꾸면 봉투에 담긴 실제 항로도 바꾼다. 저장하지 못한 옛 길은 추측하지 않는다.
    function filed(course,bit){
      const path=track({...route.dock,found:bit===1,course,moves:course?.length});
      return path?.at(-1).arrived?path:null;
    }
    for(const bit of [1,2]){
      const course=saved.mailRoutes?.[bit];
      if((letters&bit)&&filed(course,bit))mailRoutes[bit]=course;
    }
    // 우표마다 한 곳씩. 예전 항로나 다른 편지의 칸은 다음 배달에 표시하지 않는다.
    const stops={},pins={};
    function mark(bit,n){
      const course=mailRoutes[bit];
      const path=Number.isInteger(n)&&n>0&&n<course?.length&&filed(course,bit);
      if(path&&path[n]){
        stops[bit]=n;
        pins[bit]={...path[n],bit,next:directions[strokes[course[n]]],path};
      }else{
        delete stops[bit];delete pins[bit];
      }
    }
    for(const bit of [1,2])mark(bit,saved.stops?.[bit]);
    function departure(){
      return Object.keys(stops).length?'우표를 남긴 칸이 보여요. 지도에서 두 길을 번갈아 살펴봐요.':defaultMessage;
    }
    function recall(p){
      const title=p.bit===1?'갈대 우표':'배 우표';
      return title+' · 지난번엔 여기서 '+p.next.label+' '+p.next.arrow;
    }
    for (const kind of ['express','practice']) {
      for (const cargo of ['letter','flower','stamp']) {
        const key = kind + '-' + cargo;
        if (Number.isFinite(saved.best?.[key]) && saved.best[key] > 0) best[key] = saved.best[key];
      }
    }
    let run = runs[mode], tickingSince = null, tick = null, transition = null, frameId = null;
    let paused = !run.arrived && (run.moves > 0 || run.beats > 0), notice = departure();
    let pointer = null, lastTideLabel = '', shownPhase = 0;
    const events = new AbortController();
    const button = (label,css,fn) => el('button',{type:'button',class:css,on:{click:fn}},label);
    const heading = el('h1',{class:'river-name',tabindex:'-1'},route.name);
    const canvas = el('canvas',{class:'river-canvas',role:'img'});
    const board = el('div',{class:'river-map courier-map'},canvas);
    const paths=[
      null,
      [[1,3],[1,0],[7,0],[7,3]],
      [[1,3],[7,3]]
    ];
    let preview=0;
    function plan(selected) {
      if(paused||run.arrived)return;
      preview=selected??((preview+1)%paths.length);
      const pin=pins[preview];
      notice=pin?recall(pin)+' · 점선은 그때 길이에요.':[departure(),'온우 · 윗길은 멀지만 센 물살을 피해 갈대 우편을 챙겨요.','휴 · 가운데는 곧장 가요. 거품이 사라질 때 저어 봐요.'][preview];
      update();
    }
    canvas.tabIndex=0;
    canvas.setAttribute('aria-keyshortcuts','Enter V');
    canvas.setAttribute('aria-description','엔터로 두 길을 비교해요. 갈대나 물살을 짚거나 배 옆 칸을 눌러 보세요.');
    canvas.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.repeat){event.preventDefault();plan();}
    });
    board.style.setProperty('--river-cols',route.rows[0].length);
    board.style.setProperty('--river-rows',route.rows.length);
    const timerLabel = el('span');
    const cargo = el('span');
    const phaseLabel = el('span',{class:'courier-tide-label'});
    const forecast = el('span',{class:'courier-forecast'});
    const fill = el('span',{class:'courier-tide-fill'});
    const tideMeter = el('div',{class:'courier-meter'},phaseLabel,forecast,el('div',{class:'courier-tide-track','aria-hidden':'true'},fill));
    const note = el('p',{class:'river-status courier-note',role:'status'});
    const modes = el('div',{class:'courier-modes',role:'group','aria-label':'항해 방식'});
    const modeButtons = {};
    for (const [id,title] of [['practice','물살 연습'],['express','급행 배달']]) {
      modeButtons[id] = button(title,'courier-mode',() => changeMode(id));
      modes.append(modeButtons[id]);
    }
    const pad = el('div',{class:'river-pad',role:'group','aria-label':'노 젓기'});
    for (const [key,d] of Object.entries(directions)) {
      const btn = button(d.arrow,'river-key key-'+key,() => move(key));
      btn.setAttribute('aria-label', d.label+' 방향으로 노 젓기');
      pad.append(btn);
    }
    const ropeButton = button('밧줄 잡기','courier-rope',toggleRope);
    ropeButton.setAttribute('aria-keyshortcuts','R');
    const waitButton = button('물때 넘기기','river-tool',waitBeat);
    const retryButton = button('즉시 재도전','river-tool',restart);
    const playTools = el('div',{class:'courier-actions'},ropeButton,waitButton,retryButton);
    const controls = el('div',{class:'courier-controls'},pad,playTools);
    const pauseButton = button('잠깐 쉬기','river-nav-link',() => paused ? resume() : pause());
    const leave = button('물길로','river-nav-link',() => {
      pause(); events.abort(); observer.disconnect(); cancelPaint(); back();
    });
    const overlay = el('div',{class:'courier-pause',hidden:true},
      el('div',{},button('항해 이어가기','river-primary',resume),button('처음부터 배달','river-tool',restart)));
    overlay.setAttribute('role','group');
    overlay.setAttribute('aria-label','항해를 잠깐 멈췄어요.');
    board.append(overlay);
    const result = el('section',{class:'river-result',hidden:true});
    const goal = el('p',{class:'river-goal courier-goal'});
    const shell = el('main',{class:'river-screen courier-screen'},
      el('nav',{class:'river-nav'},leave,modes,pauseButton),
      el('div',{class:'river-layout'},el('div',{class:'river-chart'},
        heading,board,el('div',{class:'river-stats'},timerLabel,cargo),tideMeter),
        el('section',{class:'river-cockpit'},goal,controls,result,note)));
    app.show(shell); shell.parentElement.classList.add('river-app','courier-app');
    function persist() {
      app.state.nileCourier = {mode,letters,mailRoutes:{...mailRoutes},express:{...runs.express},practice:{...runs.practice},best:{...best}};
      if(Object.keys(stops).length)app.state.nileCourier.stops={...stops};
      app.save();
    }
    function sample(now = performance.now()) {
      if (tickingSince !== null) {
        run.elapsed += Math.max(0,now-tickingSince);
        tickingSince = now;
      }
    }
    function cancelPaint() {
      if (tick !== null) clearInterval(tick);
      if (frameId !== null) cancelAnimationFrame(frameId);
      tick = frameId = null; transition = null;
    }
    function startClock() {
      if (mode !== 'express' || tickingSince !== null || paused || run.arrived) return;
      tickingSince = performance.now();
      tick = setInterval(() => { sample(); paint(); },100);
    }
    function paint() {
      const beat = clock(mode,run), phase = Math.floor(beat)%2, frac = beat%1;
      shownPhase = phase;
      const width = Math.round(canvas.clientWidth*Math.min(devicePixelRatio || 1,2));
      const height = Math.round(canvas.clientHeight*Math.min(devicePixelRatio || 1,2));
      if (width && height) {
        if (canvas.width!==width || canvas.height!==height) {canvas.width=width;canvas.height=height;}
        const ctx=canvas.getContext('2d');
        ctx.setTransform(width/route.rows[0].length,0,0,height/route.rows.length,0,0);
        let boat = run;
        if (transition) {
          const pct = Math.min(1,(performance.now()-transition.t)/95);
          boat = {x:transition.x+(run.x-transition.x)*pct, y:transition.y+(run.y-transition.y)*pct};
          if (pct>=1) transition=null;
        }
        BO.drawNileBoard(ctx,{rows:route.rows,boat,reed:route.reed,dock:route.dock,direction:run.direction,
          found:run.found,tide:{phase,progress:frac,shield:run.armed},
          postmarks:run.arrived?null:preview?[pins[preview]].filter(Boolean):Object.values(pins),
          trail:pins[preview]?.path||paths[preview]?.map(([x,y])=>({x,y}))});
      }
      fill.style.transform='scaleX('+(1-frac)+')';
      const tide = phase===0 ? '왼쪽 물살이 세요' : '오른쪽 물살이 세요';
      if (lastTideLabel!==tide) { phaseLabel.textContent=tide; lastTideLabel=tide; }
      const warning=mode==='practice'&&!run.arrived&&frac===.5;
      const outlook=warning?(phase?'다음은 왼쪽':'다음은 오른쪽'):'';
      if(forecast.textContent!==outlook){
        forecast.textContent=outlook;
        forecast.classList.toggle('courier-next-left',phase===1);
      }
      const score = bankedTime(run);
      let timing = '항해  '+run.beats+'수';
      if (mode==='express') {
        timing = !run.arrived && score<dispatchWindow ? '종까지  '+timeText(dispatchWindow-score)
          : (run.arrived ? '배달 기록  ' : '종 울림 · ')+timeText(score);
      }
      if (timerLabel.textContent!==timing) timerLabel.textContent=timing;
    }
    function animate(x,y) {
      if (frameId!==null) cancelAnimationFrame(frameId);
      transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : {x,y,t:performance.now()};
      function frame() {
        frameId=null; paint();
        if (transition) frameId=requestAnimationFrame(frame);
      }
      frame();
    }
    function update() {
      for (const id of Object.keys(modeButtons)) modeButtons[id].setAttribute('aria-pressed',String(id===mode));
      for (const key of pad.children) key.disabled=paused||run.arrived;
      waitButton.disabled=paused||run.arrived;
      canvas.tabIndex=paused?-1:0;
      canvas.inert=paused;
      ropeButton.disabled=!run.rope || paused || run.arrived;
      ropeButton.setAttribute('aria-pressed',String(run.armed));
      ropeButton.textContent=run.armed ? '밧줄 잡음' : run.rope ? '밧줄 잡기' : '밧줄 사용함';
      waitButton.hidden=mode!=='practice';
      retryButton.hidden=mode!=='express' || !run.hits || paused;
      overlay.hidden=!paused; controls.hidden=goal.hidden=run.arrived; result.hidden=!run.arrived;
      pauseButton.textContent=paused ? '계속하기' : '잠깐 쉬기';
      pauseButton.disabled=run.arrived;
      cargo.textContent=run.found ? '갈대 우편' : '✉  탐험 일지';
      goal.textContent=mode==='express' ? '8초 안에 두 물살을 막힘없이 건너면 급행 도장을 받아요.' :
        '한 칸씩 배달해요. 두 수마다 물살이 바뀌고, 제자리에서 기다릴 수도 있어요.';
      if (!run.arrived) {
        note.textContent=notice;
      } else note.textContent='';
      const marks=Object.values(pins).filter(p=>!run.arrived&&(!preview||p.bit===preview)).map(p=>(p.bit===1?'갈대':'배')+' 우표 '+(p.y+1)+'행 '+(p.x+1)+'열');
      canvas.setAttribute('aria-label',['배 '+(run.y+1)+'행 '+(run.x+1)+'열, 깃발 4행 8열, 갈대 1행 5열',...marks].join(', '));
      paint();
    }
    function pause() {
      sample(); tickingSince=null; cancelPaint();
      paused=!run.arrived; persist(); update();
      if(paused&&!document.hidden)overlay.querySelector('button').focus({preventScroll:true});
    }
    function resume() {
      if (!paused) return;
      paused=false;
      if (run.moves || run.beats) startClock();
      update();
      canvas.focus({preventScroll:true});
    }
    function changeMode(id) {
      if (id===mode) return;
      sample(); tickingSince=null; cancelPaint();
      preview=0; mode=id; run=runs[id]; paused=!run.arrived && (run.moves>0 || run.beats>0);
      notice=departure(); persist();
      if (run.arrived) finish(false); else update();
    }
    function restart() {
      cancelPaint(); tickingSince=null; run=runs[mode]=fresh(); paused=false; preview=0;
      notice=departure();
      persist(); update(); heading.focus({preventScroll:true});
    }
    // 이 편지는 탐험대가 보내는 놀이 기록이다. 본문과 말풍선은 왕궁의 기존 대본을 그대로 읽는다.
    const posts=[
      {bit:1,name:'갈대',to:'온우',art:3,title:'일터에 온 명령',next:'이번엔 갈대 우편 없이 탐험 일지를 배달해 봐요.'},
      {bit:2,name:'배',to:'휴',art:5,title:'강가에서 본 변화',next:'윗길에 있는 갈대 우편도 챙겨 봐요.'}
    ];
    function stamp(post) {
      const img=el('canvas',{width:132,height:100,'aria-hidden':'true'});
      const c=img.getContext('2d'), reed=post.bit===1;
      c.scale(2,2);c.fillStyle='#fff0c4';c.fillRect(0,0,66,50);
      c.fillStyle=reed?'#38604f':'#254b68';c.fillRect(4,4,58,42);
      c.lineWidth=1.3;c.lineCap='round';c.strokeStyle='#ace2da';c.fillStyle='#ffc968';
      c.beginPath();c.arc(reed?44:18,16,7,0,Math.PI*2);c.fill();
      for(let i=0;i<2;i++){
        c.beginPath();c.moveTo(8,38+i*4);
        for(let x=8;x<56;x+=12){
          c.quadraticCurveTo(x+3,35+i*4,x+6,38+i*4);
          c.quadraticCurveTo(x+9,41+i*4,x+12,38+i*4);
        }
        c.stroke();
      }
      if(reed){
        for (const [x,y,turn] of [[21,18,-.45],[30,11,.13],[39,23,.62]]){
          c.save();c.translate(x,37);c.rotate(turn);c.strokeStyle='#d7dc87';c.lineWidth=1.5;
          c.beginPath();c.moveTo(0,0);c.lineTo(0,y-37);c.stroke();
          c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(2,-10,8,-11);c.stroke();
          c.fillStyle='#ffcc79';c.beginPath();c.ellipse(0,y-36,2,5,0,0,Math.PI*2);c.fill();c.restore();
        }
      }else{
        c.strokeStyle='#ffe3a0';c.beginPath();c.moveTo(33,32);c.lineTo(33,9);c.stroke();
        c.fillStyle='#fff3c7';c.beginPath();c.moveTo(36,10);c.lineTo(47,27);c.lineTo(36,27);c.closePath();c.fill();
        c.fillStyle='#efad69';c.beginPath();c.moveTo(15,30);c.lineTo(53,30);c.lineTo(45,36);c.lineTo(22,36);c.closePath();c.fill();
      }
      return img;
    }
    function mailbox() {
      const post=posts[run.found?0:1];
      const journal=el('dialog',{class:'river-journal courier-mail','aria-label':'나루 우체통'});
      const close=button('배달 결과로','river-tool',()=>journal.close());
      const open=button('','river-tool courier-open',()=>{
        journal.showModal();journal.scrollTop=0;drawTrack();
      });
      function label(){
        open.textContent='나루 우체통 · '+(letters===3?'2/2':letters?'1/2':'0/2');
      }
      label();
      const album=el('section',{class:'courier-album'});
      const cue=el('p',{role:'status'});
      const card=el('div',{class:'courier-card'});
      const tab=el('div',{class:'courier-choices'});
      const map=el('div',{class:'courier-spool'});
      let drawTrack=()=>{},activePost,loadedAt=0;
      function mapFor(chosen) {
        if(chosen===activePost)return;
        activePost=chosen;
        const course=chosen===post?run.course:mailRoutes[chosen.bit];
        const path=filed(course,chosen.bit);
        loadedAt=path?.findIndex(point=>point.found)??-1;
        map.replaceChildren();
        if(!path){
          drawTrack=()=>{};
          map.append(el('p',{},'이 기록에는 노를 저은 길이 남아 있지 않아요.'));
          return;
        }
        const moves=course.length;
        const paper=el('canvas',{width:512,height:384,'aria-hidden':'true'});
        const text=el('output',{});
        const bit=chosen.bit;
        const thumb=el('input',{type:'range',min:0,max:moves,step:1,value:course===mailRoutes[bit]?stops[bit]??moves:moves,'aria-label':'내가 저어 온 길'});
        const savedStep=el('p',{class:'courier-stop'});
        function remember(){
          if(!(letters&bit)||mailRoutes[bit]!==course)return;
          const n=Number(thumb.value);
          const index=n>0&&n<moves?n:undefined;
          if(stops[bit]===index)return;
          mark(bit,index);persist();
        }
        drawTrack=()=>{
          const i=Number(thumb.value),boat=path[i];
          const ctx=paper.getContext('2d');ctx.setTransform(64,0,0,64,0,0);
          BO.drawNileBoard(ctx,{rows:route.rows,boat,reed:route.reed,dock:route.dock,
            direction:i?strokes[course[i-1]]:'right',found:boat.found,trail:path.slice(0,i+1)});
          const beforeReed=bit===1&&!boat.found?' · 갈대 싣기 전':'';
          const words=i+' / '+moves+'칸 · '+(boat.found?'갈대 우편':'탐험 일지')+' · '+(boat.y+1)+'행 '+(boat.x+1)+'열';
          text.textContent=words;thumb.setAttribute('aria-valuetext',words+beforeReed);
          savedStep.textContent=(letters&bit)&&course===mailRoutes[bit]?(stops[bit]===i?
            '우표 저장 ✓ 다음 방향 '+pins[bit].next.arrow+' · 끝에 놓으면 지도 표시만 지워요.':'중간에 멈추면 다음 지도에 우표를 남겨요.'):'';
          savedStep.hidden=!savedStep.textContent;
        };
        thumb.addEventListener('input',()=>{remember();drawTrack();});
        map.append(paper,text,thumb,savedStep);
      }
      function show(chosen) {
        mapFor(chosen);
        if(journal.open)drawTrack();
        const entry=BO.palaceChapters[0].beats[chosen.art];
        card.replaceChildren(el('div',{class:'courier-received'},stamp(chosen),
          el('strong',{},chosen.to+'에게 · '+chosen.title)),
          el('p',{},entry.words),app.refChip(entry.ref,true));
        cue.textContent=letters!==3?chosen.next:loadedAt>0?'온우에게 보낸 편지예요. 갈대는 '+loadedAt+'칸째에 실었어요.':
          chosen.to+'에게 보낸 편지예요. 우표로 두 길을 바꿔 봐요.';
        for(const b of tab.children)b.setAttribute('aria-pressed',String(b.dataset.stamp===chosen.name));
      }
      function choose(item){
        journal.scrollTop=0;
        if(letters&post.bit){
          if(letters&item.bit)show(item);
          else cue.textContent=post.next;
        }else if(item!==post){
          cue.textContent=run.found?'온우 · 윗길에서 챙긴 우편물에 긴 잎이 보였어.':'휴 · 갈대 우편을 싣지 않았지? 일지를 실어 온 탈것을 찾아봐.';
        }else{
          letters|=post.bit;
          if(track(run))mailRoutes[post.bit]=run.course;
          persist();label();show(post);
        }
      }
      for(const item of posts){
        const pick=button('','courier-choice',()=>choose(item));
        pick.dataset.stamp=item.name;
        pick.append(stamp(item),el('span',{},item.name+' 우표'));tab.append(pick);
      }
      album.append(tab,cue);
      journal.append(el('div',{class:'courier-heading'},el('h2',{},'나루 우체통'),close),album,map,card);
      journal.addEventListener('close',()=>open.focus());
      if(letters&post.bit)show(post);
      else{
        mapFor(post);
        card.append(el('strong',{},post.to+'에게 · '+post.title),el('p',{},'왕궁에서 온 기록을 봉투에 넣었어요.'));
        cue.textContent=(run.found?'갈대 우편':'배로 온 일지')+'에 맞는 우표를 붙여 봐요.';
      }
      result.append(open,journal);
    }
    function finish(newDelivery) {
      tickingSince=null; cancelPaint(); paused=false;
      const bit=run.found?1:2;
      if(newDelivery&&(letters&bit)&&track(run)&&mailRoutes[bit]!==run.course){
        mailRoutes[bit]=run.course;mark(bit,null);
      }
      const key=mode+'-'+(run.found ? 'flower':'letter');
      const score=mode==='express' ? bankedTime(run) : run.beats;
      if (newDelivery && (!best[key] || score<best[key])) best[key]=score;
      const stamped = mode==='express' && score<=dispatchWindow && run.channels===3 && run.hits===0;
      if (newDelivery && stamped && (!best['express-stamp'] || score<best['express-stamp'])) best['express-stamp']=score;
      const fmt = n => mode==='express' ? timeText(n) : n+'수';
      const again = button('다시 배달하기','river-primary',restart);
      result.replaceChildren(el('h2',{},run.found ? '갈대 우편 도착!' : '탐험 일지 배달 완료!'),
        el('p',{},'이번 '+fmt(score)+' · '+(run.hits ? '물살에 '+run.hits+'번 막힘' : '물살을 말끔히 통과')),
        el('p',{class:'courier-best'},(run.found ? '갈대 우편' : '일지')+' 개인 최고  '+fmt(best[key] || score)),
        again);
      if (mode==='express') {
        if (stamped) result.prepend(el('strong',{class:'courier-stamp'},'급행 도장 획득'));
        else if (best['express-stamp']) result.append(el('p',{class:'courier-best'},'보유한 급행 도장 · '+timeText(best['express-stamp'])));
      }
      mailbox();
      const noteIndex=app.state.nile?.records?.findLastIndex(r=>r?.flower===true)??-1;
      if(noteIndex>=0&&noteIndex<4){
        const entry=BO.palaceChapters[0].beats[[0,1,2,5][noteIndex]];
        const letter=el('details',{class:'river-entry'},el('summary',{},'휴에게 건넨 항해 기록'),
          el('p',{},'『탐험대 이야기』 '+BO.nileRoutes.routes[noteIndex].name+'에서 표시한 갈대 쪽지예요.'),
          el('p',{},entry.words),app.refChip(entry.ref,true));
        result.append(letter);
      }
      persist(); update();
      if (newDelivery) again.focus({preventScroll:true});
    }
    function toggleRope() {
      if (paused || run.arrived || !run.rope) return;
      run.armed=!run.armed;
      notice=run.armed ? '밧줄을 잡았어요. 다음에 센 물살로 들어갈 때 써요.' : '밧줄을 챙겨 두었어요.';
      sample(); persist(); update();
    }
    function waitBeat() {
      if (paused || run.arrived || mode!=='practice') return;
      run.beats++; notice='한 수 기다렸어요. 물살을 살펴보세요.'; persist(); update();
    }
    function move(dir) {
      if (paused || run.arrived) return;
      preview=0;
      const next=sail(route,run,dir);
      if (!next) {notice='갈대밭이에요. 열린 물길을 골라 보세요.'; update();return;}
      sample(); startClock();
      const phase=shownPhase; // 마지막으로 보여 준 물살을 기준으로 입력을 판정한다.
      const tile=route.rows[next.y][next.x];
      const strong=tile===(phase===0 ? '~' : '=');
      if (strong && !run.armed) {
        run.hits++;run.beats++;
        const splash=el('span',{class:'courier-splash','aria-hidden':'true'});
        splash.style.left=(next.x+.5)*100/route.rows[0].length+'%';
        splash.style.top=(next.y+.5)*100/route.rows.length+'%';
        board.append(splash);splash.addEventListener('animationend',()=>splash.remove(),{once:true});
        notice=mode==='express' ? '센 물살! 기록에 1.5초가 더해졌어요. 흰 거품이 걷힐 때 저어 보세요.' :
          '센 물살에 막혔어요. 잠시 기다리거나 밧줄을 잡아 보세요.';
        persist(); update(); return;
      }
      const {x,y,found} = run;
      Object.assign(run,next,{direction:dir,moves:run.moves+1,beats:run.beats+1});
      run.course=run.course!==null&&run.moves<=maxStrokes?run.course+dir[0]:null;
      if (tile==='~') run.channels|=1;
      if (tile==='=') run.channels|=2;
      if (strong) {run.rope=false;run.armed=false;}
      notice = strong ? '밧줄로 물살을 건넜어요!' : !found && run.found ? '갈대 우편을 챙겼어요. 이제 나루로!' : '깃발 나루로 일지를 가져가세요.';
      if (run.arrived) { finish(true);return; }
      const here=Object.values(pins).filter(p=>p.x===run.x&&p.y===run.y);
      if(here.length&&!strong&&found===run.found)notice=here.map(recall).join(' / ');
      persist(); update(); animate(x,y);
    }
    const keyMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right'};
    window.addEventListener('keydown',e=>{
      if (run.arrived||e.altKey||e.ctrlKey||e.metaKey||e.repeat) return;
      if (Object.hasOwn(keyMap,e.key)) {e.preventDefault();move(keyMap[e.key]);}
      else if(e.key.toLowerCase()==='v')plan();
      else if(e.key.toLowerCase()==='r') toggleRope();
      else if(e.key==='Escape') paused ? resume() : pause();
    },{signal:events.signal});
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      pointer={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointercancel',()=>{pointer=null;});
    canvas.addEventListener('pointerup',e=>{
      if(!pointer||!e.isPrimary)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;
      if(Math.max(Math.abs(dx),Math.abs(dy))<16){
        const rect=canvas.getBoundingClientRect();
        const x=Math.floor((e.clientX-rect.left)*route.rows[0].length/rect.width);
        const y=Math.floor((e.clientY-rect.top)*route.rows.length/rect.height);
        const dir=Object.keys(directions).find(k=>run.x+directions[k].x===x&&run.y+directions[k].y===y);
        if(dir)return move(dir);
        const pin=Object.values(pins).find(p=>p.x===x&&p.y===y&&p.bit!==preview);
        if(pin)return plan(pin.bit);
        if(y===0)return plan(1);
        if(y===3&&x>2)return plan(2);
        plan();return;
      }
      move(Math.abs(dx)>Math.abs(dy) ? (dx>0?'right':'left') : (dy>0?'down':'up'));
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden && !run.arrived) pause();},{signal:events.signal});
    window.addEventListener('pagehide',pause,{signal:events.signal});
    const observer=new ResizeObserver(paint);observer.observe(canvas);
    if (run.arrived) finish(false); else update();
    heading.focus({preventScroll:true});
  }
  app.nileRapids={open};
})();
