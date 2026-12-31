// 열 가지 모험에서 쓰는 음원을 그대로 듣는 음악실. 곡을 고르기 전에는 내려받지 않는다.
(function(){
 'use strict';
 const titles=['','나일강의 매','호렙의 방울소리','작은 손, 단단한 흙','병거보다 빠르게','바다 한가운데 열린 길','열두 샘의 춤','아침 하늘의 선물','바람을 타는 물방울','시내산의 불빛','열 빛깔의 약속'];
 const number=n=>String(n).padStart(2,'0');
 const clock=t=>isFinite(t)?Math.floor(t/60)+':'+number(Math.floor(t%60)):'–:––';
 const icons={
  note:'M9 16V5l12-3v12M9 9l12-3M9 16a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0M21 14a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0',
  back:'M20 12H4m7-7-7 7 7 7',prev:'M5 4v16m14-16L8 12l11 8Z',next:'M19 4v16M5 4l11 8-11 8Z',
  play:'M7 4l13 8-13 8Z',pause:'M8 5v14m8-14v14',repeat:'M3 10V9a4 4 0 0 1 4-4h13m-3-3 3 3-3 3m4 6v1a4 4 0 0 1-4 4H4m3 3-3-3 3-3'
 };
 function icon(key){
  const v=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(v.namespaceURI,'path');
  v.setAttribute('viewBox','0 0 24 24');v.setAttribute('aria-hidden','true');
  p.setAttribute('d',icons[key]);p.setAttribute('stroke','currentColor');p.setAttribute('stroke-linejoin','round');
  p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-width',key==='pause'?'4':'2');
  p.setAttribute('fill',/^(play|next|prev)$/.test(key)?'currentColor':'none');v.append(p);return v;
 }
 function el(tag,cl,t){const e=document.createElement(tag);e.className=cl;if(t)e.textContent=t;return e}
 function btn(cl,label,action,key){
  const b=el('button','oa-btn '+cl);b.type='button';b.setAttribute('aria-label',label);
  if(key)b.append(icon(key));b.addEventListener('click',action);return b;
 }
 let dispose,first=Number(new URLSearchParams(location.search).get('music'));
 function stop(){dispose?.();dispose=null}
 function mount(shelf,info){
  if(!shelf)return;
  const hall=shelf.parentElement,d=hall.closest('dialog'),collection=shelf.querySelector('.bo-collection');
  const row=el('div','oa-bar'),open=btn('oa-launch','모험 음악 듣기',show,'note');
  open.append(el('b','','모험 음악'));collection.before(row);row.append(collection,open);
  let view;
  function show(){
   if(view)return;
   const oldScroll=d.scrollTop,player=new Audio(),gallery=el('section','oa-gallery');
   let n=first>=1&&first<=10?Math.floor(first):1,dead=false,playRequest=0;
   first=0;view=gallery;player.preload='none';player.volume=.75;
   const cards=[null,...shelf.querySelectorAll('.ex-card')];
   const names=cards.map(c=>c?.querySelector('.ex-caption b').textContent);
   const list=el('div','oa-list'),head=el('header','oa-head');
   const back=btn('oa-back','게임 목록으로 돌아가기',close,'back');
   back.append('게임 목록');
   head.append(back,el('h2','','모험 음악'),el('span','','전 10곡'));
   const art=el('div','oa-art'),caption=el('div','oa-title'),title=el('h3',''),game=el('p','');
   const bars=el('span','oa-bars');
   bars.setAttribute('aria-hidden','true');
   for(let i=0;i<7;i++)bars.append(el('i',''));
   caption.append(game,title);caption.setAttribute('aria-live','polite');art.append(caption,bars);
   const seek=el('input','oa-seek'),stamp=el('span','oa-stamp','0:00'),total=el('span','oa-stamp','–:––');
   seek.type='range';seek.min=0;seek.step=.1;seek.max=1;seek.value=0;seek.disabled=true;seek.setAttribute('aria-label','재생 위치');
   const bar=el('div','oa-timeline');bar.append(stamp,seek,total);
   const controls=el('div','oa-controls'),main=btn('oa-play','재생',toggle,'play');
   const repeat=btn('oa-loop','한 곡 반복',()=>{player.loop=!player.loop;repeat.setAttribute('aria-pressed',String(player.loop));message.textContent=player.loop?'한 곡 반복':'순서대로 듣기'},'repeat');
   repeat.setAttribute('aria-pressed','false');
   const launch=btn('oa-game','이 게임 열기',()=>{const target=n;close();info(target)});
   launch.append('게임 열기');
   controls.append(repeat,btn('oa-prev','이전 곡',()=>choose(n===1?10:n-1,true),'prev'),main,btn('oa-next','다음 곡',()=>choose(n===10?1:n+1,true),'next'),launch);
   const message=el('span','oa-msg');message.setAttribute('role','status');
   const tracks=cards.map((c,i)=>{
    if(!c)return;
    const b=btn('oa-track',i+'번 '+titles[i]+' 듣기',()=>i===n?toggle():choose(i,true));
    const label=el('span','oa-entry');label.append(el('b','',titles[i]),el('small','',names[i]));
    b.append(el('span','oa-num',number(i)),label,icon('play'));list.append(b);return b;
   });
   gallery.append(head,art,bar,controls,message,list);
   hall.classList.add('oa-open');shelf.append(gallery);d.scrollTop=0;
   const paths=i=>'assets/score/'+number(i)+'.mp3';
   function showPlaying(on){
    if(dead)return;
    gallery.classList.toggle('oa-playing',on);
    main.setAttribute('aria-label',on?'일시정지':'재생');main.replaceChildren(icon(on?'pause':'play'));
    const b=tracks[n];b.lastChild.replaceWith(icon(on?'pause':'play'));
    b.setAttribute('aria-label',n+'번 '+titles[n]+(on?' 일시정지':' 듣기'));
   }
   function choose(i,start){
    if(dead)return;
    player.pause();showPlaying(false);playRequest++;
    n=i;game.textContent=number(n)+'  ·  '+names[n];title.textContent=titles[n];
    launch.setAttribute('aria-label',names[n]+' 게임 열기');
    const cover=cards[n].querySelector('.ex-art').cloneNode(false);
    art.querySelector('.ex-art')?.remove();art.prepend(cover);
    tracks.forEach((b,k)=>b?.setAttribute('aria-current',String(k===n)));
    stamp.textContent='0:00';total.textContent='–:––';seek.value=0;seek.disabled=true;
    seek.style.setProperty('--fill','0%');message.textContent='';
    if(start)begin();
   }
   function fail(){if(!dead){message.textContent='재생을 다시 눌러 주세요';showPlaying(false)}}
   function begin(){
    if(dead)return;
    const id=++playRequest;
    if(player.getAttribute('src')!==paths(n)||player.error)player.src=paths(n);
    message.textContent='음악 불러오는 중…';
    player.play().catch(()=>{if(id===playRequest&&!dead)fail()});
   }
   function pause(){playRequest++;player.pause();message.textContent='';showPlaying(false)}
   function toggle(){if(player.paused)begin();else pause()}
   function refresh(){
    const len=player.duration;if(dead||!isFinite(len)||len<=0)return;
    total.textContent=clock(len);stamp.textContent=clock(player.currentTime);seek.max=len;
    seek.disabled=false;seek.value=player.currentTime;seek.style.setProperty('--fill',100*player.currentTime/len+'%');
    seek.setAttribute('aria-valuetext',stamp.textContent+' / '+total.textContent);
   }
   player.onplaying=()=>{if(!player.paused){showPlaying(true);message.textContent=''}};
   player.onpause=()=>{if(player.paused)showPlaying(false)};
   player.onended=()=>{if(!dead&&!player.loop&&!document.hidden){if(n<10)choose(n+1,true);else pause()}};
   player.ontimeupdate=player.ondurationchange=refresh;
   player.onerror=fail;seek.oninput=()=>{if(!seek.disabled){player.currentTime=+seek.value;refresh()}};
   const hide=()=>{if(document.hidden)pause()};
   function esc(e){e.preventDefault();e.stopImmediatePropagation();close()}
   d.addEventListener('cancel',esc,true);
   document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',pause);
   function cleanup(){
    dead=true;playRequest++;player.pause();player.removeAttribute('src');player.load();
    d.removeEventListener('cancel',esc,true);
    document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pause);
    gallery.remove();hall.classList.remove('oa-open');view=null;
   }
   function close(){stop();d.scrollTop=oldScroll;open.focus({preventScroll:true})}
   dispose=cleanup;choose(n,false);main.focus({preventScroll:true});
  }
  if(first>=1&&first<=10)show();
 }
 window.BOExAlbum={titles,mount,stop};
})();
