/* 출애굽기 열 장면의 시간, 재개, 원문 안내와 기록. 기존 본편 저장은 읽거나 쓰지 않는다. */
(function(){
 'use strict';
 const el=BO.app2d.el;
 const scenes=[null,
  ['나일강 추격전','출 2:1–10','모세의 어머니는 갈대 상자를 강가 갈대 사이에 놓았고 누이가 멀리서 지켜봤어.','낙타를 타고 바구니를 따라가! 태양 고리 앞에서 점프하고 깃털 세 개로 날아 봐.','낙타 추격과 날개, 장애물은 탐험대가 상상한 놀이야.'],
  ['호렙의 양 떼','출 3:1–6','모세는 장인의 양 떼를 이끌고 하나님의 산 호렙에 이르렀어.','가까운 양은 휘파람으로, 먼 양은 ‘콩이 출동’으로 불러! 8초 안에 ‘우리로’ 데려가면 보너스!','목장의 풍경과 강아지 콩이, 금방울 양은 상상한 거야.'],
  ['짚 없는 벽돌 일터','출 5:6–19','출애굽기 1장에서 이미 강제 노동이 시작됐어. 5장에서는 바로가 짚도 주지 않고 같은 수의 벽돌을 요구했어.','일터에서 벽돌을 만들고 나일강에서 배를 몰아 봐! 금빛 연꽃을 모으고 두 깃발 사이로 지나가자.','배로 운반하기와 창고 짓기는 놀이야. 힘든 일을 강요받은 사람들의 마음도 기억하자.'],
  ['바로의 군대를 피해','출 14:5–14','바로의 군대가 병거를 타고 바닷가에 머물던 이스라엘 백성을 뒤쫓았어.','발판을 잇달아 밟아 뒤쪽 문을 닫아! 울타리를 뛰어넘고 병거가 다가오면 질주해.','협곡 추격전과 탈출 방법은 상상한 놀이야.'],
  ['홍해 사이로','출 14:21–22','물이 양쪽에 벽처럼 서고 백성은 바다 가운데 마른 땅으로 걸어갔어.','가족을 모아 빛의 문을 통과해! 분홍 아기 가오리도 엄마에게 데려다줘.','가오리와 고래, 진주, 빛의 문은 상상한 거야.'],
  ['마라에서 엘림까지','출 15:22–27','마라의 쓴 물이 단물로 바뀌었어. 이후 엘림에는 샘 열둘과 종려나무 일흔 그루가 있었어.','왼쪽 샘에서 오른쪽 나무까지 물길을 이어! 물레방아와 금빛 연꽃을 눌러 봐.','수로로 샘을 잇는 일은 탐험대가 만든 놀이야.'],
  ['아침의 만나','출 16:13–30','사람들은 먹을 만큼 만나를 거뒀어. 여섯째 날에는 두 배를 거두고 일곱째 날엔 쉬었어.','광야에서는 흰 만나를 따라가며 ‘날개 톡!’을 눌러 봐. 들판에서는 반짝이는 만나를 모아 가족에게 가져다줘.','달리기와 바람 질주, 가족에게 배달하는 모험은 놀이로 꾸몄어.'],
  ['르비딤 물 배달','출 17:1–7','르비딤에서 백성이 목말라했어. 하나님이 말씀하신 대로 모세가 반석을 치자 물이 나왔어.','장막을 눌러 물을 배달해! 모래바람은 질주로 뚫고 멀리 있는 장막엔 매를 보내 봐.','미로와 매, 배달 순서는 상상한 거야.'],
  ['시내산 기억 여행','출 19–20장','시내산에 우레가 울리고 번개가 쳤어. 하나님은 백성에게 지킬 말씀을 들려주셨어.','빛난 순서대로 누르거나 그림 짝을 찾아! 별이 고리에 오면 점프해서 보너스를 노려 봐.','그림과 순서 맞추기는 탐험대의 기억 놀이야.'],
  ['성막의 직조공','출 35:25–26, 36:8','사람들이 실을 잣고 솜씨 좋은 이들이 여러 빛깔의 실로 성막의 휘장을 만들었어.','실타래를 끌어 본보기와 같은 칸을 짜! 실 감기를 꾹 눌렀다가 금빛 칸에서 손을 떼 봐.','색실 퍼즐의 모양은 놀이를 위해 그렸어.']
 ];
 const DURATION=600,ns='bo:ex10:v1:',cache=new Map();
 let volatile=false;
 const clock=t=>Math.floor(Math.ceil(t)/60)+':'+String(Math.ceil(t)%60).padStart(2,'0');
 const unit=n=>n===3?'장':'점';
 function read(key){
  try{if(!volatile)return JSON.parse(localStorage.getItem(ns+key)||'null')}catch(e){}
  return cache.get(key)||null;
 }
 function set(key,value){
  cache.set(key,value);
  try{if(value===null)localStorage.removeItem(ns+key);else localStorage.setItem(ns+key,JSON.stringify(value))}catch(e){volatile=true}
 }
 function saved(n){
  const r=read('run'+n);
  return r&&r.scene===n&&Number.isFinite(r.elapsed)&&r.elapsed>=0&&r.elapsed<DURATION&&Number.isInteger(r.score)&&r.score>=0&&r.data&&typeof r.data==='object'&&!Array.isArray(r.data)?r:null;
 }
 function record(n){const r=read('best'+n);return r&&Number.isSafeInteger(r.best)&&r.best>=0?r:null}
 // 별은 성경 지식이나 이스라엘 백성의 성취를 평가하지 않는다. 저장한 최고 점수만 사용한다.
 const goals=[null,[1000,3200],[780,2250],[72,180],[860,2810],[1040,3630],[490,1760],[390,1040],[710,2390],[400,1200],[270,910]];
 const activities=['','낙타 경주','무리 모으기','마을에서 벽돌 만들기','협곡 탈출','가족 구출','수로 퍼즐','순발력','길 찾기','기억 퍼즐','무늬 짜기'];
 const crew=['choeon','hyu','onwoo'];
 function rank(n,x){return !x?0:x>=goals[n][1]?3:x>=goals[n][0]?2:1}
 function stars(n,x){
  const count=rank(n,x);
  const row=el('span',{class:'ex-stars',role:'img','aria-label':'별 '+count+'개'});
  for(let j=0;j<3;j++)row.append(el('i',{class:j<count?'ex-glint':''}));
  return row;
 }
 function stats(n){const r=saved(n),best=record(n);return r?'이어서 '+clock(DURATION-r.elapsed):best?'완주 · '+best.best+unit(n):activities[n]+' · 10분'}
 function done(){return scenes.slice(1).filter((_,i)=>record(i+1)).length}
 function btn(cls,label,click){return el('button',{type:'button',class:cls,text:label,on:{click}})}
 function tile(n){
  return el('div',{class:n===1?'ex-art ex-camel-art':n===3?'ex-art yard-photo':'ex-art','aria-hidden':'true',style:'--ex-x:'+((n-1)%2*100)+'%;--ex-y:'+Math.floor((n-1)/2)*25+'%'});
 }
 let soundContext;
 function fx(type){
  if(!window.OnyouCampaign?.sound())return;
  try{
   const a=soundContext||(soundContext=new (window.AudioContext||window.webkitAudioContext)());
   if(a.state==='suspended')a.resume().catch(()=>{});
   const t=a.currentTime,f=a.createOscillator(),v=a.createGain();
   const low=type==='bad',length=type==='win'?.42:.17;
   f.type=low?'triangle':'sine';f.frequency.setValueAtTime(low?184:480,t);
   f.frequency.exponentialRampToValueAtTime(low?88:type==='win'?1290:820,t+length*.7);
   v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.049,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+length);
   f.connect(v).connect(a.destination);f.start(t);f.stop(t+length+.01);
  }catch(e){}
 }
 function entry(){
  const b=btn('btn wide hub-first ex-open','',()=>open(b));b.id='ex-open';
  b.append(el('span',{text:'10가지 모험 시작'}),el('span',{class:'ex-count',text:'한 판 10분'}));
  return b;
 }
 function open(opener,first){
  const d=el('dialog',{class:'ex-ten','aria-label':'출애굽기 열 가지 모험'});
  let active=null,scroll=0,preview,spinner=0;
  window.BOSummer?.warm(1);
  function retire(){
   if(spinner)cancelAnimationFrame(spinner);
   spinner=0;preview?.destroy();preview=null;
  }
  document.body.append(d);d.showModal();
  d.addEventListener('cancel',e=>{e.preventDefault();if(active){if(active.paused)active.resume();else active.pause()}else if(d.querySelector('.ex-hall'))d.close();else menu()});
  d.addEventListener('close',()=>{retire();active?.stop();d.remove();opener?.focus({preventScroll:true})},{once:true});
  function swap(...nodes){retire();d.replaceChildren(...nodes);d.scrollTop=0}
  function menu(){
   const list=el('div',{class:'ex-grid'}),cleared=done();
   const hero=el('div',{class:'ex-summer-poster'},el('div',{class:'ex-series'},el('span',{text:'성경 탐험대'}),el('h2',{text:'바이블 온유'})));
   const breeze=el('div',{class:'ex-breeze','aria-hidden':'true'});
   for(let i=0;i<12;i++)breeze.append(el('i',{style:'--x:'+(4+((i*23)%90))+'%;--lag:-'+(i*1.15)+'s;--span:'+(7+i%6)+'s;--petal:'+(4+i%5*1.5)+'px'}));
   hero.append(breeze);
   const head=el('div',{class:'ex-heading'},el('div',{},el('small',{text:'출애굽기  ·  한 판에 10분'}),el('h2',{text:'열 가지 모험'})),el('strong',{text:'완주 '+cleared+' / 10'}),btn('ex-nav','닫기',()=>d.close()));
   for(let n=1;n<=10;n++){
    const b=btn('ex-card','',()=>{scroll=d.scrollTop;info(n)});
    b.dataset.scene=n;
    b.append(tile(n),el('i',{text:String(n)}),el('div',{class:'ex-caption'},el('b',{text:scenes[n][0]}),el('small',{text:stats(n)})));
    if(record(n)){b.classList.add('ex-clear');b.firstChild.append(stars(n,record(n).best))}
    list.append(b);
   }
   swap(el('div',{class:'ex-hall'},hero,el('div',{class:'ex-shelf'},head,list,cleared===10?btn('ex-gold ex-postcard','열 장면을 모두 완주했어!  기념사진 보기',postcard):null,el('div',{class:'ex-note',text:volatile?'이 브라우저에서는 창을 닫으면 도전 기록이 사라져요.':'성경에서 떠올린 창작 놀이 · 어느 장면부터 시작해도 좋아요.'}))));
   d.scrollTop=scroll;
  }
  function postcard(){
   const total=scenes.slice(1).reduce((a,_,i)=>a+rank(i+1,record(i+1)?.best),0);
   const trio=el('div',{class:'ex-photo-crew'});
   for(const kid of crew)trio.append(BO.app2d.pic(kid+'-full','ex-photo-kid',''));
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-finale'},
     el('small',{text:'출애굽기  ·  탐험대의 기념사진'}),el('h2',{text:'열 장면을 함께 걸었어!'}),
     el('p',{text:'모은 별 '+total+'개   ·   완주 10 / 10'}),trio,btn('ex-nav','모험 목록으로',menu))));
  }
  function info(n){
   const [name,verse,bible,goal,note]=scenes[n],r=saved(n);
   window.BOSummer?.warm(n);
   const run=[1,2,3,4,5,7,8,9,10].includes(n),names=['최온','휴','온우'];
   let chosen=r?.data?.kid??(n===4?1:n===5?2:0);
   const cardArt=tile(n);
   function showcase(){
    if(n===7&&cardArt.isConnected&&window.BOMannaPreview&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     retire();spinner=requestAnimationFrame(()=>{spinner=0;if(!cardArt.isConnected)return;
      try{preview=window.BOMannaPreview(cardArt,chosen)}catch(e){cardArt.replaceChildren();console.warn('Dawn preview unavailable',e.message)}
     });return
    }
    if(n===3&&cardArt.isConnected&&window.BOYardPier&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     retire();spinner=requestAnimationFrame(()=>{spinner=0;if(!cardArt.isConnected)return;
      try{preview=window.BOYardPier(cardArt,chosen)}catch(e){cardArt.replaceChildren();console.warn('River preview unavailable',e.message)}
     });return
    }
    if((n!==1&&n!==2)||!window.BOExpParade||!cardArt.isConnected||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    retire();
    spinner=requestAnimationFrame(()=>{
     spinner=0;
     if(!cardArt.isConnected)return;
     try{preview=n===2?window.BOExpHorebPreview(cardArt,chosen):window.BOExpParade(cardArt,chosen,skyMode)}
     catch(e){cardArt.replaceChildren();console.warn('3D preview unavailable',e.message)}
    });
   }
   const choices=el('div',{class:'ex-actors',role:'group','aria-label':'함께 갈 탐험대원'});
   if(run&&!r){
    const pick=j=>{if(j!==chosen){chosen=j;showcase()}[...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chosen)))};
    for(let i=0;i<3;i++){
     const b=btn('ex-actor',names[i],()=>pick(i));
     b.prepend(BO.app2d.pic(['choeon','hyu','onwoo'][i]+'-avatar','ex-face',''));
     choices.append(b);
    }
    pick(chosen);
   }
   let skyMode=r?.data?.atmosphere||'auto';
   const skies=el('div',{class:'ex-sky-switch',role:'group','aria-label':'나일강 하늘'});
   if(n===1){
    const options=[['auto','하늘 자동'],['dusk','해 질 녘'],['night','별이 뜬 밤']];
    const select=id=>{skyMode=id;skies.dataset.sky=id;preview?.light(id);[...skies.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(id===options[i][0])))};
    for(const [id,txt] of options)skies.append(btn('ex-sky',txt,()=>select(id)));
    select(skyMode);
   }
   const go=btn('ex-gold ex-launch',r?'이어서 하기 · '+clock(600-r.elapsed):'10분 도전 시작',()=>play(n,r,chosen,skyMode));
   let valley=null;
   if(n===7){
    go.textContent=(r?.data?.scouting?'들판 탐험':'광야 달리기')+(r?' · '+clock(600-r.elapsed):'');
    valley=btn('ex-sail ex-meadow',r?.data?.scouting?'광야 달리기':'들판 탐험',()=>play(n,r,chosen,skyMode,false,!r?.data?.scouting));
   }
   const sail=n===3&&!r?.data?.onRiver?btn('ex-sail',r?.data?.sailing?'항해 이어가기':'나일강 배 타기',()=>play(n,r,chosen,skyMode,true)):null;
   if(n===3&&r?.data?.onRiver)go.textContent='항해 이어서 하기 · '+clock(600-r.elapsed);
   let ask=false;
   const reset=btn('ex-nav','새로 하기',()=>{if(ask)return play(n,null,chosen,skyMode);ask=true;reset.textContent='기존 판을 지우고 시작할까요?'});
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-pre'},cardArt,
    el('div',{class:'ex-txt'},el('small',{text:'모험 '+n+' / 10  ·  '+(record(n)?'최고 '+record(n).best+unit(n):'별 셋 목표 '+goals[n][1]+unit(n))}),el('h2',{text:name}),el('strong',{text:goal}),run&&!r?choices:null,n===1?skies:null,
    el('p',{},el('b',{text:verse+'  '}),bible),el('p',{class:'ex-imagine',text:'창작 놀이 · '+note}),
    el('div',{class:'ex-actions'},go,valley,sail,btn('ex-nav','목록',menu),r?reset:null)))));
   showcase();
  }
  function highlights(n,d){
   switch(n){
    case 3:return '벽돌 틀 '+(d.batches||0)+'판 완성 · 최고 '+(d.best||0)+'판 연속'+(d.nav?.done?' · 나일강 '+d.nav.done+'회 도착 · 항해 최고 '+d.nav.best+'/9':'');
    case 6:return '샘까지 이어진 물길 '+(d.round||0)+'개';
    case 7:return '거둔 만나 '+((d.collected||0)+(d.grove?.total||0))+'몫 · '+(d.grove?'나눈 만나 '+d.grove.delivered+'몫':'황금 만나 '+(d.bullseye||0)+'번');
    case 8:return '배달한 물 '+(d.total||0)+'동이 · 야영지 '+(d.round||0)+'곳 완료';
    case 9:return '기억 여행 '+(d.wins||0)+'판 성공';
    case 10:return '완성한 직물 '+(d.count||0)+'장';
    default:return '';
   }
  }
  function summary(n,score,prior,who,data){
   const best=record(n);
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-pre ex-summary'},tile(n),
    el('div',{class:'ex-txt'},stars(n,score),el('small',{text:scenes[n][0]+'  ·  10분 완주'}),el('h2',{text:score.toLocaleString('ko')+unit(n)}),
    el('strong',{text:prior&&score>prior.best?'최고 기록을 깼어요!':'최고 '+(best?.best||0)+unit(n)+'  ·  완주 '+done()+'/10'}),
    n===1?el('p',{text:'바구니 '+data.rescues+'회 · 점프 '+data.leaps+'회 · 모래 돌파 '+data.dunes+'회 · 최고 '+data.longest+'연속 · 폭풍 탈출 '+(data.escapes||0)+'회 · 아슬아슬 '+(data.narrow||0)+'회 · 날갯짓 '+(data.flight?.flights||0)+'회'}):null,
    score<goals[n][1]?el('p',{text:'다음 별까지 '+((!score?1:score<goals[n][0]?goals[n][0]:goals[n][1])-score)+unit(n)+' 남았어!'}):null,
    highlights(n,data)?el('p',{text:highlights(n,data)}):null,
    n===4&&data.chains!=null?el('p',{text:'따돌리기 '+(data.runaway?.breaks||0)+'회 · 아슬아슬 탈출 '+(data.runaway?.rescue||0)+'회 · 정확한 점프 '+data.perfect+'회'}):null,
    n===5&&data.gates!=null?el('p',{text:'가족 '+data.delivered+'팀 도착 · 빛의 문 보너스 '+data.perfect+'회 · 고래의 응원 '+(data.tide?.waves||0)+'회'}):null,
    n===2?el('p',{text:'돌아온 양 '+(data.total||0)+'마리 · 완성한 목장 '+(data.wave||0)+'곳 · 콩이와 귀환 '+(data.dog?.bonuses||0)+'마리'}):null,
    done()===10?btn('ex-gold','탐험대 기념사진 보기',postcard):null,
    el('p',{text:scenes[n][2]}),el('p',{class:'ex-imagine',text:scenes[n][1]+(volatile?' · 이 창에서만 기록돼요.':'')}),
    el('div',{class:'ex-actions'},btn('ex-gold','다시 도전',()=>play(n,null,who,data.atmosphere)),n<10?btn('ex-nav','다음 모험',()=>info(n+1)):null,btn('ex-nav','목록',menu))))));
  }
  function play(n,prior,who,skyMode,toRiver=false,scouting=prior?.data?.scouting){
   const r=prior||{scene:n,elapsed:0,score:0,data:{kid:who??((n-1)%3)}};
   if(n===1&&skyMode)r.data.atmosphere=skyMode;
   const host=el('div',{class:'ex-host',tabindex:'-1'});
   const hint=el('div',{class:'ex-hint',text:scenes[n][3]});
   const score=el('b',{class:'ex-score',text:r.score+unit(n)});
   const timer=el('time',{text:clock(600-r.elapsed)});
   const bar=el('div',{class:'ex-fill'});
   const sound=btn('ex-nav ex-sound','',()=>{const a=window.OnyouCampaign;if(a){a.enter(null,{sound:!a.sound()});voice();fx('good')}});
   function voice(){
    const on=window.OnyouCampaign?.sound();
    sound.setAttribute('aria-label',on?'소리 끄기':'소리 켜기');
    sound.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'m16 9 6 6m0-6-6 6')+'"/></svg>';
   }voice();
   const halt=btn('ex-nav ex-pause','Ⅱ',pause);halt.setAttribute('aria-label','일시정지');
   const strip=el('div',{class:'ex-strip'},el('div',{class:'ex-name',text:n+'  '+scenes[n][0]}),timer,score,sound,halt,bar);
   const screen=el('div',{class:'ex-round'},strip,host,hint);
   if([1,2,3,4,5,6,7,8,9,10].includes(n)){
    const view=btn('ex-nav ex-lens','',()=>wide(!screen.classList.contains('ex-wide')));
    const label=strip.querySelector('.ex-name');
    const icon='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="';
    function wide(on){
     const text=on?'기본 화면 보기':'풍경 크게 보기';
     screen.classList.toggle('ex-wide',on);view.setAttribute('aria-pressed',String(on));
     view.setAttribute('aria-label',text);view.title=text;
     view.innerHTML=icon+(on?'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6')+'"/></svg>';
     if(on)host.focus({preventScroll:true});
     if(screen.isConnected)requestAnimationFrame(()=>{if(screen.isConnected)window.dispatchEvent(new Event('resize'))});
    }
    label.title=scenes[n][0];strip.insertBefore(view,sound);wide(false);
   }
   swap(screen);
   let raf=0,last=0,checkpoint=r.elapsed,game,stopped=false,overlay,tickSec=-1;
   const session=active={paused:false,stop,pause,resume};
   const api={
    time:()=>r.elapsed,stage:()=>Math.min(10,1+Math.floor(r.elapsed/60)),score:()=>r.score,
    add:k=>{if(stopped||session.paused||!Number.isSafeInteger(k)||k<=0)return;r.score+=k;score.textContent=r.score+unit(n);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)score.animate?.([{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:210})},
    toRiver,fx,hint:text=>{if(hint.textContent!==text)hint.textContent=text}
   };
   function stash(){if(!stopped&&r.elapsed<600){set('run'+n,r);checkpoint=r.elapsed}}
   function update(){
    const left=Math.ceil(600-r.elapsed);
    if(left===tickSec)return;
    tickSec=left;timer.textContent=clock(600-r.elapsed);timer.classList.toggle('ex-late',left<=30);
    bar.style.width=(r.elapsed/6)+'%';
   }
   function frame(now){
    if(stopped||session.paused)return;
    const delta=last>0?Math.max(0,(now-last)/1000):0;last=now;
    if(document.hidden||delta>3){pause();return}
    r.elapsed=Math.min(600,r.elapsed+delta);update();
    game.tick(Math.min(delta,.1));
    if(stopped||session.paused)return;
    if(r.elapsed>=600){
     const best=record(n);
     set('best'+n,{best:Math.max(best?.best||0,r.score),plays:(best?.plays||0)+1});
     set('run'+n,null);stop();fx('win');summary(n,r.score,best,r.data.kid,r.data);return;
    }
    if(r.elapsed-checkpoint>=5)stash();
    raf=requestAnimationFrame(frame);
   }
   function pause(){
    if(stopped||session.paused)return;
    session.paused=true;cancelAnimationFrame(raf);host.inert=strip.inert=true;stash();
    const more=btn('ex-gold ex-resume','계속하기',resume);
    overlay=el('div',{class:'ex-stop'},el('div',{},el('small',{text:scenes[n][0]}),el('h2',{text:'잠깐 쉬는 중'}),el('p',{text:'남은 시간 '+clock(600-r.elapsed)+'  ·  '+r.score+unit(n)}),
      more,btn('ex-nav ex-leave',volatile?'목록으로 · 닫으면 사라져요':'저장하고 목록으로',()=>{stop();menu()})));
    screen.append(overlay);more.focus({preventScroll:true});
   }
   function resume(){
    if(!session.paused||stopped)return;
    overlay.remove();session.paused=false;host.inert=strip.inert=false;last=0;
    host.focus({preventScroll:true});raf=requestAnimationFrame(frame);
   }
   function visibility(){if(document.hidden)pause()}
   function stop(){
    if(stopped)return;
    stash();stopped=true;cancelAnimationFrame(raf);active=null;
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);
    game?.destroy?.();
   }
   update();
   try{
    if(n===7)r.data.scouting=!!scouting;
    game=(n===7&&scouting?window.BOMeadow:window.EX10[n])(host,api,r.data);
    if(!game||!game.tick)throw Error('준비 중');
   }catch(e){
    stop();swap(el('div',{class:'ex-center'},el('div',{class:'ex-error'},el('h2',{text:'화면을 준비하지 못했어요.'}),el('p',{text:e.message==='WebGL'?'이 브라우저에서는 3D를 켜야 해요.':'다시 시도하거나 다른 모험을 골라 봐요.'}),btn('ex-nav','목록',menu))));console.error(e);return;
   }
   document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pause);
   host.focus({preventScroll:true});stash();raf=requestAnimationFrame(frame);
  }
  if(first>=1&&first<=10)info(first);else menu();
 }
 BO.exodusTen={entry,open};
 // Open the game shelf directly from the phone link, without creating a saved run.
 const target=new URLSearchParams(location.search).get('adventure');
 const focus=new URLSearchParams(location.search).get('play');
 if((/^(?:[1-9]|10)$/.test(target)||/^(?:[1-9]|10)$/.test(focus))&&!location.hash){
  window.addEventListener('load',()=>{const b=document.getElementById('ex-open');if(b&&!document.querySelector('dialog[open]'))open(b,/^(?:[1-9]|10)$/.test(focus)?Number(focus):target==='10'?0:Number(target))},{once:true});
 }
})();

