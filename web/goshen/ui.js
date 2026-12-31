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
    // 그림지도의 종이 결, 눌러 돌릴 수 있는 목판, 출발점에서 이어진 금빛 길.
    const TRAIL_STYLE=`
.gs-village .gs-topbar .gs-atlas {margin-right:auto;background:#fff0bd;color:#5b361b;font-weight:800;border:2px solid #fffbdd;border-radius:12px;box-shadow:0 2px 0 #9e5b2c,0 3px 9px #37210e44}
.gs-village .gs-atlas svg {width:25px;height:25px;stroke:none}
.gs-village .gs-atlas.done {background:#ffdb78}
.gs-village .gs-atlas {position:relative}
.gs-village .gs-atlas[data-count="1"]:after,.gs-village .gs-atlas[data-count="2"]:after {content:attr(data-count);position:absolute;right:-5px;top:-5px;background:#a33f22;color:#fff9e9;border:1px solid #ffeab1;width:19px;height:19px;border-radius:50%;line-height:17px;font-size:12px}
.gs-village .gs-tracks {position:absolute;height:0;transform-origin:0 0;pointer-events:none}
.gs-village .gs-tracks i {position:absolute;top:-5px;left:calc(34% + var(--step)*26%);width:10px;height:10px;transform:rotate(45deg);border-top:4px solid #ffef83;border-right:4px solid #ffef83;filter:drop-shadow(1px 1px 1px #79421d) drop-shadow(-1px -1px 1px #8d5527)}
.gs-village .gs-tracks i:first-child {opacity:.74}
.gs-village #gs-action[data-near=true] {background:linear-gradient(#ffe9ab,#f5bc53);border-color:#fff7df}
.gs-village #gs-action[data-near=true] svg {stroke-width:2.5}
.gs-village #gs-stick[data-way]:after {background:#fed764}
@media(max-width:380px) {
  .gs-village .gs-topbar .gs-atlas {flex-direction:column;font-size:12px;line-height:1.15;padding:2px 5px;gap:1px}
  .gs-village .gs-topbar .gs-atlas svg {width:20px;height:20px}
}
@media(max-width:309px) {.gs-village .gs-topbar .gs-atlas {display:none}}
.gs-seals,.gs-trail-entry {display:flex;align-items:center;gap:.4rem}
.gs-seals {padding:.2rem 0 .4rem;color:#82551c;font-size:.9rem}
.gs-seals b {margin-right:auto}
.gs-seals svg {display:block;width:26px;height:26px}
.gs-seals .empty {opacity:.33;filter:grayscale(.8)}
.gs-trail-entry {min-height:50px;width:100%;margin-top:.65rem;border:1px solid #d8b278;background:#fff0c7;color:#613615;border-radius:13px;padding:.42rem .68rem;touch-action:manipulation}
.gs-trail-entry svg {width:36px;height:36px;display:block}
.gs-trail-entry small {margin-left:auto;font-weight:750}
.gs-village #gs-panel:has(.gs-alley) {margin:auto;max-height:96dvh;width:min(97vw,28rem);border:2px solid #fff8df;box-shadow:0 0 0 2px #92632e,0 14px 40px #17241973}
.gs-village #gs-panel:has(.gs-alley)::backdrop {background:#172a27a1}
.gs-village .gs-sheet:has(.gs-alley) {padding:clamp(10px,3vmin,18px);background:radial-gradient(ellipse at top left,#fff9e8,#f9eaca)}
.gs-alley {display:grid;gap:.55rem}
.gs-alley-brief,.gs-alley-status {display:flex;align-items:center;gap:.58rem;line-height:1.34}
.gs-alley-brief {min-height:50px;padding:.28rem .58rem;box-shadow:0 2px 0 #183c36;border-radius:12px;background:linear-gradient(112deg,#174940,#26705e);color:#fffae7}
.gs-alley-brief img {width:42px;height:42px;border:2px solid #fcd690;border-radius:50%;background:#f8e0b9;object-fit:cover}
.gs-alley-brief b {font-size:clamp(.9rem,3.95vw,1.04rem);text-wrap:balance}
.gs-alley-status {font-weight:750;min-height:2.15rem;font-size:.94rem}
.gs-alley-badge svg {display:block;width:32px;height:32px}
.gs-road-grid {display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;min-width:0;max-width:100%;padding:clamp(6px,1.8vw,10px);border-radius:16px;background:radial-gradient(#a9763b4a 1px,transparent 1.3px) 4px 2px/21px 28px,radial-gradient(#fffc 1px,transparent 1.5px) 11px 7px/29px 19px,linear-gradient(125deg,#f6d38d,#edbe74 50%,#e6aa62);border:2px solid #bd804b;box-shadow:0 2px 0 #85502b,inset 0 0 0 3px #ffe7a5}
.gs-road-grid .gs-tile {min-width:0;width:100%;aspect-ratio:1;position:relative;display:block;background:none;padding:0;border:none;--path:#d59f6a;--dot:#694629;--angle:0deg}
.gs-road-grid .gs-tile svg {position:absolute;width:100%;height:100%;top:0;left:0;transform:rotate(var(--angle));pointer-events:none}
.gs-road-grid .gs-tile svg+svg {inset:7%;height:86%;width:86%;filter:drop-shadow(0 2px 1px #743f2280)}
.gs-road-grid .gs-tile.sand:after {content:"";position:absolute;inset:30% 28%;background:radial-gradient(ellipse at 32% 62%,#b0834d 0 9%,transparent 11%),radial-gradient(ellipse at 58% 67%,#b0834d 0 6%,transparent 8%),radial-gradient(ellipse at 52% 42%,#ffe9aa 0 6%,transparent 8%);opacity:.7}
.gs-road-grid button.gs-tile {border-radius:16%;box-shadow:0 2px 0 #70452a,0 3px 3px #844c1ebb,inset 0 0 0 2px #fff1b3;background:linear-gradient(130deg,#fff8d9,#ffe3a7);touch-action:manipulation}
.gs-road-grid button.gs-tile:before {content:"";position:absolute;inset:12%;background:radial-gradient(circle at 5% 7%,#89512388 0 3%,transparent 4%),radial-gradient(circle at 93% 95%,#89512388 0 3%,transparent 4%)}
.gs-road-grid .gs-tile.lit {--path:#ffdc62;--dot:#6a441d}
.gs-road-grid button.gs-tile.lit {background:linear-gradient(135deg,#35866e,#176253);box-shadow:0 2px 0 #164137,inset 0 0 0 2px #528e69}
.gs-road-grid button.gs-tile:active {transform:translateY(1px)}
.gs-road-grid button.gs-tile:focus-visible {outline:3px solid #174d55;outline-offset:1px;z-index:2}
.gs-road-grid button.gs-tile.advised {z-index:1;box-shadow:0 0 0 3px #bd4525,0 0 0 5px #ffefd4}
.gs-road-grid button.gs-tile.advised:after {content:"↻";position:absolute;top:-6px;right:-6px;border-radius:50%;width:23px;height:23px;line-height:21px;font-size:20px;font-weight:800;color:#fff;background:#b13817}
.gs-road-grid.won button.gs-tile {cursor:default}
.gs-village .gs-sheet:has(.gs-alley) .gs-choices {margin-top:.32rem}
.gs-village .gs-sheet:has(.gs-alley) .gs-choices button {flex:1 1 0}
.gs-village .gs-sheet:has(.gs-alley) .gs-choices .gs-alley-assist {font-weight:800;border-color:#a46c24;background:#ffdd83;color:#543316}
.gs-village .gs-sheet:has(.gs-alley) .gs-exit {display:none}
@media (orientation:landscape) and (max-height:520px) and (min-width:515px) {
  .gs-village #gs-panel:has(.gs-alley) {width:min(96vw,41rem)}
  .gs-village .gs-sheet:has(.gs-alley) {--board:min(54vw,calc(150dvh - 45px),23rem);padding:.65rem .8rem}
  .gs-village .gs-sheet:has(.gs-alley) .gs-sheet-header {margin-left:calc(var(--board) + 1rem)}
  .gs-alley {display:flex;flex-direction:column;margin-left:calc(var(--board) + 1rem)}
  .gs-road-grid {position:absolute;top:50%;left:.8rem;transform:translateY(-50%);width:var(--board)}
  .gs-village .gs-sheet:has(.gs-alley) .gs-choices {margin-left:calc(var(--board) + 1rem)}
  .gs-village .gs-sheet:has(.gs-alley) .gs-choices button {padding:.3rem}
}
@media (prefers-reduced-motion:no-preference) {
  .gs-road-grid button.gs-tile svg {transition:transform .16s ease-out}
  .gs-road-grid.won button.gs-tile {animation:gs-alley-hop .36s ease-out both;animation-delay:calc(.065s * var(--order))}
  .gs-road-grid.won [data-tile="4"]:after {content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 30% 10%,#fff7a6 0 4%,transparent 5%),radial-gradient(circle at 96% 22%,#ffe275 0 4%,transparent 5%),radial-gradient(circle at 13% 70%,#fff5c9 0 6%,transparent 7%);animation:gs-road-glints 1s .32s ease-out both}
  .gs-seals span:not(.empty),.gs-road-grid.won+.gs-alley-status .gs-alley-badge {animation:gs-alley-stamp .44s cubic-bezier(.2,.95,.34,1.56)}
  .gs-village .gs-tracks i {animation:gs-track-light 1.6s calc(.17s * var(--step)) infinite ease-in-out}
  .gs-village #gs-action[data-near=true] svg {animation:gs-alley-stamp .35s ease-out}
}
@keyframes gs-road-glints {0%{opacity:0;transform:scale(.35)}30%{opacity:1}100%{opacity:0;transform:scale(1.55) rotate(20deg)}}
@keyframes gs-alley-stamp {from{opacity:.35;transform:scale(.6) rotate(-25deg)}to{opacity:1;transform:none}}
@keyframes gs-alley-hop {45%{transform:translateY(-4px)}}
@keyframes gs-track-light {0%,65%,100%{opacity:.52}30%{opacity:1}}
`;
    // 고센의 선택 놀이와 발자국은 마을이 요청한 경우에만 만든다. 다른 현장 HUD는 바꾸지 않는다.
    const make = (tag, cls, label) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (label) el.textContent = label;
      if (tag === 'button') el.type = 'button';
      return el;
    };
    function artwork(content) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">'+content+'</svg>';
    }
    const atlas = artwork('<path d="m4 15 18-7 20 7 18-7v41l-18 7-20-7-18 7z" fill="#fff0bc" stroke="#6a3f1d" stroke-width="3" stroke-linejoin="round"/><path d="m22 10 20 7v37l-20-7z" fill="#dbb56b"/><path d="M11 42c-2-20 33 4 39-18" fill="none" stroke="#805337" stroke-dasharray="4 4" stroke-width="3"/><circle cx="12" cy="43" r="5" fill="#067766"/><path d="m45 18 10 9m0-11-10 12" stroke="#bf3e22" stroke-linecap="round" stroke-width="4"/>');
    const star = artwork('<circle cx="32" cy="32" r="30" fill="#9e591c"/><circle cx="32" cy="30" r="28" fill="#ffce65" stroke="#fff3bd" stroke-width="3"/><circle cx="32" cy="30" r="21" fill="#1b6357"/><path d="M32 10 37 24 52 24 40 34 44 49 32 40 20 49 24 34 12 24 27 24Z" fill="#ffda78"/><path d="m32 10 5 14 15 0-20 6-12 19 4-15-12-10 15 0z" fill="#fff4cc"/>');
    const palm = artwork('<ellipse cx="33" cy="55" rx="24" ry="5" fill="#ae7647" opacity=".4"/><path d="M20 55Q21 42 34 19" fill="none" stroke="#966037" stroke-width="9"/><path d="M21 53Q22 39 35 19" fill="none" stroke="#efba75" stroke-width="4" stroke-dasharray="5 2"/><path fill="#28644b" d="M33 24Q16 13 2 29Q10 8 32 17Q44 3 62 18Q42 15 33 24Q57 21 56 48Q46 31 33 24Q37 48 15 44Q27 35 33 24"/><path fill="#81a149" d="M33 24Q29 1 12 4Q21 13 33 24Q39 7 50 5Q46 14 33 24Q17 17 5 37Q17 27 33 24Q56 17 62 34Q46 28 33 24"/><circle cx="32" cy="26" r="4" fill="#cb7733"/><circle cx="39" cy="27" r="3" fill="#f3ad49"/>');
    const house = artwork('<path d="M7 18 42 8 58 18V49L39 56 7 46Z" fill="#91512c"/><path d="M7 18 39 27V56L7 46Z" fill="#e09852"/><path d="M4 15 39 5 61 16 39 28Z" fill="#ffcf83"/><path d="M12 15 39 8 53 16 38 23Z" fill="#cb8045"/><path d="M17 49V32L28 35V53Z" fill="#64371e"/><path d="M43 31 53 25V35L43 40Z" fill="#603619"/><path d="M6 23 39 33V37L6 27Z" fill="#f1b56e"/>');
    const cloth = house.replace('</svg>','<path d="M10 22 36 29V43Q22 43 10 36Z" fill="#126859"/><path d="M12 22 36 28V38L12 32Z" fill="#38b9a4"/><path d="M15 24V34M30 28V38" fill="none" stroke="#98e2c7" stroke-width="3"/></svg>');
    const bricks = artwork('<path d="M32 37V5" stroke="#694322" stroke-width="4"/><path d="M33 3 58 11 33 20Z" fill="#d44628" stroke="#fff3c6" stroke-width="2"/><g fill="#c96939" stroke="#7d3922" stroke-width="2"><rect x="8" y="42" width="23" height="14" rx="2"/><rect x="33" y="42" width="23" height="14" rx="2"/><rect x="20" y="26" width="24" height="14" rx="2"/></g><path d="M10 46H29M35 46H54M22 30H42" stroke="#ffc679" stroke-width="4"/>');
    const compass = artwork('<circle cx="32" cy="32" r="27" fill="#925922"/><circle cx="32" cy="30" r="25" fill="#184538" stroke="#ffdf8c" stroke-width="4"/><path d="M11 30H53M32 10V50" stroke="#e4b960" stroke-width="2"/><path d="M45 12 37 35 19 48 26 25Z" fill="#fff3c8"/><path d="M45 12 37 35 26 25Z" fill="#ef603f"/><circle cx="32" cy="30" r="4" fill="#ffc955"/>');
    let addOn, tracks, trailStyles, footSig='';
    function trailSetup() {
      if (addOn) return;
      trailStyles=make('style');
      trailStyles.textContent=TRAIL_STYLE;
      document.head.append(trailStyles);
      addOn=make('button','gs-nav gs-atlas');
      addOn.innerHTML=atlas+'<span>길 잇기</span>';
      addOn.setAttribute('aria-label','골목 잇기 · 수첩 속 선택 놀이');
      addOn.title='골목 잇기 · 수첩 속 선택 놀이';
      field.querySelector('.gs-back').after(addOn);
      listen(addOn,'click',()=>{if(canMove())handlers.trail?.();});
      tracks=make('div','gs-tracks');
      tracks.setAttribute('aria-hidden','true');
      for (let i=0;i<3;i++) {
        const mark=make('i');
        mark.style.setProperty('--step',i);
        tracks.append(mark);
      }
      tracks.hidden=true; field.prepend(tracks);
      signal.addEventListener('abort',()=>{addOn.remove();tracks.remove();trailStyles.remove();},{once:true});
    }
    function trailFeet(from,to) {
      if (!tracks) return;
      if (!from) { tracks.hidden=true; footSig=''; return; }
      const dx=(to.x-from.x)*innerWidth, dy=(to.y-from.y)*innerHeight;
      const length=Math.hypot(dx,dy);
      if (length<34) { tracks.hidden=true; footSig=''; return; }
      const startX=Math.round(from.x*innerWidth), startY=Math.round(from.y*innerHeight);
      const sig=startX+' '+startY+' '+Math.round(dx)+' '+Math.round(dy);
      if (sig===footSig) return;
      footSig=sig;
      tracks.hidden=false;
      tracks.style.transform='translate('+startX+'px,'+startY+'px) rotate('+Math.atan2(dy,dx)+'rad)';
      tracks.style.width=Math.round(length)+'px';
    }
    function trailLink(box,count,open) {
      const entry=make('button','gs-trail-entry');
      const medal=make('span');
      medal.innerHTML=count===3?star:atlas;
      entry.append(medal,make('b','','골목 잇기'), make('small','', '도장 '+count+' / 3  ›'));
      entry.addEventListener('click',open);
      box.append(entry);
    }
    function observation(box,count) {
      const strip=make('div','gs-seals');
      strip.append(make('b','',count===3?'세 곳 모두 발견!':'마을 발견 '+count+' / 3'));
      for (let i=0;i<3;i++){
        const icon=make('span');icon.innerHTML=star;
        if (i>=count) icon.className='empty';
        strip.append(icon);
      }
      box.append(strip);
    }
    // 길 모양은 각 칸의 두 입구를 직선·곡선으로 연결한다. 연결 확인과 저장은 미션에서만 한다.
    function tileArt(ports) {
      const mouths=['32 0','64 32','32 64','0 32'].filter((_,i)=>ports&(1<<i));
      const line='M'+mouths[0]+(mouths.length===1?'L32 32':(ports===5||ports===10?'L':'Q32 32 ')+mouths[1]);
      return artwork('<path d="'+line+'" stroke="#452c1d" opacity=".46" stroke-width="26" fill="none"/><path d="'+line+'" stroke="var(--path)" stroke-width="21" fill="none"/><path d="'+line+'" stroke="var(--dot)" stroke-dasharray="2 7" stroke-linecap="round" stroke-width="3.2" fill="none"/>');
    }
    function trailBoard(box,{state,round,name,portrait,initial,turn,hint,next,final}) {
      box.classList.add('gs-alley');
      const summary=make('div','gs-alley-brief');
      const avatar=make('img');
      avatar.alt=name;
      if (portrait) avatar.src=portrait;
      else avatar.hidden=true;
      const directions=['위','오른쪽','아래','왼쪽'];
      const guide=make('b');
      guide.textContent=['길 조각을 눌러 깃발까지 이어 봐!','청록 천 집을 빙 돌아가 볼까?','구불구불 이어진 골목을 찾자!'][round];
      summary.append(avatar,guide);
      const grid=make('div','gs-road-grid');
      grid.setAttribute('role','group');grid.setAttribute('aria-label','나침반에서 벽돌 마당 깃발까지 길 잇기');
      const buttons=[];
      const statusRow=make('div','gs-alley-status'),progress=make('span'), badge=make('span','gs-alley-badge');
      progress.setAttribute('role','status');
      statusRow.append(badge,progress);
      const assist=make('button','gs-alley-assist','힌트 보기');
      let complete=false, advised=null;
      function render({connected,won,current,stamps,unsaved}) {
        complete=won;
        const seen=Array.from(connected);
        buttons.forEach((cell,id)=>{
          if (!cell) return;
          cell.classList.toggle('lit',connected.has(id));
          cell.classList.remove('advised');
          if (cell.tagName!=='BUTTON') return;
          cell.style.setProperty('--angle',state.angles[id]*90+'deg');
          const facing=directions.filter((_,i)=>current[id]&(1<<i)).join(' · ');
          cell.setAttribute('aria-label',(Math.floor(id/5)+1)+'행 '+(id%5+1)+'열 · '+facing+(connected.has(id)?' · 연결됨':'')+(won?'':' · 돌리기'));
          cell.setAttribute('aria-disabled',String(won));
          if (won) {
            cell.style.setProperty('--order',seen.indexOf(id));
            cell.tabIndex=-1;
          }
        });
        const end=seen[seen.length-1];
        grid.classList.toggle('won', won);
        if (!badge.firstChild || won) badge.innerHTML=won?star:compass;
        if (won) {
          guide.textContent=final?'세 친구의 길을 모두 이었어!':'해냈어! 이제 마당까지 갈 수 있어.';
          progress.textContent=unsaved?'길 완성! 저장 공간이 부족해요.':name+'의 길 완성 · 도장 '+stamps+'/3';
          assist.textContent=final?'한 번 더':'다음 길';
          if (grid.contains(document.activeElement)) assist.focus({preventScroll:true});
        } else {
          progress.textContent=end===5?'나침반에서 출발해요.':'골목 '+(seen.length-1)+'칸 연결!';
        }
      }
      for (let i=0;i<15;++i) {
        const ports=state.ports[i],rotatable=ports&&i!==4&&i!==5;
        const cell=make(rotatable?'button':'div','gs-tile');
        buttons.push(cell);
        if (ports) {
          cell.dataset.tile=i;
          cell.innerHTML=tileArt(ports);
          if (rotatable) {
            cell.addEventListener('click',()=>{
              if (complete) return;
              const snapshot=turn(i);
              if (!snapshot) return;
              render(snapshot);
              if (advised!==null && !complete) {
                advised=hint();
                if (advised!=null) buttons[advised].classList.add('advised');
              }
            });
          } else {
            cell.insertAdjacentHTML('beforeend',i===5?compass:bricks);
            cell.setAttribute('role','img');
            cell.setAttribute('aria-label',i===5?'출발 나침반':'도착 깃발 · 벽돌 마당');
          }
        } else {
          cell.setAttribute('aria-hidden','true');
          if ([8,13,14].includes(i)) cell.innerHTML=i===8?cloth:house;
          else if ([0,10,12].includes(i)) cell.innerHTML=palm;
          else cell.classList.add('sand');
        }
        grid.append(cell);
      }
      assist.addEventListener('click',()=>{
        if (complete) return next();
        advised=hint();
        if (advised==null) return;
        buttons[advised].classList.add('advised');
        progress.textContent=(Math.floor(advised/5)+1)+'행 '+(advised%5+1)+'열을 돌려 봐요.';
        buttons[advised].focus({preventScroll:true});
      });
      box.append(summary,grid,statusRow,assist);
      render(initial);
    }
    function hud(patch) {
      if (!patch) return;
      if ('edges' in patch) edges(patch.edges);
      if (addOn && Number.isInteger(patch.trailStamps) && addOn.dataset.count!==String(patch.trailStamps)) {
        addOn.dataset.count=String(patch.trailStamps);
        addOn.classList.toggle('done',patch.trailStamps===3);
        addOn.innerHTML=(patch.trailStamps===3?star:atlas)+'<span>길 잇기</span>';
        addOn.setAttribute('aria-label','골목 잇기 · 선택 놀이 · 도장 '+patch.trailStamps+'개');
      }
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
      const assist=content.querySelector('.gs-alley-assist');
      if (assist) choices.append(assist);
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
      bind(nextHandlers) {handlers=nextHandlers||{}; if (handlers.trail) trailSetup();},
      trailBoard, trailFeet, trailLink, observation,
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
