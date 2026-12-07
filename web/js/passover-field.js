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
  function scroll(ref,closed){app.openFieldScroll('12:3–13, 21–39',verses,ref,closed);}
  // known(i): 아이가 이미 살핀 단서인지. 아직 살피지 않은 단서의 설명 글은 아이가 그 자리를 고른 뒤에만 보인다.
  function lens(start,observe,openBook,closed,gesture,known){
    const trigger=document.activeElement;
    const dialog=el('dialog',{class:'po-lens','aria-label':'휴의 관찰경',on:{pointerdown:gesture,click:gesture,keydown:gesture}});
    const image=app.pic('ex07-room','',''),frame=el('div',{class:'po-lens-frame'},image);
    const subject=el('strong',{class:'po-lens-name',role:'status'});
    const choices=el('div',{class:'po-lens-choices',role:'group','aria-label':'가까이 볼 곳'});
    let index=start;
    const book=control('',()=>openBook(clues[index].ref));
    function aim(i, manual){
      index=i;const clue=clues[i],[x,y,w,h]=clue.crop;
      frame.style.setProperty('--ratio',1.5*w/h);
      image.style.width=10000/w+'%';image.style.height=10000/h+'%';
      image.style.left=-100*x/w+'%';image.style.top=-100*y/h+'%';image.alt=clue.alt;
      Array.from(choices.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      subject.textContent=clue.alt;book.hidden=false;book.textContent='이 단서의 말씀 · 출 '+clue.ref;
      observe(i, manual);
    }
    clues.forEach((clue,i)=>{
      const select=()=>{if(index!==i)aim(i,true);};
      const button=control(clue.label,select);
      // 회전 직후 Chromium이 첫 탭의 click을 생략해도 손을 뗀 단서를 선택한다.
      button.addEventListener('pointerup',event=>{
        if(event.pointerType==='touch' && document.elementFromPoint(event.clientX,event.clientY)===button)select();
      });
      choices.append(button);
    });
    let touch;
    frame.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      touch={id:e.pointerId,x:e.clientX};frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener('pointercancel',()=>{touch=null;});
    frame.addEventListener('pointerup',e=>{
      if(touch?.id!==e.pointerId)return;
      const dx=e.clientX-touch.x;touch=null;
      if(Math.abs(dx)>24)aim(Math.max(0,Math.min(2,index<0?(dx<0?0:2):index+(dx<0?1:-1))),true);
    });
    dialog.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();aim(Math.max(0,Math.min(2,index<0?0:index+(e.key==='ArrowLeft'?-1:1))),true);
        choices.children[index].focus({preventScroll:true});
      }
    });
    function wholeRoom(){
      frame.style.setProperty('--ratio',1.5);
      image.style.width='100%';image.style.height='100%';image.style.left='0';image.style.top='0';image.alt='';
      subject.textContent='가까이 볼 곳을 골라 보세요.';book.hidden=true;index=-1;
    }
    dialog.append(el('header',{},el('h2',{},'휴의 관찰경'),control('방 전체 보기',()=>dialog.close())),
      el('div',{class:'po-lens-mat'},frame),subject,choices,book);
    dialog.addEventListener('close',()=>{dialog.remove();closed();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});
    document.body.append(dialog);dialog.showModal();
    if(!known || known(start))aim(start);else wholeRoom();
    choices.children[start].focus({preventScroll:true});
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
