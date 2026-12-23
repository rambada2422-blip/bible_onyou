/* 탐험대의 배분 연습. 출 16:16~18을 읽은 뒤 사람 수를 세어 본다.
   그릇은 한 사람 몫을 짝짓는 기호다. 실제 부피·장막 수·인물의 재현이 아니다. */
(function(){
  'use strict';
  const {el,tapAfterDrag}=BO.app2d;
  const families=['잎','해','물결'];
  const rounds=[
    [[[1,3,2],[0,0,0]],[[3,2,1],[0,0,0]],[[2,1,3],[0,0,0]]],
    [[[2,3,4],[5,1,3]],[[4,2,3],[3,5,1]],[[3,4,2],[1,3,5]]],
    [[[2,4,3],[6,1,2]],[[4,3,5],[3,7,2]],[[5,4,3],[2,3,7]]]
  ];
  const total=a=>a.reduce((v,n)=>v+n,0);
  const ok=n=>Number.isInteger(n)&&n>=0;
  function record(s){
    const level=s.mode;
    const note=s.tentNotes?.[level];
    if(!note||!ok(note.plan)||note.plan>=rounds[level].length)return null;
    const [need]=rounds[level][note.plan];
    const v=note.have;
    if(!Array.isArray(v)||v.length!==3||!v.every(n=>ok(n)&&n<=7)||total(v)>total(need)||
       (level>0&&total(v)!==total(need))||!ok(note.steps))return null;
    return note;
  }
  function ribbon(s){
    const n=record(s);
    return n&&ok(n.mark)&&n.mark<3?families[n.mark]:'';
  }
  // 다시 나누는 중에도 수첩에 붙은 무늬는 직전에 마친 장막을 가리킨다.
  // 원래 수첩에 남긴 무늬가 없거나 손상된 경우 연습용 배치만 읽는다.
  function dayMemo(s){
    const levels=rounds[s.mode], n=record(s);
    const names=families.slice();
    if(!ribbon(s))return {practice:true,mark:2,slot:levels.length*names.length,names,sizes:levels[0][0].slice()};
    const complete=n.have.every((v,i)=>v===levels[n.plan][0][i]);
    const index=complete?n.plan:(n.plan+levels.length-1)%levels.length;
    return {practice:false,mark:n.mark,slot:index*names.length+n.mark,names,sizes:levels[index][0].slice()};
  }
  function fresh(s,previous){
    const plan=previous?(previous.plan+1)%rounds[s.mode].length:0;
    return {plan,have:[...rounds[s.mode][plan][1]],steps:0,mark:previous?.mark??null,active:true};
  }
  function mount(ctx,carry,back){
    const {work,lead,message,button,feedback,save,replay,camp}=ctx;
    const level=camp.mode;
    if(!Array.isArray(camp.tentNotes))camp.tentNotes=[];
    let note=record(camp)||fresh(camp),picked=null;
    let amount=level===2&&note.amount===2?2:1;
    let need=rounds[level][note.plan][0];
    note.active=true;camp.tentNotes[level]=note;
    const left=()=>total(need)-total(note.have);
    const balanced=()=>need.every((n,i)=>n===note.have[i]);
    const board=el('div',{class:'mt-tents'});
    const homes=families.map((name,i)=>{
      const b=tapAfterDrag(button('',()=>choose(i),'mt-tent mt-'+i));
      const people=el('span',{class:'mt-people','aria-hidden':'true'});
      const portions=el('span',{class:'mt-portions','aria-hidden':'true'});
      b.append(el('span',{class:'mt-roof','aria-hidden':'true'},el('span',{class:'mt-symbol'})),
        el('strong',{},name),people,portions,el('span',{class:'mt-count'}));
      board.append(b);
      return b;
    });
    const tools=el('div',{class:'mt-tools'});
    const tool=tapAfterDrag(button('',useTool,'mt-tool'));
    const exit=tapAfterDrag(button('세 친구 그릇',()=>{
      note.active=false;save();replay.hidden=false;work.classList.remove('mt-table');back();
    },'mt-exit'));
    tools.append(tool,exit);
    replay.hidden=true;
    work.classList.add('mt-table');
    work.replaceChildren(board,tools);
    function say(text,cue='tap'){feedback(text,cue);}
    function update(){
      const won=balanced();
      for(const [i,h] of homes.entries()){
        const have=note.have[i],n=need[i];
        const missing=have<n;
        h.disabled=won;
        h.setAttribute('aria-label',families[i]+' 장막 · '+n+'명 · '+have+'몫');
        h.setAttribute('aria-pressed',String(picked===i));
        h.classList.toggle('mt-full',have===n);
        h.classList.toggle('mt-extra',have>n);
        h.classList.toggle('mt-wait',missing&&note.steps>0&&(!left()||note.have.some((k,j)=>k>need[j])));
        const figures=h.querySelector('.mt-people'),cups=h.querySelector('.mt-portions');
        if(figures.childElementCount!==n)figures.replaceChildren(...Array.from({length:n},(_,j)=>
          el('span',{class:'mt-person mt-p'+(j%3)},el('i',{}))));
        [...figures.children].forEach((figure,j)=>figure.classList.toggle('mt-hand',j>=have));
        cups.replaceChildren(...Array.from({length:Math.max(have,n)},(_,j)=>
          el('span',{class:'mt-cup '+(j>=n?'mt-spare':j>=have?'mt-empty':camp.dewStripe?'mt-blue':'')})));
        h.querySelector('.mt-count').textContent=level===0?
          (have===n?'꼭 맞아요':have>n?'더 있어요':have===0?'빈 그릇':'나눠요'):n+'명 · '+have+'몫';
      }
      board.classList.toggle('mt-finished',won);
      tool.classList.toggle('mt-stock',!won&&!level&&left()>0);
      tool.classList.toggle('mt-selected',picked===-1);
      tool.disabled=false;
      if(won){
        lead.textContent='사람마다 한 몫씩, 남거나 모자라지 않아요.';
        tool.textContent='다른 배치로';
      }else if(!level){
        lead.textContent='한 사람에 한 몫이에요. 장막에 끌거나 짚어요.';
        tool.textContent=left()?'바구니 · '+left()+'몫':'어디가 빌까?';
      }else{
        lead.textContent=level===2?'옮길 양을 골라 나눠요. 세 번에 맞출 수 있을까요?':'그릇이 더 놓인 장막에서 빈 그릇이 있는 장막으로 한 몫씩 옮겨요.';
        tool.textContent=level===2?'옮길 양 · '+amount+'몫':'손을 들어 봐';
      }
    }
    function remember(){
      camp.tentNotes[level]=note;
      update();save();
    }
    function useTool(){
      if(balanced()){
        note=fresh(camp,note);need=rounds[level][note.plan][0];picked=null;amount=1;
        remember();say('식구 수와 놓인 몫을 다시 살펴요.');return;
      }
      picked=null;
      if(!level&&left()){
        picked=-1;update();say('놓을 장막을 짚어요.');return;
      }
      if(level===2){
        amount=3-amount;note.amount=amount;remember();say('한 번에 '+amount+'몫을 옮겨요. 가져올 곳부터 짚어요.');return;
      }
      update();say('손을 든 사람 앞에 빈 그릇이 있어요.');
      for(const h of homes)if(h.querySelector('.mt-hand'))h.classList.add('mt-wait');
    }
    function choose(i){
      if(balanced())return;
      if(picked!==null){
        if(picked===i){picked=null;update();say('놓지 않았어요. 다른 곳도 살펴요.');}
        else move(picked,i);
      }else if(left()&&note.have[i]<=need[i])move(-1,i);
      else if(note.have[i]<amount)say('옮기려는 만큼 몫이 있는지 살펴요.');
      else{
        picked=i;update();say(families[i]+'에서 '+amount+'몫. 받을 장막을 짚어요.');
      }
    }
    function move(from,to){
      if(balanced())return;
      picked=null;
      const have=note.have;
      if(to<0||to===from){update();say('다른 장막 안에 놓아 봐요.');return;}
      if((from===-1?left():have[from])<amount||have[to]+amount>7){
        update();say('두 장막의 그릇과 옮길 양을 살펴요.');return;
      }
      if(from!==-1)have[from]-=amount;
      have[to]+=amount;note.steps++;
      if(balanced()){
        note.mark=to;remember();
        const route=level===2?note.steps+'번 옮겼어요. ':'';
        say(route+families[to]+' 무늬를 두 날의 기록에 붙여요.','clear');
      }else{
        remember();
        if(have[to]>need[to])say('남는 그릇이 있어요. 다른 장막으로 옮겨 볼까요?');
        else if(!left()&&!level)say('손을 든 친구를 보고 다시 나눠요.');
        else say(families[to]+' 장막에 '+amount+'몫을 옮겼어요.','cup');
      }
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        homes[to].querySelector('.mt-portions').animate?.([{transform:'translateY(-7px)'},{transform:'translateY(0)'}],{duration:280});
      }
    }
    const token=()=>el('span',{class:'mt-carry','aria-hidden':'true'},amount===2?'● ●':'●');
    homes.forEach((home,i)=>carry(work,home,homes,token,()=>!balanced()&&note.have[i]>=amount,to=>move(i,to)));
    if(!level)carry(work,tool,homes,token,()=>left()>0,to=>move(-1,to));
    message.textContent=balanced()?ribbon(camp)+' 무늬를 수첩에 남겼어요.':
      note.steps?'놓아 둔 몫부터 이어서 해요.':level===2?'한 몫과 두 몫을 바꿀 수 있어요.':
      level?'두 곳을 차례로 짚거나 끌어요.':'바구니에서 장막까지 옮겨요.';
    remember();
  }
  BO.mannaTable={mount,record,ribbon,dayMemo};
})();
