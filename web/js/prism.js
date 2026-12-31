/* 빛의 공방 · 본문과 분리된 탐험대의 창작 놀이. 무작위 실패나 시간 제한이 없다. */
(function () {
 'use strict';
 const app=BO.app2d,el=app.el;
 const crew=['choeon','hyu','onwoo'];
 const names=['최온','휴','온우'];
 const trails=['황금 나침반','나란히 켜진 등불','달과 해의 약속'];
 const prizes=['금빛 반딧불','하늘을 나는 등불','별을 수놓은 전망대'];
 const lessons=['거울을 톡 눌러 빛을 보석까지 보내 줘!','삼각 거울은 빛을 둘로 나눠. 두 보석을 다 켜 줘!','해는 금빛 보석에, 달은 파란 보석에 빛을 보내 줘.'];
 const levels=[{"sun":[[10,0]],"glass":[11],"prism":-1,"goal":[[1,0]],"start":1,"par":1},{"sun":[[10,0]],"glass":[6,11],"prism":-1,"goal":[[9,0]],"start":3,"par":2},{"sun":[[10,0]],"glass":[11,4,9,6],"prism":-1,"goal":[[1,0]],"start":5,"par":3},{"sun":[[0,0]],"glass":[24,9,4,20,5],"prism":-1,"goal":[[23,0]],"start":18,"par":4},{"sun":[[15,0]],"glass":[19,18,8],"prism":18,"goal":[[7,0],[4,0]],"start":1,"par":2},{"sun":[[23,3]],"glass":[11,3,6,8],"prism":8,"goal":[[12,0],[2,0]],"start":12,"par":3},{"sun":[[1,1]],"glass":[18,12,6,17,11],"prism":6,"goal":[[5,0],[23,0]],"start":5,"par":4},{"sun":[[1,1]],"glass":[22,17,16,15,21,5],"prism":17,"goal":[[10,0],[18,0]],"start":33,"par":5},{"sun":[[21,3],[4,1]],"glass":[6,19,15,16],"prism":-1,"goal":[[20,0],[18,1]],"start":7,"par":3},{"sun":[[3,1],[20,3]],"glass":[14,10,15,19,8],"prism":-1,"goal":[[9,0],[13,1]],"start":12,"par":4},{"sun":[[2,1],[10,0]],"glass":[14,12,8,7,22,13],"prism":-1,"goal":[[19,0],[23,1]],"start":4,"par":5},{"sun":[[5,0],[3,1]],"glass":[6,23,19,7,21,18,8],"prism":-1,"goal":[[24,0],[2,1]],"start":66,"par":6}];
 const step=[1,5,-1,-5];
 function route(b,mask){
  const paths=[],hits=[0,0],seen=new Set(),touch=new Set(),crosses=new Set();
  const queue=b.sun.map(([id,d],c)=>[id,d,c]);
  while(queue.length){
   let [id,d,c]=queue.shift(),line=[id];paths.push({c,line});
   for(let k=0;k<100;k++){
    const test=id+32*d+128*c;
    if(seen.has(test))break;
    seen.add(test);
    const n=id+step[d];
    if(n<0||n>=25||(d%2===0&&Math.floor(n/5)!==Math.floor(id/5))){
     line.push([id%5+.5*step[d]*(1-d%2),Math.floor(id/5)+(d%2?step[d]/10:0)]);break
    }
    line.push(n);
    if(b.sun.some(s=>s[0]===n))break;
    id=n;
    const mi=b.glass.indexOf(n);
    if(mi!==-1){
     touch.add(mi);
     const v=(mask>>mi)&1;
     if(n===b.prism)queue.push([n,d,c]);
     d=d^(v?1:3);
    }else{
     if(hits[1-c]&(1<<n))crosses.add(n);
     hits[c]|=1<<n;
    }
   }
  }
  const lit=(b.goal||[]).map(([n,c])=>!!(hits[c]&(1<<n)));
  return {paths,hits,touch,crosses,lit,won:lit.length>0&&lit.every(Boolean)};
 }
 function count(v){let n=0;for(;v;v&=v-1)n++;return n}
 function solutions(b){
  const list=[];
  for(let m=0;m<(1<<b.glass.length);m++)if(route(b,m).won)list.push(m);
  return list;
 }
 function best(s,m){
  return s.reduce((a,v)=>count(m^v)<count(m^a)?v:a,s[0]);
 }
 // The daily field is a symmetry of one of the solved boards. Rotate direction vectors with the board.
 function dayCode(){const n=new Date();return Math.floor(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/86400000)}
 function daily(key){
  const index=2+(key*7)%10,b=levels[index],r=Math.floor(key/10)%4;
  const pos=n=>{if(n<0)return n;for(let k=0;k<r;k++)n=(n%5)*5+4-Math.floor(n/5);return n};
  const v={sun:b.sun.map(([n,d])=>[pos(n),(d+r)%4]),glass:b.glass.map(pos),prism:pos(b.prism),
    goal:b.goal.map(([n,c])=>[pos(n),c]),start:b.start^(r%2?((1<<b.glass.length)-1):0),par:b.par};
  return {board:v,index};
 }
 const prefix='bo:prism:v1:';
 const memory=Object.create(null);
 let blocked=false;
 function read(id){
  const key=prefix+id;
  try{return memory[key]??localStorage.getItem(key)??''}catch(_){blocked=true;return memory[key]||''}
 }
 function save(id,val){
  const key=prefix+id;memory[key]=String(val);
  try{localStorage.setItem(key,String(val))}catch(_){blocked=true}
 }
 function score(i){
  const n=Number(read('best-'+i));
  return Number.isInteger(n)&&n>0&&n<4?n:0;
 }
 const unlocked=k=>levels.slice(k*4,k*4+4).every((_,i)=>score(k*4+i)>0);
 const total=()=>levels.reduce((s,_,n)=>s+score(n),0);
 const countDone=()=>levels.filter((_,i)=>score(i)).length;
 const sound=()=>!!window.OnyouCampaign?.sound();
 let audio;
 // Short, isolated glass taps. No background track or outside calls.
 function tick(hz,long){
  if(!sound())return;
  try{
   const ac=audio||(audio=new (window.AudioContext||window.webkitAudioContext)());
   if(ac.state==='suspended')ac.resume().catch(()=>{});
   const t=ac.currentTime;
   for(const [mul,amp] of [[1,.038],[2.71,.006]]){
    const o=ac.createOscillator(),g=ac.createGain();
    o.type='sine';o.frequency.value=hz*mul;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.012);
    g.gain.exponentialRampToValueAtTime(.0001,t+(long ? .64 : .21));o.connect(g).connect(ac.destination);
    o.start(t);o.stop(t+(long ? .69 : .24));
   }
  }catch(_){}
 }
 const jewel='<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><path fill="#46240e" stroke="#fcc45f" stroke-width="2" d="M32 3 57 18 49 47 32 61 15 47 7 18Z"/><path fill="#1ae6d2" d="M32 7 52 20 46 43 32 55 18 43 12 20Z"/><path fill="#087d8f" d="M12 20 25 24 32 55 18 43Z"/><path fill="#2152ad" d="M52 20 39 24 32 55 46 43Z"/><path fill="#adfff2" d="m12 20 20-13-7 17Z"/><path fill="#ffffdc" d="m32 7 7 17-14 0Z"/><path fill="#18abc4" d="m32 55 7-31-14 0Z"/><path d="m40 9 3 9 9 2-9 2-3 9-2-9-9-2 9-2Z" fill="white"/></svg>';
 function btn(cls,label,listener){
  return el('button',{type:'button',class:cls,text:label,on:{click:listener}});
 }
 function dress(title){
  if(!title)return;
  const theme=read('theme');
  for(let k=0;k<3;k++)title.classList.toggle('earned-'+k,theme===String(k)&&unlocked(k));
  title.querySelector('.prism-festival')?.remove();
  if((theme==='0'||theme==='1'||theme==='2')&&unlocked(Number(theme))){
   const particles=el('div',{class:'prism-festival','aria-hidden':'true'});
   for(let i=0;i<14;i++)particles.append(el('i',{style:'--px:'+(3+i*17%94)+'%;--py:'+(3+i*13%73)+'%;--lag:-'+(i*2.5)+'s;--speed:'+(9+i%6)+'s'}));
   title.prepend(particles);
  }
 }
 function entry(onMap=false){
  const button=btn(onMap?'prism-door prism-hub':'prism-door','',()=>show(button));
  const words=el('span',{},el('b',{text:'빛의 공방'}),el('small',{}));
  button.append(el('span',{class:'prism-icon',html:jewel}),words);
  function refresh(){
   const n=countDone();
   words.lastChild.textContent=n?'보석 '+n+' / 12':'거울을 돌려 봐';
   button.setAttribute('aria-label','빛의 공방 · '+words.lastChild.textContent);
   dress(button.closest('.entry-title'));
  }
  button.addEventListener('refreshPrism',refresh);
  refresh();requestAnimationFrame(refresh);return button;
 }
 function show(opener){
  const modal=el('dialog',{class:'optic','aria-label':'빛의 공방'});
  const content=el('div',{class:'optic-stage'});
  const badge=el('span',{class:'optic-total'});
  const back=btn('op-pill','공방 지도',menu);
  const close=btn('op-pill','나가기',()=>modal.close());
  const bar=el('div',{class:'optic-top'},el('div',{class:'op-sign'},el('span',{html:jewel}),'빛의 공방'),badge,back,close);
  const date=dayCode();
  modal.append(bar,content);document.body.appendChild(modal);modal.showModal();
  modal.addEventListener('close',()=>{modal.remove();opener.dispatchEvent(new Event('refreshPrism'));opener.focus({preventScroll:true})},{once:true});
  function update(){badge.textContent='★ '+total()+' / 36'}
  function swap(...children){content.replaceChildren(...children);modal.scrollTop=0;content.scrollTop=0;update()}
  function menu(){
   back.hidden=true;
   const paths=el('div',{class:'op-paths'});
   for(let k=0;k<3;k++){
    const chapter=el('section',{class:'op-path op-path-'+k});
    const pictures=el('div',{class:'op-illustration'},app.pic(crew[k]+'-full','',''));
    const group=el('div',{class:'op-steps'});
    for(let n=0;n<4;n++){
     const id=k*4+n;
     const b=btn('op-step','',()=>play(id));
     const stars=score(id);
     const lock=id!==0&&!score(0)||n>0&&!score(id-1);
     b.disabled=lock;
     const row=el('span',{text:stars?'★'.repeat(stars):lock?'잠김':'도전'});
     b.setAttribute('aria-label',names[k]+' '+(n+1)+'단계 '+row.textContent);
     b.append(el('b',{text:n+1}),row);if(stars)b.classList.add('op-got');
     group.append(b);
    }
    const wear=btn('op-costume','',()=>{save('theme',read('theme')===String(k)?'':k);menu()});
    wear.disabled=!unlocked(k);
    wear.textContent=wear.disabled?'선물 · '+prizes[k]:read('theme')===String(k)?'첫 화면 장식 끄기':prizes[k]+' 켜기';
    chapter.append(pictures,el('div',{class:'op-card-info'},el('small',{text:names[k]+'의 길'}),el('h3',{text:trails[k]}),group,wear));
    paths.append(chapter);
   }
   const dailyButton=btn('op-daily',read('day')==date?'오늘의 공방 성공 · 다시 하기':'오늘의 공방 · 매일 새로운 도전',()=>play(-1));
   dailyButton.disabled=!score(0);
   const word=!score(0)?'최온의 첫 거울을 돌려 보자!':countDone()===12?'세 친구의 선물을 다 모았어요!':'어느 친구와 빛을 모아 볼까?';
   swap(el('div',{class:'op-menu'},el('h2',{text:word}),paths,dailyButton,el('p',{class:'op-credit',text:blocked?'이 창 안에서만 기록이 남아요.':'탐험대가 만든 놀이 · 한 길을 완성하면 첫 화면이 바뀌어요.'})));
  }
  function play(id){
   const day=id===-1;
   const entry=day?daily(date):{board:levels[id],index:id};
   const b=entry.board,k=Math.floor(entry.index/4),all=solutions(b);
   const seq=entry.index%4;
   let m=b.start,history=[],usedHelp=false,complete=false;
   back.hidden=false;update();
   const status=el('p',{class:'op-line',role:'status',text:lessons[k]});
   const face=app.pic(crew[k]+'-avatar','op-face','');
   const info=el('div',{class:'op-instructions'},face,el('div',{},el('h2',{text:day?'오늘의 공방':names[k]+'의 길  ·  '+(seq+1)+' / 4'}),status));
   const board=el('div',{class:'op-board',role:'group','aria-label':'거울을 돌려 빛을 연결하는 놀이판'});
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 500 500');svg.setAttribute('aria-hidden','true');
   board.append(svg);
   const centers=new Map(),mirrors=[];
   const toXY=n=>[n%5*20+10,Math.floor(n/5)*20+10];
   function add(node,n){
    const [x,y]=toXY(n);
    node.style.left=x+'%';node.style.top=y+'%';board.append(node);centers.set(n,node);
   }
   for(let i=0;i<25;i++)add(el('i',{class:'op-dot','aria-hidden':'true'}),i);
   for(let c=0;c<b.sun.length;c++){
    const [n,d]=b.sun[c];const source=el('div',{class:'op-sun hue'+c,role:'img','aria-label':c?'달빛':'햇빛'});
    source.append(el('span',{text:c?'☾':'☀'}),el('i',{style:'--angle:'+d*90+'deg'}));add(source,n);
   }
   const jewels=b.goal.map(([n,c])=>{
    const goal=el('div',{class:'op-goal hue'+c,role:'img','aria-label':c?'달빛 보석':'햇빛 보석',html:jewel});
    goal.append(el('b',{'aria-hidden':'true',text:c?'☾':'☀'}));add(goal,n);return goal;
   });
   b.glass.forEach((n,i)=>{
    const glass=btn('op-glass'+(n===b.prism?' op-split':''),'',()=>rotate(i));
    glass.append(el('span',{'aria-hidden':'true'}),el('i',{'aria-hidden':'true'}));add(glass,n);
    mirrors.push(glass);
   });
   const counter=el('span',{class:'op-counter'});
   const help=btn('op-pill op-suggest','힌트',()=>{
    const diff=m^best(all,m);
    const index=mirrors.findIndex((_,j)=>diff&(1<<j));
    if(index===-1)return;
    usedHelp=true;mirrors.forEach((g,j)=>g.classList.toggle('op-halo',j===index));
    status.textContent='초록 고리 속 거울을 한 번 돌려 봐.';mirrors[index].focus({preventScroll:true});
   });
   const undo=btn('op-pill','한 수 뒤로',()=>{if(history.length&&!complete){m=history.pop();paint();status.textContent=lessons[k]}});
   const reset=btn('op-pill','처음부터',()=>{if(!complete)play(id)});
   const controls=el('div',{class:'op-controls'},undo,reset,help);
   const result=el('div',{class:'op-statusbar'},counter,controls);
   const shell=el('div',{class:'op-shell'},board);
   const stage=el('div',{class:'op-game'},info,shell,result);
   swap(stage);
   function paint(){
    const r=route(b,m);
    undo.disabled=!history.length;
    counter.textContent='돌린 횟수 '+history.length+'  ·  별 셋 목표 '+b.par+'번';
    svg.replaceChildren();
    const node=(name,attrs)=>{const el=document.createElementNS(svg.namespaceURI,name);Object.keys(attrs).forEach(key=>el.setAttribute(key,attrs[key]));svg.append(el);return el};
    for(const p of r.paths){
     const coords=p.line.map(n=>typeof n==='number'?toXY(n).map(a=>a*5):n.map(a=>a*100+50));
     const points=coords.map(a=>a.join(',')).join(' ');
     const core=p.c?'#edffff':'#ffffcf',light=p.c?'#58d6ff':'#ffab31';
     for(const [w,alpha,col] of [[26,.13,light],[13,.45,light],[6,1,light],[3.2,1,core]])node('polyline',{points,fill:'none',stroke:col,'stroke-width':w,'stroke-linecap':'round',opacity:alpha});
     node('polyline',{points,fill:'none',stroke:core,'stroke-width':5,'stroke-linecap':'round','stroke-dasharray':'4 50',class:'op-ray'});
    }
    mirrors.forEach((g,j)=>{
     g.classList.toggle('op-turn',!!(m&(1<<j)));
     g.classList.toggle('op-hot',r.touch.has(j));
     g.classList.remove('op-halo');
     g.setAttribute('aria-label',(b.glass[j]===b.prism?'삼각 거울':'거울')+' '+(j+1)+' 돌리기 · '+(m&(1<<j)?'왼쪽 위에서 오른쪽 아래':'왼쪽 아래에서 오른쪽 위'));
    });
    jewels.forEach((g,j)=>{g.classList.toggle('op-lit',r.lit[j]);g.setAttribute('aria-label',(b.goal[j][1]?'달빛':'햇빛')+' 보석 '+(r.lit[j]?'켜짐':'꺼짐'))});
    return r;
   }
   function rotate(i){
    if(complete)return;
    history.push(m);m^=1<<i;
    const r=paint();
    tick(r.won?1046:450+38*i,r.won);
    if(!r.won){
     const lit=r.lit.filter(Boolean).length;
     status.textContent=lit?'하나 켰어! 남은 보석도 켜 보자.':history.length>b.par+2?'어려울 땐 힌트를 눌러 봐.':lessons[k];
     return;
    }
    complete=true;
    const stars=history.length===b.par&&!usedHelp?3:history.length<=b.par+3?2:1;
    if(day){save('day',date)}
    else{
     const was=unlocked(k);save('best-'+id,Math.max(stars,score(id)));
     if(!was&&unlocked(k))save('theme',k);
    }
    update();board.classList.add('op-won');mirrors.forEach(g=>g.disabled=true);
    const next=btn('op-continue',day||seq===3||id===0?'공방 지도':'다음 거울',()=>day||seq===3||id===0?menu():play(id+1));
    status.textContent=day?'오늘의 빛을 모았어요!':id===0?'세 친구의 길이 열렸어!':seq===3?'첫 화면에 '+prizes[k]+' 선물이 생겼어!':'보석이 빛나! '+(stars===3?'한 번도 돌아가지 않았네.':'다음 거울도 함께 돌리자.');
    const replay=btn('op-pill','다시 하기',()=>play(id));
    controls.replaceChildren(replay,next);counter.textContent='★'.repeat(stars)+'☆'.repeat(3-stars)+'  ·  '+history.length+'번에 성공';
    for(let j=0;j<28;j++)shell.append(el('i',{class:'op-shine',style:'--a:'+j*137+'deg;--r:'+(28+j*31%50)+'%;--delay:'+(j%7)*.035+'s'}));
    next.focus({preventScroll:true});
   }
   paint();if(id===0){mirrors[0].classList.add('op-halo');status.textContent='초록 고리 안 거울을 눌러 보석을 켜 봐!'}
  }
  if(!score(0))play(0);else menu();
 }
 BO.prism={entry};
}());

