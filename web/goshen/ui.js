/* 탐험 HUD와 입력. 월드 이동만 연속으로 보내고 현장·성경 상태는 미션이 소유한다. */
(function () {
  'use strict';

  function create({returnScene='#palace-flies'}={}) {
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
    // 조이스틱을 처음 보는 아이에게 '누른 채 밀기'를 도형 하나로 보여 준다 (GPT 최종 품질 검증 P1-5, 12-17).
    // 글은 미션이 hud({coach})로 넘기고, 빈 글이면 숨긴다. 손가락 입력은 그대로 조이스틱이 받는다.
    let coach = stick.querySelector('.gs-coach');
    if (!coach) {
      coach = document.createElement('span');
      coach.className = 'gs-coach'; coach.hidden = true; coach.setAttribute('aria-hidden','true');
      coach.innerHTML = '<i class="gs-coach-knob"></i><b class="gs-coach-label"></b>';
      stick.append(coach);
    }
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
    // 2차-01: 화면 밖 장소를 가리키는 가장자리 화살표 (강 현장에서만 미션이 넘긴다).
    const edgeMarks=[];
    function edges(list) {
      const points=Array.isArray(list)?list:[];
      while (edgeMarks.length<points.length) {
        const mark=document.createElement('span');mark.className='gs-edge';mark.setAttribute('aria-hidden','true');
        mark.textContent='➤';field.append(mark);edgeMarks.push(mark);
      }
      const w=field.clientWidth||1,h=field.clientHeight||1;
      edgeMarks.forEach((mark,i)=>{
        const goal=points[i];
        mark.hidden=!goal;
        if (!goal) return;
        const angle=Math.atan2((goal.y-.5)*h,(goal.x-.5)*w);
        mark.style.left=Math.min(.9,Math.max(.1,goal.x))*100+'%';
        mark.style.top=Math.min(.8,Math.max(.17,goal.y))*100+'%';
        mark.style.setProperty('--edge-turn',angle+'rad');
      });
    }
    function hud(patch) {
      if (!patch) return;
      if ('edges' in patch) edges(patch.edges);
      if ('way' in patch) {
        stick.toggleAttribute('data-way', Number.isFinite(patch.way));
        if (Number.isFinite(patch.way)) stick.style.setProperty('--way-angle', patch.way + 'deg');
      }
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
      // 아이가 고른 친구의 초상 (GPT 최종 품질 검증 P2-1). 꾸밈 그림이라 화면 읽기에서는 빠진다.
      if ('me' in patch) {
        const face=byId('gs-me');
        if (face) {
          face.parentElement.hidden = !patch.me?.src;
          text(byId('gs-friend-name'),patch.me?.name || '');
          if (patch.me&&patch.me.src) {
            if (face.getAttribute('src')!==patch.me.src) face.setAttribute('src',patch.me.src);
            face.dataset.friend=patch.me.id; face.hidden=false;
          } else { face.hidden=true; face.removeAttribute('src'); delete face.dataset.friend; }
        }
      }
      if ('objective' in patch || 'actor' in patch) {
        byId('gs-task-box').hidden=!byId('gs-task').textContent && byId('gs-actor').hidden;
      }
      if ('feedback' in patch) byId('gs-feedback').hidden=!text(byId('gs-feedback'),patch.feedback);
      if ('coach' in patch) coach.hidden=!text(coach.querySelector('.gs-coach-label'),patch.coach||'');
      if ('action' in patch) text(action.querySelector('span'),patch.action || '살펴보기');
      if ('actionDisabled' in patch) action.disabled=!!patch.actionDisabled;
      if ('hidden' in patch) setToggle(patch.hidden);
      if ('hideGlow' in patch) attribute(hide,'data-glow',!!patch.hideGlow);
      if ('muted' in patch) setMuted(patch.muted);
      if ('bagGlow' in patch) {
        attribute(help,'data-glow',!!patch.bagGlow);
        text(help.querySelector('span'),patch.bagGlow?'가방 도움':'가방');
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
    function addClue() {
      const figure=document.createElement('figure');
      figure.className='gs-clue';
      // 작은 화면에서 모양으로 읽는 단서. 바닥과 그릇 위에는 파리 무늬가 없다.
      figure.innerHTML='<svg viewBox="0 0 144 82" width="144" height="82" aria-hidden="true"><rect width="144" height="82" rx="12" fill="#e9e4c9"/><ellipse cx="72" cy="67" rx="47" ry="5" fill="#c6c39f"/><path d="M26 34q5 27 31 31h30q25-5 30-31" fill="#b56741" stroke="#624735" stroke-width="3"/><path d="M34 43q35 13 76 0M40 51q31 9 61 0" fill="none" stroke="#e4a968" stroke-width="3"/><ellipse cx="72" cy="33" rx="46" ry="13" fill="#ce8250" stroke="#624735" stroke-width="3"/><ellipse cx="72" cy="34" rx="38" ry="7" fill="#966046"/><path d="M39 33q31-9 66 0" fill="none" stroke="#714b38" stroke-width="2"/></svg><figcaption>그림 단서 · 그릇 가장자리</figcaption>';
      content.append(figure);
    }
    function panel(data) {
      stopInput();
      const opening=!dialog.open;
      if (opening && field.contains(document.activeElement)) lastFocus=document.activeElement;
      pendingDismiss=typeof data.onClose==='function'?data.onClose:null;
      text(title,data.title);
      byId('gs-eyebrow').hidden=!text(byId('gs-eyebrow'),data.eyebrow);
      content.replaceChildren();
      choices.replaceChildren();
      if (data.pickPhoto) {
        const pick=data.pickPhoto;
        const aim=document.createElement('button');
        aim.type='button'; aim.className='gs-pick-photo';
        aim.setAttribute('aria-label',pick.label||'내 사진에서 사람들이 판 땅 짚기');
        const image=document.createElement('img'); image.src=pick.src; image.alt=pick.alt||'휴가 강기슭에서 찍은 사진';
        const marker=document.createElement('i'); marker.hidden=true; marker.setAttribute('aria-hidden','true');
        // 힌트 자리(두 줄)를 처음부터 잡아 둔다. 힌트가 떠도 사진이 움직이지 않아 방금 본 자리를 그대로 다시 짚는다.
        const message=document.createElement('p'); message.className='gs-pick-hint'; message.setAttribute('role','status');
        let x=.5,y=.5,misses=0,guide=null;
        function mark(){
          marker.hidden=false;marker.style.left=(100*x)+'%';marker.style.top=(100*y)+'%';
        }
        function ripple(){
          const ring=document.createElement('span');ring.className='gs-pick-ripple';ring.setAttribute('aria-hidden','true');
          ring.style.left=(100*x)+'%';ring.style.top=(100*y)+'%';
          aim.append(ring);setTimeout(()=>ring.remove(),800);
        }
        aim.addEventListener('keydown',event=>{
          const delta={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}[event.key];
          if(!delta)return;
          event.preventDefault();x=Math.max(0,Math.min(1,x+delta[0]));y=Math.max(0,Math.min(1,y+delta[1]));mark();
        });
        aim.addEventListener('click',event=>{
          // 손가락·마우스는 짚은 자리에 모래 원이 한 번 번지고 사라진다. 화살표 키로 고를 때만 표시가 남는다.
          const touched=event.detail>0;
          if(touched){
            const r=image.getBoundingClientRect();
            x=(event.clientX-r.left)/r.width;y=(event.clientY-r.top)/r.height;marker.hidden=true;
          }else mark();
          if(pick.test(x,y,image.getBoundingClientRect()))return;
          if(touched)ripple();
          message.textContent=pick.miss||'다시 살펴봐요. 밝은 모래에 파낸 구덩이가 보여요.';
          // 두 번 빗나가면 짚을 자리에 금빛 원을 띄운다 (글을 건너뛰는 아이, 12-17). 손가락은 그대로 사진이 받는다.
          misses++;
          if(misses>=2&&!guide&&Array.isArray(pick.spot)&&pick.spot.length===2&&pick.spot.every(n=>Number.isFinite(n)&&n>=0&&n<=1)){
            guide=document.createElement('span');guide.className='gs-pick-guide';guide.setAttribute('aria-hidden','true');
            guide.style.left=(100*pick.spot[0])+'%';guide.style.top=(100*pick.spot[1])+'%';
            aim.append(guide);
          }
        });
        aim.append(image,marker);content.append(aim,message);
      }
      if (typeof data.mount==='function') {
        // 사진첩처럼 패널 안에서 직접 그리는 화면. 그 화면의 단추와 상태는 그린 쪽이 맡는다.
        const box=document.createElement('div');
        box.className='gs-mount';
        content.append(box);
        data.mount(box);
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
        const mark=data.photoMark;
        if(Array.isArray(mark)&&mark.length===2&&mark.every(n=>Number.isFinite(n)&&n>=0&&n<=1)){
          const wrap=document.createElement('div'),spot=document.createElement('i');
          wrap.className='gs-photo-focus';spot.setAttribute('aria-hidden','true');
          spot.style.left=mark[0]*100+'%';spot.style.top=mark[1]*100+'%';
          wrap.append(photo,spot);content.append(wrap,toggle);
          // 원본 사진은 바꾸지 않는다. 전체 보기에서 테두리를 거두고 다시 접으면 방금 짚은 곳을 보인다.
          const place=()=>{
            if(!photo.naturalWidth)return;
            const width=photo.clientWidth,height=photo.clientHeight;
            const scale=Math.max(width/photo.naturalWidth,height/photo.naturalHeight);
            spot.style.left=(width*.5+(mark[0]-.5)*photo.naturalWidth*scale)+'px';
            spot.style.top=(height*.52+(mark[1]-.52)*photo.naturalHeight*scale)+'px';
          };
          photo.addEventListener('load',place,{once:true});
          const observer=new ResizeObserver(place);observer.observe(photo);
          const cleanup=new MutationObserver(()=>{
            if(!wrap.isConnected){observer.disconnect();cleanup.disconnect();}
          });
          cleanup.observe(content,{childList:true});
        }else content.append(photo,toggle);
      }
      if (Array.isArray(data.body)) data.body.forEach(line=>add('p',line));
      else if (data.body) add('p',data.body);
      if (data.clue) addClue();
      if (data.verse) add('blockquote',data.verse);
      addSource(data.source);
      if (data.question) add('p',data.question,'gs-question');
      const items=data.choices||[];
      const hasPreferred=items.some(choice=>choice.primary);
      // 고침 62 (12-18): 할 일 밖의 되돌아가기 단추(quiet, 강기슭 사진 창의 '현장에서 다시 찍기')는 밑줄 글로 작게 둔다.
      // 이때 나머지 단추는 글 길이와 상관없이 같은 반 폭이다 (글이 긴 다시 찍기가 가장 넓어 눈에 띄던 것을 막는다).
      choices.classList.toggle('with-quiet',items.some(choice=>choice.quiet));
      items.forEach((choice,index)=>{
        const button=document.createElement('button');
        button.type='button';
        button.textContent=choice.label;
        button.disabled=!!choice.disabled;
        // 사진을 짚는 창은 사진이 할 일이다. 하나뿐인 '다시 찍기·돌아가기'를 진한 단추로 만들지 않는다 (12-17 아이 흉내 점검).
        // 고침 66 (12-18): 답을 고르는 창(answers)도 첫 답을 진하게 칠하지 않는다. 넷째 재앙 '사진에 장소 붙이기'에서
        // 틀린 답 '애굽 집 앞 사진'이 진한 단추라 11~13세 봇이 네 번 눌렀다 (아이 흉내 65판).
        if (choice.primary || (!hasPreferred && !data.pickPhoto && !data.answers && index===0 && items.length<3 && !choice.quiet)) button.className='primary';
        else if (choice.quiet) button.className='quiet';
        button.addEventListener('click',()=>{if(!button.disabled) choice.run?.();});
        choices.append(button);
      });
      if (opening) dialog.showModal();
      dialog.scrollTop=0;
      content.parentElement.scrollTop=0;
      title.focus({preventScroll:true});
    }
    function closePanel() {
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
    listen(byId('goshen-world'),'pointerdown',event=>{
      if(canMove() && event.isPrimary && event.button===0)handlers.inspect?.(event);
    });
    gameButton(action,()=>handlers.act?.());
    gameButton(hide,toggleHide);
    listen(help,'click',()=>{if(canMove()) handlers.hint?.();});
    listen(byId('gs-notes'),'click',()=>{if(canMove()) handlers.notes?.();});
    listen(sound,'click',()=>{if(canMove()) handlers.mute?.();});
    listen(dialog,'cancel',e=>{e.preventDefault();pendingDismiss?.();});
    const nested=/\/goshen\/(?:index\.html)?$/.test(location.pathname);
    for (const link of document.querySelectorAll('[data-return]')) {
      link.href=(nested?'../':'./')+'index.html'+returnScene;
      listen(link,'click',e=>{
        if (handlers.home) {e.preventDefault();handlers.home();}
      });
    }
    return {
      bind(nextHandlers) {handlers=nextHandlers||{};},
      hud, panel, closePanel,
      dispose() {stopInput();controller.abort();if(dialog.open) dialog.close();handlers={};}
    };
  }
  // 예전 저장 키와 맨 위의 현재 기록을 유지한다. 연령을 바꿀 때만 다른 연령의 기록을
  // 같은 값 안에 한 층으로 보관하므로, 저장이 거부되어도 기존 수첩이 덮어써지지 않는다.
  function selectRecord(current,arrived,fresh) {
    if(!['young','middle','older'].includes(arrived)||current?.tier===arrived)return current;
    const records={...current?.otherTiers};
    if(current?.tier){
      const {otherTiers,...old}=current;
      records[current.tier]=old;
    }
    const next=records[arrived]?.tier===arrived ? records[arrived] : fresh(arrived);
    delete records[arrived];
    if(Object.keys(records).length)next.otherTiers=records;
    return next;
  }
  window.GoshenUI={create,selectRecord};
}());
