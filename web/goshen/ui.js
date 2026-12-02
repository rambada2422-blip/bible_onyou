/* 탐험 HUD와 입력. 월드 이동만 연속으로 보내고 현장·성경 상태는 미션이 소유한다. */
(function () {
  'use strict';

  function create({returnScene='#palace-flies',returnLabel}={}) {
    const byId = id => document.getElementById(id);
    const field = byId('gs-field');
    const stick = byId('gs-stick');
    const action = byId('gs-action');
    const hide = byId('gs-hide');
    const help = byId('gs-help');
    const sound = byId('gs-sound');
    const dialog = byId('gs-panel');
    const title = byId('gs-title');
    const content = dialog.querySelector('.gs-sheet-content');
    const choices = dialog.querySelector('.gs-choices');
    const timing = byId('gs-timing');
    const target = timing.querySelector('.gs-target');
    const needle = timing.querySelector('.gs-needle');
    const controller = new AbortController();
    const keys = new Set();
    let handlers = {};
    let lastFocus = null;
    let returningFocus = false;
    let pointerId = null;
    let hidden = false;
    let currentX = 0;
    let currentY = 0;
    let minWindow = .4;
    let maxWindow = .6;
    let pendingDismiss = null;
    const signal = controller.signal;

    function listen(node, event, fn) {
      node.addEventListener(event,fn,{signal});
    }
    function text(node, value) {
      const label = value == null ? '' : String(value);
      if (node.textContent !== label) node.textContent = label;
      return label;
    }
    function attribute(node, key, value) {
      if (node.getAttribute(key)!==String(value)) node.setAttribute(key,String(value));
    }
    function setToggle(next) {
      hidden=Boolean(next);
      attribute(hide,'aria-pressed',hidden);
      text(hide.querySelector('span'),hidden ? '일어서기' : '숨기');
    }
    function canMove() {
      return !field.hidden && !dialog.open && !document.hidden;
    }
    function move(x,y) {
      if (x === currentX && y === currentY) return;
      currentX=x; currentY=y;
      const range=stick.clientWidth*.27;
      stick.style.setProperty('--stick-x',x*range+'px');
      stick.style.setProperty('--stick-y',y*range+'px');
      attribute(stick,'data-moving',x!==0 || y!==0);
      handlers.move?.(x,y);
    }
    function stopInput() {
      const id = pointerId;
      pointerId=null;
      if (id!==null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
      keys.clear();
      move(0,0);
    }
    function position(e) {
      const r=stick.getBoundingClientRect();
      const x=(e.clientX-r.left-r.width/2)/(r.width*.40);
      const y=(e.clientY-r.top-r.height/2)/(r.height*.40);
      const length=Math.hypot(x,y);
      if (length<.12) move(0,0);
      else move(x/Math.max(1,length),y/Math.max(1,length));
    }
    function release(e) {
      if (e.pointerId!==pointerId) return;
      pointerId=null;
      if (stick.hasPointerCapture(e.pointerId)) stick.releasePointerCapture(e.pointerId);
      keyMovement();
    }
    const axes = {
      ArrowUp:[0,-1], KeyW:[0,-1], ArrowDown:[0,1], KeyS:[0,1],
      ArrowLeft:[-1,0], KeyA:[-1,0], ArrowRight:[1,0], KeyD:[1,0]
    };
    function keyMovement() {
      if (pointerId!==null) return;
      let x=0,y=0;
      for (const k of keys) { x+=axes[k][0]; y+=axes[k][1]; }
      const length=Math.max(1,Math.hypot(x,y));
      move(x/length,y/length);
    }
    function toggleHide() {
      if (!canMove()) return;
      setToggle(!hidden);
      handlers.hide?.(hidden);
    }
    function keyDown(e) {
      if (!canMove() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (Object.hasOwn(axes,e.code)) {
        e.preventDefault();
        keys.add(e.code);
        keyMovement();
        return;
      }
      // Space on a focused button keeps native activation (bag, sound, hiding).
      if (e.code==='Space' && e.target.closest?.('button,a')) return;
      const controls={Space:()=>action.click(),KeyE:()=>action.click(),KeyH:toggleHide,KeyF:()=>help.click()};
      if (!controls[e.code]) return;
      e.preventDefault();
      if (!e.repeat) controls[e.code]();
    }
    function setMuted(muted) {
      attribute(sound,'aria-label',muted?'소리 켜기':'소리 끄기');
      attribute(sound,'title',muted?'소리 켜기':'소리 끄기');
      attribute(sound,'aria-pressed',Boolean(muted));
      attribute(sound.querySelector('use'),'href',muted?'#gs-i-muted':'#gs-i-sound');
      text(sound.querySelector('span'),muted?'무음':'소리');
    }
    function hud(patch) {
      if (!patch) return;
      if ('visible' in patch) {
        if (!patch.visible && !field.hidden && field.contains(document.activeElement)) {
          lastFocus=document.activeElement;
        }
        field.hidden=!patch.visible;
        if (field.hidden) stopInput();
        else if (returningFocus && !dialog.open) restoreFieldFocus();
      }
      if ('tier' in patch) attribute(field,'data-tier',patch.tier);
      if ('near' in patch) attribute(action,'data-near',Boolean(patch.near));
      if ('objective' in patch) text(byId('gs-task'),patch.objective);
      if ('actor' in patch) byId('gs-actor').hidden=!text(byId('gs-actor'),patch.actor);
      if ('objective' in patch || 'actor' in patch) {
        byId('gs-task-box').hidden=!byId('gs-task').textContent && byId('gs-actor').hidden;
      }
      if ('feedback' in patch) byId('gs-feedback').hidden=!text(byId('gs-feedback'),patch.feedback);
      if ('action' in patch) text(action.querySelector('span'),patch.action || '살펴보기');
      if ('actionDisabled' in patch) action.disabled=!!patch.actionDisabled;
      if ('hidden' in patch) setToggle(patch.hidden);
      if ('muted' in patch) setMuted(patch.muted);
      if ('bagGlow' in patch) {
        attribute(help,'data-glow',!!patch.bagGlow);
        text(help.querySelector('span'),patch.bagGlow?'가방 도움':'가방');
      }
      if ('looking' in patch) {
        hide.hidden=!!patch.looking;
        byId('gs-leave-look').hidden=!patch.looking;
        attribute(stick,'aria-label',patch.looking?'그릇 둘러보기':'이동 조이스틱');
      }
      if ('timingMin' in patch && Number.isFinite(patch.timingMin)) minWindow=Math.max(0,Math.min(1,patch.timingMin));
      if ('timingMax' in patch && Number.isFinite(patch.timingMax)) maxWindow=Math.max(0,Math.min(1,patch.timingMax));
      if ('timing' in patch) {
        timing.hidden=!Number.isFinite(patch.timing);
        if (!timing.hidden) {
          const marker=Math.max(0,Math.min(1,patch.timing));
          target.style.left=minWindow*100+'%';
          target.style.width=Math.max(0,maxWindow-minWindow)*100+'%';
          needle.style.left=marker*100+'%';
          // 화면 읽기에서는 매 프레임의 숫자 대신 맞출 수 있는 순간을 알려 준다.
          attribute(timing,'aria-label',marker>=minWindow&&marker<=maxWindow?'지금 짐 고정하기':'짐 고정 눈금');
        }
      }
    }
    function add(tag, value, className) {
      const node=document.createElement(tag);
      if (className) node.className=className;
      node.textContent=value;
      content.append(node);
      return node;
    }
    function addSource(source) {
      if (!source) return;
      const label=typeof source==='string' ? source : source.text;
      if (!label) return;
      if (typeof source.url==='string' && /^https?:\/\//i.test(source.url)) {
        const link=add('a',label,'gs-source');
        link.href=source.url; link.target='_blank'; link.rel='noopener noreferrer';
      } else add('small',label,'gs-source');
    }
    function addClue(bowl) {
      const figure=document.createElement('figure');
      figure.className='gs-clue';
      // 작은 화면에서 모양으로 읽는 단서. 바닥과 그릇 위에는 파리 무늬가 없다.
      figure.innerHTML='<svg viewBox="0 0 144 82" width="144" height="82" aria-hidden="true"><rect width="144" height="82" rx="12" fill="#e9e4c9"/><ellipse cx="72" cy="67" rx="47" ry="5" fill="#c6c39f"/><path d="M26 34q5 27 31 31h30q25-5 30-31" fill="#b56741" stroke="#624735" stroke-width="3"/><path d="M34 43q35 13 76 0M40 51q31 9 61 0" fill="none" stroke="#e4a968" stroke-width="3"/><ellipse cx="72" cy="33" rx="46" ry="13" fill="#ce8250" stroke="#624735" stroke-width="3"/><ellipse cx="72" cy="34" rx="38" ry="7" fill="#966046"/><path d="M39 33q31-9 66 0" fill="none" stroke="#714b38" stroke-width="2"/></svg><figcaption>그림 단서 · 그릇 가장자리</figcaption>';
      if(bowl==='bowl')figure.querySelector('figcaption').textContent='휴의 그림 단서 · 반죽 그릇';
      content.append(figure);
    }
    let stopFilm=null, stopTool=null;
    function removeFilm(){
      if(stopFilm){stopFilm();stopFilm=null;}
      if(stopTool){stopTool();stopTool=null;}
    }
    function addFilm(options){
      const video=document.createElement('video');
      video.controls=true;video.playsInline=true;video.preload='metadata';video.muted=options.muted;
      video.className='gs-film';video.setAttribute('aria-label',options.label||'둘째 재앙 · 개구리가 뒤덮은 집');
      const status=document.createElement('p');status.setAttribute('role','status');
      const hidden=()=>{if(document.hidden)video.pause();};
      video.onloadedmetadata=()=>{
        if(options.at>0 && Number.isFinite(video.duration))video.currentTime=Math.min(options.at,video.duration-.45);
      };
      video.ontimeupdate=()=>options.progress(video.currentTime);
      video.onended=options.ended;
      video.onerror=()=>{status.textContent=options.errorText||'영상을 불러오지 못했어요. 다시 열거나 마당의 기록을 볼 수 있어요.';};
      video.src=options.src;content.append(video,status);
      document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hiddenPage);
      function hiddenPage(){video.pause();}
      stopFilm=()=>{
        video.ontimeupdate=video.onloadedmetadata=video.onended=video.onerror=null;
        video.pause();video.removeAttribute('src');video.load();
        document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hiddenPage);
      };
      if(options.play)video.play().catch(()=>{if(video.isConnected&&!video.error)status.textContent='화면의 재생 버튼을 눌러요.';});
    }
    function addDateDial(dial){
      const label=document.createElement('label');label.className='gs-date-board';
      const name=document.createElement('strong');name.textContent='날짜 눈금';
      const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=dial.days.length-1;slider.step=1;slider.value=dial.value;
      slider.setAttribute('aria-label','날짜 눈금');
      const marks=document.createElement('span');marks.className='gs-date-marks';marks.setAttribute('aria-hidden','true');
      for(const day of dial.days){const mark=document.createElement('span');mark.textContent=day;marks.append(mark);}
      const selected=document.createElement('output');
      function paint(){
        const value=Number(slider.value);slider.setAttribute('aria-valuetext',dial.days[value]);selected.textContent='선택한 날짜 · '+dial.days[value];
      }
      slider.addEventListener('input',()=>{paint();dial.change(Number(slider.value));});
      paint();label.append(name,slider,marks,selected);content.append(label);
    }
    function panel(data) {
      removeFilm();
      stopInput();
      const opening=!dialog.open;
      if (opening && field.contains(document.activeElement)) lastFocus=document.activeElement;
      pendingDismiss=typeof data.onClose==='function'?data.onClose:null;
      text(title,data.title);
      byId('gs-eyebrow').hidden=!text(byId('gs-eyebrow'),data.eyebrow);
      content.replaceChildren();
      choices.replaceChildren();
      if (data.film) addFilm(data.film);
      if (data.tool) stopTool=data.tool(content)||null;
      if (data.pickPhoto) {
        const pick=data.pickPhoto;
        const aim=document.createElement('button');
        aim.type='button'; aim.className='gs-pick-photo';
        aim.setAttribute('aria-label','내 사진에서 사람들이 판 땅 짚기');
        const image=document.createElement('img'); image.src=pick.src; image.alt='휴가 강기슭에서 찍은 사진';
        const marker=document.createElement('i'); marker.hidden=true; marker.setAttribute('aria-hidden','true');
        const message=document.createElement('p'); message.setAttribute('role','status');
        let x=.5,y=.5;
        function mark(){
          marker.hidden=false;marker.style.left=(100*x)+'%';marker.style.top=(100*y)+'%';
        }
        aim.addEventListener('keydown',event=>{
          const delta={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}[event.key];
          if(!delta)return;
          event.preventDefault();x=Math.max(0,Math.min(1,x+delta[0]));y=Math.max(0,Math.min(1,y+delta[1]));mark();
        });
        aim.addEventListener('click',event=>{
          if(event.detail){
            const r=image.getBoundingClientRect();
            x=(event.clientX-r.left)/r.width;y=(event.clientY-r.top)/r.height;
          }
          mark();if(!pick.test(x,y))message.textContent='다시 살펴봐요. 밝은 모래에 파낸 구덩이가 보여요.';
        });
        aim.append(image,marker);content.append(aim,message);
      }
      if (data.photo) {
        const photo=document.createElement('img');
        photo.className='gs-photo'; photo.src=data.photo; photo.alt=data.photoAlt||'탐험 수첩에 남은 현장 사진';
        photo.id='gs-current-photo';
        const toggle=document.createElement('button');
        toggle.type='button';
        toggle.className='gs-photo-toggle';
        toggle.setAttribute('aria-controls',photo.id);
        toggle.setAttribute('aria-expanded','false');
        toggle.textContent='사진 전체 보기';
        toggle.addEventListener('click',()=>{
          const expanded=photo.classList.toggle('expanded');
          toggle.setAttribute('aria-expanded',String(expanded));
          toggle.textContent=expanded?'사진 접기':'사진 전체 보기';
        });
        content.append(photo,toggle);
      }
      if (Array.isArray(data.body)) data.body.forEach(line=>add('p',line));
      else if (data.body) add('p',data.body);
      if (data.clue) addClue(data.clue);
      if (data.dial) addDateDial(data.dial);
      if (data.verse) add('blockquote',data.verse);
      addSource(data.source);
      if (data.question) add('p',data.question,'gs-question');
      const items=data.choices||[];
      const hasPreferred=items.some(choice=>choice.primary);
      items.forEach((choice,index)=>{
        const button=document.createElement('button');
        button.type='button';
        button.textContent=choice.label;
        button.disabled=!!choice.disabled;
        if (choice.primary || (!hasPreferred && index===0 && items.length<3)) button.className='primary';
        button.addEventListener('click',()=>{if(!button.disabled) choice.run?.();});
        choices.append(button);
      });
      if (opening) dialog.showModal();
      dialog.scrollTop=0;
      content.parentElement.scrollTop=0;
      title.focus({preventScroll:true});
    }
    function closePanel() {
      removeFilm();
      if (!dialog.open) return;
      dialog.close();
      pendingDismiss=null;
      returningFocus=true;
      if (!field.hidden) restoreFieldFocus();
    }
    function restoreFieldFocus() {
      const node=lastFocus?.isConnected && !lastFocus.disabled && field.contains(lastFocus) ? lastFocus : stick;
      node.focus({preventScroll:true});
      lastFocus=null;
      returningFocus=false;
    }

    listen(stick,'pointerdown',e=>{
      if (pointerId!==null || e.button!==0 || !canMove()) return;
      e.preventDefault();
      stick.focus({preventScroll:true});
      pointerId=e.pointerId;
      stick.setPointerCapture(e.pointerId);
      position(e);
    });
    listen(stick,'pointermove',e=>{if (e.pointerId===pointerId) position(e);});
    for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(stick,name,release);
    listen(window,'keydown',keyDown);
    listen(window,'keyup',e=>{
      if (!keys.delete(e.code)) return;
      e.preventDefault();
      keyMovement();
    });
    listen(window,'blur',stopInput);
    listen(window,'resize',stopInput);
    listen(window,'pagehide',stopInput);
    listen(document,'visibilitychange',()=>{if(document.hidden) stopInput();});
    function gameButton(node,run) {
      // The second finger on a touchscreen often generates no click while the stick is held.
      // Handle that control on touchstart, and consume its compatibility click.
      let multiTouch=false;
      node.addEventListener('touchstart',event=>{
        multiTouch=event.touches.length>1 && canMove() && !node.disabled;
        if (!multiTouch) return;
        event.preventDefault();
        run();
      },{passive:false,signal});
      listen(node,'click',event=>{
        if(multiTouch && event.detail){multiTouch=false;return;}
        if(canMove() && !node.disabled) run();
      });
    }
    gameButton(action,()=>handlers.act?.());
    gameButton(hide,toggleHide);
    gameButton(byId('gs-leave-look'),()=>handlers.leaveLook?.());
    listen(help,'click',()=>{if(canMove()) handlers.hint?.();});
    listen(byId('gs-notes'),'click',()=>{if(canMove()) handlers.notes?.();});
    listen(sound,'click',()=>{if(canMove()) handlers.mute?.();});
    listen(dialog,'cancel',e=>{e.preventDefault();pendingDismiss?.();});
    const nested=/\/goshen\/(?:index\.html)?$/.test(location.pathname);
    for (const link of document.querySelectorAll('[data-return]')) {
      link.href=(nested?'../':'./')+'index.html'+returnScene;
      if(returnLabel){
        link.setAttribute('aria-label',returnLabel);link.title=returnLabel;
        if(link.classList.contains('gs-exit'))link.textContent=returnLabel;
      }
      listen(link,'click',e=>{
        if (handlers.home) {e.preventDefault();handlers.home();}
      });
    }
    return {
      bind(nextHandlers) {handlers=nextHandlers||{};},
      hud, panel, closePanel,
      dispose() {removeFilm();stopInput();controller.abort();if(dialog.open) dialog.close();handlers={};}
    };
  }
  window.GoshenUI={create};
}());
