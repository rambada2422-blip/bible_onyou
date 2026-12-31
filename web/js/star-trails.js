/* 세 친구의 숨은그림 · 선택한 나이의 도장과 탐험 사진만 분리해 보관한다. */
(function () {
 'use strict';
 const app=BO.app2d, el=app.el;
 const places=[
  ['마을','피라미드',22.2,15.5,'세모난 지붕이 야자수 뒤에 보여.'],
  ['호렙','불꽃',50.1,20.3,'나무 위 금빛을 찾아봐.'],
  ['홍해','바닷길',83.5,25.1,'두 물결 사이에 모래가 보여.'],
  ['오아시스','작은 폭포',90,76.1,'야자수 아래 하얀 물줄기가 보여.'],
  ['산 아래','천막',54,83,'산 아래 뾰족한 지붕이 모여 있어.'],
  ['연구실','망원경',16.8,55,'둥근 지붕 위를 살펴봐.'],
  ['사막','낙타 세 마리',61.4,47.2,'지도의 한가운데를 걸어가고 있어.'],
  ['저녁 하늘','해',87,8.5,'바다 위 수평선이 반짝여.'],
  ['강가','야자수',7.2,13,'마을 왼쪽 위에 초록 잎이 펼쳐져 있어.']
 ];
 const rounds=[
  {id:'choeon',label:'관찰',order:[5,1,3],rule:'동그란 사진과 같은 곳을 콕!'},
  {id:'hyu',label:'기억',order:[0,2,4],rule:'사진을 기억하고 같은 곳을 찾아봐!'},
  {id:'onwoo',label:'추리',order:[7,6,8],rule:'말과 그림을 연결해 보자!'}
 ];
 const sayings=['바다 위에 뜬 둥근 금빛은?','모래 위를 걷는 세 친구는?','마을에 그늘을 만드는 큰 부채는?'];
 // A trail uses each segment once. Every suggested move leaves a solvable trail.
 const patterns=[
  {name:'돛단배',start:0,pts:[[16,53],[53,16],[53,53],[84,53],[69,83],[31,83]],edges:[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,0]]},
  {name:'우리 집',start:4,pts:[[22,41],[50,14],[78,41],[78,83],[22,83]],edges:[[4,0],[0,1],[1,2],[2,3],[3,4],[0,2],[0,3],[2,4]]},
  {name:'길잡이별',start:0,pts:[[50,14],[85,40],[72,84],[28,84],[15,40]],edges:[[0,2],[2,4],[4,1],[1,3],[3,0],[0,1],[1,2],[2,3],[3,4],[4,0]]}
 ];
 function options(edges,at,used){
  const next=[];
  edges.forEach(([a,b],k)=>{if((a===at||b===at)&&!(used&(1<<k)))next.push({to:a===at?b:a,edge:k})});
  return next;
 }
 function solution(shape,at,used){
  if(used===(1<<shape.edges.length)-1)return [];
  for(const m of options(shape.edges,at,used)){
   const tail=solution(shape,m.to,used|(1<<m.edge));
   if(tail)return [m.to,...tail];
  }
  return null;
 }
 const skyKey='bo:atlas:sky:v1';
 let sky='';
 try {const value=localStorage.getItem(skyKey); if(value==='night'||value==='day')sky=value;} catch(_){}
 function skyButton(){
  if(!sky)return null;
  const toggle=el('button',{class:'sky-switch',on:{click:()=>{
   setSky(sky==='day'?'night':'day');
   toggle.closest('.entry-title').dataset.sky=sky;
   caption();
  }}});
  function caption(){
   toggle.textContent=sky==='day'?'☾ 별밤':'☀ 아침';
   toggle.setAttribute('aria-label',sky==='day'?'별밤 풍경 보기':'아침 풍경 보기');
  }
  caption();return toggle;
 }
 function setSky(value){
  sky=value;
  try{localStorage.setItem(skyKey,value);return true}catch(_){return false}
 }
 function constellation(index,replace,album,advance){
  const shape=patterns[index], person=rounds[index].id;
  const prompt=el('div',{class:'hunt-prompt'},el('span',{class:'hunt-voice'},
    app.pic(person+'-avatar','avatar',''),el('span',{},
      el('b',{text:(index+1)+' / 3   '+BO.content.chars[person].name+'의 '+shape.name}),
      el('span',{text:'점선을 따라 모든 길을 한 번씩 이어요.'}))));
  const field=el('div',{class:'star-plane',role:'group','aria-label':shape.name+' 별자리'});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');field.append(svg);
  const threads=shape.edges.map(([a,b])=>{
   const line=document.createElementNS(svg.namespaceURI,'line');
   [a,b].forEach((v,i)=>{
    line.setAttribute('x'+(i+1),shape.pts[v][0]);
    line.setAttribute('y'+(i+1),shape.pts[v][1]);
   });
   svg.append(line);return line;
  });
  const stars=shape.pts.map(([x,y],n)=>{
   const s=el('button',{class:'star-node',text:'✦',on:{click:()=>step(n)}});
   s.style.left=x+'%';s.style.top=y+'%';field.append(s);return s;
  });
  const note=el('p',{class:'hunt-status',role:'status'});
  const back=el('button',{text:'도장첩',on:{click:album}});
  const undo=el('button',{class:'star-undo',text:'한 칸 뒤로',on:{click:()=>{
   if(path.length>1){path.pop();refresh('다른 길을 찾아볼까?')}
  }}});
  const help=el('button',{class:'hunt-hint',text:'힌트',on:{click:()=>{
   const trail=solution(shape,here(),mask());
   if(!trail)return;
   const n=trail[0];stars[n].classList.add('lead');
   note.textContent='초록 고리 안의 별을 눌러 봐.';
  }}});
  const bar=el('div',{class:'hunt-actions star-bar'},back,undo,help);
  const path=[{to:shape.start}];
  const here=()=>path[path.length-1].to;
  const mask=()=>path.slice(1).reduce((bits,m)=>bits|(1<<m.edge),0);
  function refresh(message){
   const used=mask(), pos=here();
   threads.forEach((line,k)=>line.classList.toggle('lit',!!(used&(1<<k))));
   stars.forEach((s,n)=>{
    s.classList.toggle('is-here',n===pos);s.classList.remove('lead');
    s.classList.toggle('visited',path.some(m=>m.to===n));
    s.setAttribute('aria-label',(n+1)+'번 별'+(n===pos?', 지금 여기':''));
   });
   undo.disabled=path.length===1;
   note.textContent=(path.length-1)+' / '+shape.edges.length+'  ·  '+message;
  }
  function step(n){
   if(path.length>shape.edges.length)return;
   const move=options(shape.edges,here(),mask()).find(m=>m.to===n);
   if(!move)return refresh('금빛 별에서 점선으로 가 봐.');
   if(!solution(shape,n,mask()|(1<<move.edge))){
    refresh('여기로 가면 길이 막혀. 다른 별을 골라 봐.');
    stars[n].classList.add('blocked');return;
   }
   stars.forEach(s=>s.classList.remove('blocked'));
   path.push(move);refresh('잘했어! 다음 별은 어디일까?');
   if(path.length===shape.edges.length+1){
    const final=index===patterns.length-1, saved=advance(index+1);
    field.classList.add('complete');
    note.textContent=shape.name+' 완성!'+(saved?'':' 이 창에서만 기억해요.');
    const next=el('button',{class:'hunt-next',text:final?'별밤 선물 열기':'다음 별자리',on:{click:()=>{
     if(final)prize(saved);else constellation(index+1,replace,album,advance);
    }}});
    bar.replaceChildren(back,next);next.focus({preventScroll:true});
   }
  }
  function prize(saved){
   const group=rounds.map(r=>app.pic(r.id+'-full','',''));
   const card=el('div',{class:'star-postcard'},
    el('span',{text:'우리 셋이 이은 별빛'}),el('div',{},group));
   const finish=el('button',{class:'hunt-next',text:'도장첩으로',on:{click:album}});
   replace(card,el('p',{class:'hunt-status',text:saved?'첫 화면에서 아침과 별밤을 바꿔 봐요!':'이번 탐험에서 별밤을 열었어요!'}),
    el('div',{class:'hunt-actions'},finish));
   finish.focus({preventScroll:true});
  }
  refresh('금빛 별과 이어진 별을 눌러 봐.');
  replace(prompt,field,note,bar);
  stars[shape.start].focus({preventScroll:true});
 }
 function button(tier,who) {
  const key='bo:atlas:hunt:v1:'+tier;
  const bonusKey='bo:atlas:trails:v1:'+tier;
  let stamps=0,cleared=0,ephemeral=false;
  function readBonus(){
   try{const n=Number(localStorage.getItem(bonusKey));if(Number.isInteger(n)&&n>=0&&n<=3)cleared=Math.max(n,cleared)}catch(_){ephemeral=true}
  }
  function advance(level){
   readBonus();cleared=Math.max(cleared,level);
   try {localStorage.setItem(bonusKey,String(cleared))}catch(_){ephemeral=true}
   if(level===3&&!setSky('night'))ephemeral=true;
   return !ephemeral;
  }
  function load(){try {const x=Number(localStorage.getItem(key));if(Number.isInteger(x)&&x>=0&&x<=7)stamps|=x;}catch(_){ephemeral=true}}
  load();
  const first=Math.max(0,rounds.findIndex(r=>r.id===who));
  const label=el('span',{class:'hunt-counter'});
  const opener=el('button',{class:'atlas-hunt',on:{click:open}},
    el('span',{class:'hunt-magnify','aria-hidden':'true'}),
    el('span',{},el('b',{text:'세 친구의 숨은그림'}),el('small',{text:'지도에서 단서를 찾아봐요'})),label);
  function count(){return (stamps&1)+((stamps>>1)&1)+((stamps>>2)&1)}
  function update(){label.textContent=count()===3?'별빛 놀이':'도장 '+count()+' / 3'}
  update();
  function open(){
   load();
   const panel=el('dialog',{class:'hunt-dialog','aria-labelledby':'hunt-title'});
   const exit=el('button',{class:'hunt-exit',on:{click:()=>panel.close()},text:'닫기'});
   const header=el('header',{},el('span',{},el('small',{text:'탐험대 이야기'}),el('h2',{id:'hunt-title',text:'세 친구의 숨은그림'})),exit);
   const body=el('div',{class:'hunt-body'});
   panel.append(header,body);
   panel.addEventListener('close',()=>{panel.remove();update();if(opener.isConnected)opener.focus({preventScroll:true})},{once:true});
   document.body.appendChild(panel);panel.showModal();
   function replace(...kids){body.replaceChildren(...kids.filter(Boolean));panel.scrollTop=0;}
   function album(){
    load();
    readBonus();
    const bonus=stamps===7?el('button',{class:'star-bonus',text:cleared===3?'✦ 별빛 한붓그리기 다시 하기':'✦ 별빛 한붓그리기  ·  '+(cleared+1)+' / 3',on:{click:()=>constellation(cleared%3,replace,album,advance)}}):null;
    const stampsRow=rounds.map((r,i)=>el('button',{class:'hunt-stamp', 'data-ink': (stamps&(1<<i))?'yes':'no',on:{click:()=>play(i,0)}},
      app.pic(r.id+'-avatar','avatar',''),el('b',{text:BO.content.chars[r.id].name}),
      el('span',{text:r.label}),el('small',{text:(stamps&(1<<i))?'★ 획득':'도전'})));
    replace(el('p',{class:'hunt-brief',text:stamps===7?'도장 세 개를 다 모았어요!':'누구와 단서를 찾을까요?'}),
     el('div',{class:'hunt-row'},stampsRow),
     el('p',{class:'hunt-status',text:stamps===7?'동료를 눌러서 한 번 더 도전할 수 있어요.':'도장 셋을 모으면 별빛 놀이가 열려요.'}),
     bonus,el('p',{class:'hunt-foot',text:ephemeral?'이 창에서만 도장이 남아요.':'도장은 나이별로 모아요. 원정 기록은 그대로예요.'}));
     stampsRow[first].focus({preventScroll:true});
   }
   function play(i,j){
    const r=rounds[i],spot=places[r.order[j]],name=BO.content.chars[r.id].name;
    let misses=0,won=false,hidden=false;
    const info=el('span',{},el('b',{text:name+'의 '+r.label+' 도전  ·  '+(j+1)+' / 3'}),
     el('span',{text:i===2?sayings[j]:r.rule}));
    const clue=el('div',{class:'hunt-lens','aria-hidden':'true'});

    // Center a small crop of the exact atlas in a circular loupe.
    clue.style.setProperty('--lx',(50-spot[2]*5.7)+'%');
    clue.style.setProperty('--ly',(50-spot[3]*3.2)+'%');
    const voice=el('span',{class:'hunt-voice'},app.pic(r.id+'-avatar','avatar',''),info);
    const status=el('p',{class:'hunt-status',role:'status'});
    const hint=el('button',{class:'hunt-hint',text:'힌트',on:{click:()=>guide(true)}});
    const choose=el('button',{text:'도장첩',on:{click:album}});
    const actions=el('div',{class:'hunt-actions'},choose,hint);
    const map=el('div',{class:'hunt-field','aria-label':'그림 지도',role:'group'});
    const marker=el('span',{class:'hunt-marker','aria-hidden':'true'});
    marker.style.left=spot[2]+'%'; marker.style.top=spot[3]+'%';
    function guide(force){
     if(won)return;
     if(hidden){clue.classList.remove('hidden');hidden=false}
     status.textContent=spot[4];
     if(force||misses>=2)map.append(marker);
    }
    function chooseSpot(n){
     if(won)return;
     if(n!==r.order[j]){
      misses++;map.children[n]?.classList.add('tried');
      guide(false);return;
     }
     won=true;marker.classList.add('found');marker.textContent='★';map.append(marker);
     clue.classList.remove('hidden');
     const finish=j===2;
     if(finish){
      load();stamps|=1<<i;
      try{localStorage.setItem(key,String(stamps))}catch(_){ephemeral=true}
      update();
     }
     status.textContent=finish?name+'의 '+r.label+' 도장 획득!  '+count()+' / 3':spot[1]+' 발견! 잘 찾았어.';
     const next=el('button',{class:'hunt-next',text:finish?'도장 보기':'다음 단서',on:{click:()=>finish?album():play(i,j+1)}});
     if(finish)actions.replaceChildren(next);else actions.replaceChildren(choose,next);
     next.focus({preventScroll:true});
    }
    places.forEach((p,n)=>{
     const tile=el('button',{class:'hunt-spot', 'aria-label':p[0]+' · '+p[1],on:{click:()=>chooseSpot(n)}});
     tile.style.left=p[2]+'%';tile.style.top=p[3]+'%';map.append(tile);
    });
    map.addEventListener('click',e=>{
     if(won||e.target!==map)return;
     const box=map.getBoundingClientRect();
     const d=Math.hypot((e.clientX-box.left)/box.width-spot[2]/100,(e.clientY-box.top)/box.height-spot[3]/100);
     if(d<.114)chooseSpot(r.order[j]);else{misses++;guide(false)}
    });
    const top=el('div',{class:'hunt-prompt'},voice,clue);
    if(i===1){
     const flip=el('button',{class:'hunt-next',text:'기억했어!',on:{click:()=>{
      hidden=true;clue.classList.add('hidden');map.removeAttribute('inert');map.classList.remove('covered');
      flip.replaceWith(hint);status.textContent='사진 속 장소를 찾아봐.';hint.focus({preventScroll:true});
     }}});
     map.classList.add('covered');map.setAttribute('inert','');hint.replaceWith(flip);
     status.textContent='사진을 기억한 다음 아래 단추를 눌러 봐.';
    }else if(i===2){
     clue.classList.add('hidden');hidden=true;status.textContent='알쏭달쏭하면 힌트를 눌러 봐.';
    }else status.textContent=spot[1]+' 위치를 눌러 봐.';
    replace(top,map,status,actions);
    actions.lastChild.focus({preventScroll:true});
   }
   album();
  }
  return opener;
 }
 BO.starTrails={button,skyButton,sky:()=>sky};
}());
