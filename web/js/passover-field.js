/* 독립 유월절 방의 관찰경. 공개 영역 개역성경(KorRV) · scrollmapper 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d,el=app.el;
  const extraVerses={
    "12:3": "너희는 이스라엘 회중에게 고하여 이르라 이 달 열흘에 너희 매인이 어린 양을 취할찌니 각 가족대로 그 식구를 위하여 어린 양을 취하되",
    "12:4": "그 어린 양에 대하여 식구가 너무 적으면 그 집의 이웃과 함께 인수를 따라서 하나를 취하며 각 사람의 식량을 따라서 너희 어린 양을 계산할 것이며",
    "12:5": "너희 어린 양은 흠 없고 일년 된 수컷으로 하되 양이나 염소 중에서 취하고",
    "12:6": "이 달 십 사일까지 간직하였다가 해 질 때에 이스라엘 회중이 그 양을 잡고",
    "12:8": "그 밤에 그 고기를 불에 구워 무교병과 쓴 나물과 아울러 먹되",
    "12:9": "날로나 물에 삶아서나 먹지 말고 그 머리와 정강이와 내장을 다 불에 구워 먹고",
    "12:10": "아침까지 남겨 두지말며 아침까지 남은 것은 곧 소화하라",
    "12:11": "너희는 그것을 이렇게 먹을찌니 허리에 띠를 띠고 발에 신을 신고 손에 지팡이를 잡고 급히 먹으라 이것이 여호와의 유월절이니라",
    "12:12": "내가 그 밤에 애굽 땅에 두루 다니며 사람과 짐승을 무론하고 애굽 나라 가운데 처음 난 것을 다 치고 애굽의 모든 신에게 벌을 내리리라 나는 여호와로라",
    "12:13": "내가 애굽 땅을 칠 때에 그 피가 너희의 거하는 집에 있어서 너희를 위하여 표적이 될찌라 내가 피를 볼 때에 너희를 넘어가리니 재앙이 너희에게 내려 멸하지 아니하리라",
    "12:39": "그들이 가지고 나온 발교되지 못한 반죽으로 무교병을 구웠으니 이는 그들이 애굽에서 쫓겨남으로 지체할 수 없었음이며 아무 양식도 준비하지 못하였음이었더라"
  };
  const verses={};
  for(const n of [3,4,5,6,7,8,9,10,11,12,13,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39]){
    const ref='12:'+n;verses[ref]=extraVerses[ref] || app.palaceMidnight.verses[ref];
  }
  const clues=[
    {label:'문',ref:'12:7',cue:'palace-midnight-house',crop:[2,10,40,40],alt:'닫힌 문 양옆과 위 가로대의 짙은 붉은 자국'},
    {label:'식탁',ref:'12:8',cue:'passover-table',crop:[28,53,45,30],alt:'식탁의 무교병, 구운 어린 양, 쓴 나물'},
    {label:'떠날 차림',ref:'12:11',cue:'passover-ready',crop:[70,21,29,68],alt:'벽에 기댄 굽은 지팡이와 바닥에 놓인 신'}
  ];
  function control(label,onClick){return el('button',{type:'button',class:'pf-action',on:{click:onClick}},label);}
  function scroll(ref,closed){app.openFieldScroll('12:3–13, 21–39',verses,ref,closed);app.palaceMidnight.gloss(ref);}
  // 떠날 차림 세로 그림(GPT 시안 2026-12-06, 대표 승인 2026-12-08). 한 파일 묶음은 tools/build.js가 BO.passoverAttire에 넣고,
  // 묶지 않은 web/ 실행은 그림 파일을 바로 읽는다. 비교 시안의 '예전 방식'은 이 값을 지워 이름 고르기 관찰경으로 연다.
  if(!BO.passoverAttire)BO.passoverAttire='assets/passover/attire.jpg';
  // 영역은 그림의 [왼쪽, 위, 오른쪽, 아래] 비율. 앞의 것부터 판정하므로 발이 지팡이 끝보다 앞선다.
  const attireParts={
    waist:'허리에 띠를 맸어요.',
    hand:'손에 지팡이를 잡았어요.',
    foot:'발에 신을 신었어요.'
  };
  const attireAreas=[
    ['foot',[.21,.78,.43,.96]],['foot',[.45,.77,.70,.94]],
    ['waist',[.30,.13,.66,.27]],['waist',[.28,.27,.45,.46]],
    ['hand',[.69,0,.93,.24]],['hand',[.69,.24,.83,.93]]
  ];
  // 키보드·화면 읽기용 자리. 이름은 자리만 알리고, 무엇을 했는지는 고른 뒤에만 보인다.
  // 그림 속 사람은 이쪽을 보고 서 있다: 화면 왼쪽 발이 그 사람의 오른발이다.
  const attireSpots=[['waist','허리',.30,.13,.66,.27],['hand','손',.69,0,.93,.24],['foot','오른발',.21,.78,.43,.96],['foot','왼발',.45,.77,.70,.94]];
  // 문과 식탁도 방 그림의 확대한 부분에서 아이가 자리를 짚어 찾는다 (동시10-09, 2026-12-09. 새 그림 없음).
  // 영역은 확대한 부분(clues[i].crop)의 [왼쪽, 위, 오른쪽, 아래] 비율. 자리 이름은 위치만 알리고, 무엇이 있는지는 짚은 뒤에만 보인다.
  // 양옆 기둥은 양발처럼 같은 발견이다. ring은 연필 동그라미의 가로·세로 반지름(그림 높이 100 기준).
  const hunts={
    0:{key:'door',prompt:'그림에서 문에 표시가 된 곳을 짚어 보세요.',hint:'문 기둥과 위쪽 가로대를 살펴보세요.',ring:[11,10],
      parts:{post:'문 양옆 기둥에 어린 양의 피를 발랐어요.',lintel:'문 위쪽 가로대에 어린 양의 피를 발랐어요.'},
      areas:[['lintel','위쪽 가로대',[.35,.20,.69,.34]],['post','왼쪽 기둥',[.10,.65,.24,.80]],['post','오른쪽 기둥',[.76,.67,.88,.82]]]},
    1:{key:'table',prompt:'그림에서 식탁에 차린 음식을 짚어 보세요.',hint:'접시와 그릇을 살펴보세요.',ring:[15,14],
      parts:{lamb:'불에 구운 어린 양이에요.',bread:'누룩을 넣지 않은 빵, 무교병이에요.',herbs:'구운 고기와 함께 먹는 쓴 나물이에요.'},
      areas:[['lamb','뒤쪽 접시',[.45,.19,.75,.50]],['bread','왼쪽 접시',[.12,.46,.51,.74]],['herbs','오른쪽 그릇',[.55,.54,.81,.75]]]}
  };
  // 나이에 따라 자리 둘레를 넓혀 받는다(화면 픽셀). 8~10세는 넉넉히, 14~19세는 자국과 음식 그 자체만. 어느 나이든 44픽셀보다 좁게 받지 않는다.
  const reach={t1:28,t2:14,t3:0};
  function pencil(x,y,w=80,h=100,rx=7,ry=6.4){
    // 손으로 그린 듯 한 바퀴 조금 넘게 도는 고리. 좌표는 w×h 그림 단위(떠날 차림은 80×100).
    const cx=x*w,cy=y*h,seed=(x*7+y*13)%1,points=[];
    for(let k=0;k<=40;k++){
      const a=-2.2+k/40*(Math.PI*2+.55),grow=1+k/40*.12,wobble=1+.05*Math.sin(a*3+seed*6);
      points.push((cx+Math.cos(a)*rx*grow*wobble).toFixed(2)+' '+(cy+Math.sin(a)*ry*grow*wobble).toFixed(2));
    }
    return 'M'+points.join(' L');
  }
  function validPoint(p){return Array.isArray(p) && p.length===2 && p.every(n=>typeof n==='number' && n>=0 && n<=1);}
  function ringPath(layer,part,d,fresh){
    const NS='http://www.w3.org/2000/svg',g=document.createElementNS(NS,'g');
    g.setAttribute('class','po-mark'+(fresh?' fresh':''));g.dataset.part=part;
    for(const cls of ['po-mark-shade','po-mark-line']){
      const path=document.createElementNS(NS,'path');
      path.setAttribute('d',d);path.setAttribute('class',cls);path.setAttribute('pathLength','1');g.append(path);
    }
    layer.append(g);
  }
  function againRing(layer,part){
    const g=layer.querySelector('[data-part="'+part+'"]');
    if(!g)return;
    g.classList.remove('again');void g.getBoundingClientRect();g.classList.add('again');
  }
  // known(i): 아이가 이미 살핀 단서인지. 아직 살피지 않은 단서의 설명 글은 아이가 그 자리를 고른 뒤에만 보인다.
  // attire: {marks, found(part, point, first), view(i)} — 떠날 차림을 그림에서 직접 짚는 방식(BO.passoverAttire가 있을 때만).
  // hunt: {marks(i), found(i, part, point, first)} — 문(0)·식탁(1)을 확대한 방 그림에서 짚는 방식. 없으면 예전처럼 이름을 고르면 기록한다.
  // start가 -1이면 방 전체를 보여 주고 아이가 볼 곳을 고르게 한다.
  function lens(start,observe,openBook,closed,gesture,known,attire,hunt){
    const trigger=document.activeElement;
    const portrait=attire && BO.passoverAttire ? attire : null;
    const dialog=el('dialog',{class:'po-lens','aria-label':'휴의 관찰경',on:{pointerdown:gesture,click:gesture,keydown:gesture}});
    const image=app.pic('ex07-room','',''),frame=el('div',{class:'po-lens-frame'},image);
    const subject=el('strong',{class:'po-lens-name',role:'status'});
    const choices=el('div',{class:'po-lens-choices',role:'group','aria-label':'가까이 볼 곳'});
    let index=start;
    const book=control('',()=>openBook(clues[index].ref));
    // 한 번의 터치는 한 곳만 고른다. 고른 뒤 화면 크기가 바뀌어 같은 터치의 click이 옮겨 온 다른 단추(말씀 등)에 닿으면 버린다.
    let ghost=null;
    dialog.addEventListener('pointerdown',()=>{ghost=null;},true);
    dialog.addEventListener('click',e=>{
      if(!ghost)return;
      const recent=Date.now()-ghost.at<900,same=ghost.target.contains(e.target);ghost=null;
      if(recent && !same){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    const marks={};let last=null,sheet=null,layer=null;
    if(portrait){
      const saved=portrait.marks && typeof portrait.marks==='object' ? portrait.marks : {};
      for(const part of Object.keys(saved)){
        const p=saved[part];
        if(attireParts[part] && validPoint(p)){marks[part]=p;last=part;}
      }
      layer=document.createElementNS('http://www.w3.org/2000/svg','svg');
      layer.setAttribute('viewBox','0 0 80 100');layer.setAttribute('class','po-marks');layer.setAttribute('aria-hidden','true');
      const picture=el('img',{src:BO.passoverAttire,alt:'떠날 차림을 한 사람의 목 아래 모습',draggable:'false'});
      sheet=el('div',{class:'po-attire'},picture,layer);
      attireSpots.forEach(([part,label,l,t,r,b])=>{
        const spot=el('button',{type:'button',class:'po-attire-spot','aria-label':label+' 살펴보기',on:{click:()=>find(part,[+((l+r)/2).toFixed(3),+((t+b)/2).toFixed(3)])}});
        Object.assign(spot.style,{left:l*100+'%',top:t*100+'%',width:(r-l)*100+'%',height:(b-t)*100+'%'});
        sheet.append(spot);
      });
      sheet.hidden=true;frame.append(sheet);
      for(const part of Object.keys(marks))draw(part,false);
    }
    function draw(part,fresh){ringPath(layer,part,pencil(...marks[part]),fresh);}
    function find(part,point){
      const first=!marks[part];
      if(first){marks[part]=point;draw(part,true);}
      else againRing(layer,part);
      last=part;subject.textContent=attireParts[part];book.hidden=false;
      portrait.found(part,point,first);
    }
    function ripple(x,y,box){
      const dot=el('span',{class:'po-ripple','aria-hidden':'true'});
      dot.style.left=x*100+'%';dot.style.top=y*100+'%';
      (box || sheet).append(dot);setTimeout(()=>dot.remove(),700);
    }
    // 문·식탁: 확대한 부분 위에 연필 동그라미 층과 키보드용 자리 단추를 둔다. 그 단서를 볼 때만 보인다.
    const sought={};
    if(hunt){
      for(const i of Object.keys(hunts).map(Number)){
        const h=hunts[i],[,,w,hh]=clues[i].crop,W=+(100*1.5*w/hh).toFixed(2);
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 '+W+' 100');svg.setAttribute('class','po-marks');svg.setAttribute('aria-hidden','true');
        const box=el('div',{class:'po-hunt','data-hunt':h.key},svg);
        const state={box,layer:svg,W,marks:{},last:null};
        const saved=hunt.marks(i);
        if(saved && typeof saved==='object'){
          for(const part of Object.keys(saved))if(h.parts[part] && validPoint(saved[part])){state.marks[part]=saved[part];state.last=part;}
        }
        h.areas.forEach(([part,label,[l,t,r,b]])=>{
          const spot=el('button',{type:'button',class:'po-attire-spot','aria-label':label+' 살펴보기',on:{click:()=>seek(i,part,[+((l+r)/2).toFixed(3),+((t+b)/2).toFixed(3)])}});
          Object.assign(spot.style,{left:l*100+'%',top:t*100+'%',width:(r-l)*100+'%',height:(b-t)*100+'%'});
          box.append(spot);
        });
        box.hidden=true;frame.append(box);sought[i]=state;
        for(const part of Object.keys(state.marks))ringPath(svg,part,pencil(...state.marks[part],W,100,...h.ring),false);
      }
    }
    function seeking(){return hunt && sought[index] && !sought[index].box.hidden ? index : -1;}
    function seek(i,part,point){
      const h=hunts[i],state=sought[i],first=!state.marks[part];
      if(first){state.marks[part]=point;ringPath(state.layer,part,pencil(...point,state.W,100,...h.ring),true);}
      else againRing(state.layer,part);
      state.last=part;subject.textContent=h.parts[part];book.hidden=false;image.alt=clues[i].alt;
      hunt.found(i,part,point,first);
    }
    // 빈 곳: 그 자리에 원이 번졌다 사라지고 힌트 한 줄. 확대한 그림과 찾은 동그라미는 그대로다.
    function miss(i,x,y){
      ripple(x,y,sought[i].box);
      subject.textContent=hunts[i].hint;
    }
    // 가장 가까운 자리를 고른다. 자리 안이면 거리 0. 나이별 여유(reach)와 44픽셀 최소 폭 안에서만 받는다.
    function judge(i,x,y,r){
      const near=reach[app.state.tier] ?? reach.t2;
      let best=null;
      for(const [part,,[l,t,rr,b]] of hunts[i].areas){
        const padX=Math.max(near,(44-(rr-l)*r.width)/2),padY=Math.max(near,(44-(b-t)*r.height)/2);
        const dx=Math.max(l-x,0,x-rr)*r.width,dy=Math.max(t-y,0,y-b)*r.height;
        if(dx<=padX && dy<=padY && (!best || Math.hypot(dx,dy)<best.d))best={part,d:Math.hypot(dx,dy)};
      }
      return best && best.part;
    }
    function point(cx,cy){
      const r=frame.getBoundingClientRect(),x=(cx-r.left)/r.width,y=(cy-r.top)/r.height;
      if(!(x>=0 && x<=1 && y>=0 && y<=1))return;
      const i=seeking();
      if(i>=0){
        const part=judge(i,x,y,r);
        if(part)seek(i,part,[+x.toFixed(3),+y.toFixed(3)]);else miss(i,x,y);
        return;
      }
      // 좁은 화면에서도 자리마다 44픽셀 이상을 누를 수 있게 넓혀서 판정한다.
      const hit=attireAreas.find(([,[left,top,right,bottom]])=>{
        const padX=Math.max(0,(44/r.width-(right-left))/2),padY=Math.max(0,(44/r.height-(bottom-top))/2);
        return x>=left-padX && x<=right+padX && y>=top-padY && y<=bottom+padY;
      });
      if(hit)find(hit[0],[+x.toFixed(3),+y.toFixed(3)]);else ripple(x,y);
    }
    function portraitShown(){return Boolean(sheet && !sheet.hidden);}
    function press(i){Array.from(choices.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));}
    function roomPicture(){
      for(const state of Object.values(sought))state.box.hidden=true;
      if(!sheet)return;
      sheet.hidden=true;image.hidden=false;dialog.classList.remove('po-lens-portrait');
    }
    function showAttire(){
      index=2;sheet.hidden=false;image.hidden=true;dialog.classList.add('po-lens-portrait');
      frame.style.setProperty('--ratio',.8);press(2);
      const found=known && known(2);
      subject.textContent=last ? attireParts[last] : found ? '‘떠날 차림’은 이미 찾았어요. 그림을 더 살펴볼 수 있어요.' : '그림에서 떠날 준비가 된 곳을 짚어 보세요.';
      book.hidden=!(last || found);book.textContent='이 단서의 말씀 · 출 '+clues[2].ref;
      portrait.view(2);
    }
    function aim(i, manual){
      if(portrait && i===2){showAttire();return;}
      roomPicture();
      index=i;const clue=clues[i],[x,y,w,h]=clue.crop;
      frame.style.setProperty('--ratio',1.5*w/h);
      image.style.width=10000/w+'%';image.style.height=10000/h+'%';
      image.style.left=-100*x/w+'%';image.style.top=-100*y/h+'%';image.alt=clue.alt;
      press(i);
      if(portrait)portrait.view(i);
      book.textContent='이 단서의 말씀 · 출 '+clue.ref;
      const state=sought[i];
      if(state){
        // 이름을 고르는 것만으로는 기록하지 않는다. 짚기 전에는 무엇이 있는지 알리지 않는다.
        const found=known && known(i);
        state.box.hidden=false;image.alt=found || state.last ? clue.alt : '확대한 '+clue.label+' 그림';
        subject.textContent=state.last ? hunts[i].parts[state.last] : found ? '‘'+clue.label+'’은 이미 찾았어요. 그림을 더 살펴볼 수 있어요.' : hunts[i].prompt;
        book.hidden=!(state.last || found);
        return;
      }
      subject.textContent=clue.alt;book.hidden=false;
      observe(i, manual);
    }
    clues.forEach((clue,i)=>{
      const select=()=>{if(index===i)return false;aim(i,true);return true;};
      const button=control(clue.label,select);
      // 회전 직후 Chromium이 첫 탭의 click을 생략해도 손을 뗀 단서를 선택한다.
      button.addEventListener('pointerup',event=>{
        if(event.pointerType==='touch' && document.elementFromPoint(event.clientX,event.clientY)===button && select())ghost={target:button,at:Date.now()};
      });
      choices.append(button);
    });
    let touch;
    frame.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      if(!portraitShown())frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener('pointermove',e=>{
      if(touch?.id===e.pointerId && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12)touch.moved=true;
    });
    frame.addEventListener('pointercancel',()=>{touch=null;});
    frame.addEventListener('pointerup',e=>{
      if(touch?.id!==e.pointerId)return;
      const t=touch;touch=null;
      // 세로 그림에서는 미는 손짓으로 단서를 바꾸지 않는다. 짚은 자리만 본다.
      if(portraitShown()){
        if(!t.moved && Math.hypot(e.clientX-t.x,e.clientY-t.y)<=12){point(t.x,t.y);ghost={target:frame,at:Date.now()};}
        return;
      }
      // 문·식탁을 짚는 중에는 제자리 터치가 짚기다. 그림은 움직이지 않는다. 미는 손짓은 예전처럼 다른 단서로 넘긴다.
      if(seeking()>=0 && !t.moved && Math.hypot(e.clientX-t.x,e.clientY-t.y)<=12){point(t.x,t.y);ghost={target:frame,at:Date.now()};return;}
      const dx=e.clientX-t.x;
      if(Math.abs(dx)>24)aim(Math.max(0,Math.min(2,index<0?(dx<0?0:2):index+(dx<0?1:-1))),true);
    });
    dialog.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();aim(Math.max(0,Math.min(2,index<0?0:index+(e.key==='ArrowLeft'?-1:1))),true);
        choices.children[index].focus({preventScroll:true});
      }
    });
    function wholeRoom(){
      roomPicture();
      frame.style.setProperty('--ratio',1.5);
      image.style.width='100%';image.style.height='100%';image.style.left='0';image.style.top='0';image.alt='';
      subject.textContent='가까이 볼 곳을 골라 보세요.';book.hidden=true;index=-1;
    }
    dialog.append(el('header',{},el('h2',{},'휴의 관찰경'),control('방 전체 보기',()=>dialog.close())),
      el('div',{class:'po-lens-mat'},frame),subject,choices,book);
    dialog.addEventListener('close',()=>{dialog.remove();closed();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});
    document.body.append(dialog);dialog.showModal();
    if(start<0)wholeRoom();
    else if(portrait && start===2)showAttire();
    else if(!known || known(start) || sought[start])aim(start);else wholeRoom();
    choices.children[Math.max(0,start)].focus({preventScroll:true});
  }
  function photo(key,alt){
    return el('img',{src:BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg',alt,draggable:'false'});
  }
  const night=[
    {name:'닫힌 문',art:'plague-midnight',ref:'12:27',cue:'palace-midnight-house',picture:()=>app.pic('plague-midnight','','닫힌 문 양쪽 설주와 위 인방에 있는 표식')},
    {name:'애굽의 가족',art:'midnight-mourn',ref:'12:30',cue:null,picture:()=>photo('midnight-mourn','어른들이 고개를 숙이고 서로를 안고 있다')}
  ];
  const departure=[
    {name:'떠날 때의 짐',art:'midnight-family',ref:'12:34',cue:'passover-ready',picture:()=>photo('midnight-family','천 꾸러미를 든 여인과 아이가 길을 나선다')},
    {name:'떠나는 행렬',art:'road',ref:'12:37',cue:'palace-midnight-road',picture:()=>photo('road','아이들과 가축이 어른들과 함께 성읍에서 멀어져 간다')}
  ];
  function compare(s,step,picture,body,setCue,openBook){
    const isNight=step===10,places=isNight?night:departure,key=isNight?'nightPlace':'departurePlace';
    const group=el('div',{class:'po-field-bar',role:'group','aria-label':isNight?'그 밤의 두 집':'출발 관찰'});
    let current;
    const book=control('',()=>openBook(places[current].ref));
    function look(i,save){
      current=i;const view=places[i];
      picture.replaceChildren(view.picture());
      picture.parentElement.dataset.view=view.art;setCue(view.cue);
      Array.from(group.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      book.textContent='이 장면의 말씀 · 출 '+view.ref;
      if(save){s[key]=i;app.save();}
    }
    places.forEach((place,i)=>group.append(control(place.name,()=>look(i,true))));
    body.append(group,book);look(s[key]===1?1:0,false);
  }
  app.passoverField={clues,control,scroll,lens,photo,compare};
})();
