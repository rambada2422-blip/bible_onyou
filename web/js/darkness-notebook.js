/* 『탐험대 이야기』 서로 다른 거처에서 남긴 두 사진.
 * 사진 렌즈와 비교용 인화지의 위치만 바꾼다. 사진의 밝기와 원화, 성경 기록은 건드리지 않는다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const spots=[
    // 왼쪽과 오른쪽의 아이를 모두 인정한다. 두 번째 관찰 대상은 머리수건을 쓴 여인이다.
    [
      [{x:281,y:220,name:'고개를 낮춘 아이'},{x:524,y:238,name:'무릎을 안은 아이'}],
      [{x:517,y:191,name:'위를 보는 아이'}]
    ],[
      [{x:741,y:142,name:'벽에 기댄 여인'}],
      [{x:339,y:120,name:'아이를 보는 여인'}]
    ]
  ];
  const places=['darkroom','darkness-light'];
  const descriptions=['벽에 기댄 어른들 사이에 아이 둘이 앉아 있다','아이와 여인이 마주 보고 있다'];
  const subjects=['아이','여인'];
  const W=832,H=468,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const defaults=[{x:409,y:75},{x:691,y:317}];
  const cardNames=['사진 가','사진 나'];
  const button=(text,fn,cls='')=>app.tapAfterDrag(el('button',{type:'button',class:cls,on:{click:fn}},text));
  const eligible=marks=>app.state.tier==='t3'&&marks.room?.length&&marks.light?.length;
  function normalize(point,side){
    const {x,y}=point||{};
    return Number.isFinite(x)&&Number.isFinite(y)?
      {x:clamp(Math.round(x),12,W-12),y:clamp(Math.round(y),12,H-12)}:{...defaults[side]};
  }
  function restore(raw,topic){
    const pair=v=>Array.isArray(v)&&v.length===2&&v.every((i,side)=>Number.isInteger(i)&&spots[topic][side][i])?v.slice():null;
    const found=pair(raw?.found),kept=pair(raw?.kept);
    return {points:[0,1].map(s=>normalize(raw?.points?.[s],s)),found,kept,
      side:raw?.side===1?1:0,flipped:!!raw?.flipped,step:!found?0:raw?.step===3&&kept?3:raw?.step===2?2:1};
  }
  function detail(photo,s,point,span){
    const img=photo(places[s],'');
    img.style.width=(W/span*100)+'%';img.style.height=(H/span*100)+'%';
    img.style.left=(50-point.x/span*100)+'%';img.style.top=(50-point.y/span*100)+'%';
    return img;
  }
  function prints(photo,topic,pair,order){
    const tray=el('div',{class:'dn-prints'});
    order.forEach((s,j)=>{
      const point=spots[topic][s][pair[s]],portrait=detail(photo,s,point,178);
      portrait.alt=cardNames[j]+' · '+point.name;
      const frame=el('div',{class:'dn-print'},portrait,el('b',{'aria-hidden':'true'},cardNames[j]));
      tray.append(frame);
    });
    return tray;
  }
  function notebook(marks,photo,openBook,openMediaDialog){
    const journal=!openMediaDialog;
    const box=el('div',{class:'dn-pocket'});
    const trigger=button('시선 수첩',()=>open(marks,photo,trigger,refresh,openBook,openMediaDialog),'pf-action dn-trigger');
    trigger.setAttribute('aria-haspopup','dialog');
    function refresh(){
      const saved=[0,1].map(i=>restore(marks.gazeNotes?.pages?.[i],i));
      const count=saved.filter(p=>p.kept).length;
      trigger.dataset.kept=String(count);
      if(!journal)return;
      box.replaceChildren(trigger,el('span',{},'그림과 말씀 구별 '+count+'/2'));
      for(const [i,page] of saved.entries())if(page.kept){
        box.append(el('figure',{},el('figcaption',{},subjects[i]+'의 눈높이 · 두 그림의 확대 기록'),
          prints(photo,i,page.kept,[0,1])));
      }
      if(count===2)box.append(el('p',{},'출 10:23 · 두 거처에 대한 기록과 그림 속 사람의 자세를 구별했어요.'));
    }
    refresh();
    return journal?box:trigger;
  }
  function open(marks,photo,trigger,refresh,openBook,openMediaDialog){
    if(!eligible(marks)||document.querySelector('.dn-desk[open]'))return;
    const previous=marks.gazeNotes;
    const pages=[0,1].map(i=>restore(previous?.pages?.[i],i));
    // 실제로 남긴 첫 사진이 양쪽 모두 어른이면 여인부터 제안한다.
    let topic=previous?Number(previous.active===1):Number(marks.room[0]===1&&marks.light[0]===0);
    let page=pages[topic],drag=null;
    const order=()=>page.flipped?[1,0]:[0,1];
    const card=s=>cardNames[order().indexOf(s)];
    const dlg=el('dialog',{class:'dn-desk','aria-label':'시선 수첩'});
    const close=button('닫기',finish,'dn-close');
    const heading=el('h2',{},'시선 수첩',el('small',{},'『탐험대 이야기』 두 거처'));
    const tabs=subjects.map((name,i)=>button(name,()=>{
      stopDrag();topic=i;page=pages[i];render();
    }));
    const views=el('div',{class:'dn-views'});
    const task=el('h3',{tabindex:'-1',class:'dn-task'});
    const note=el('p',{class:'dn-note',role:'status'});
    const action=el('div',{class:'dn-actions'});
    const panel=el('div',{class:'dn-choices'});
    const controls=el('div',{class:'dn-side'},el('div',{class:'dn-tabs'},tabs),task,action,note,panel);
    const layout=el('div',{class:'dn-layout'},views,controls);
    const glasses=[0,1].map(makeFrame);
    dlg.append(el('header',{},heading,close),layout);
    // 일지의 확정된 인화지와 지금 견주고 있는 두 사진을 서로 다른 영역으로 둔다.
    (trigger.closest('.dn-pocket')||trigger).after(dlg);
    function save(){
      marks.gazeNotes={active:topic,pages};app.save();
    }
    function tell(text,retry=false){
      note.textContent=text;note.dataset.retry=String(retry);
    }
    function markTabs(){
      tabs.forEach((tab,i)=>{
        tab.textContent=subjects[i]+(pages[i].kept?' ✓':'');
        tab.setAttribute('aria-pressed',String(i===topic));
      });
    }
    function nearest(s){
      const p=page.points[s];
      const distance=point=>Math.hypot(point.x-p.x,point.y-p.y);
      const candidates=spots[topic][s];
      const index=candidates.length>1&&distance(candidates[1])<distance(candidates[0])?1:0;
      const target=candidates[index];
      const r=glasses[s].frame.getBoundingClientRect();
      // 작은 화면의 각 눈가에도 가로·세로 44px 이상 여유를 둔다.
      const x=target.x-p.x,y=target.y-p.y;
      const w=Math.max(55,22*W/Math.max(180,r.width-4));
      const h=Math.max(51,22*H/Math.max(100,r.height-4));
      const hit=Math.abs(x)<=w&&Math.abs(y)<=h;
      const cue=Math.abs(x)/w>Math.abs(y)/h?(x>0?'오른쪽':'왼쪽'):(y>0?'아래쪽':'위쪽');
      return {index,hit,cue};
    }
    function locate(s){
      const p=page.points[s],near=nearest(s);
      if(near.hit)return card(s)+' · '+subjects[topic]+'의 눈이 보여요.';
      const other=spots[1-topic][s].some(a=>Math.abs(a.x-p.x)<68&&Math.abs(a.y-p.y)<67);
      if(other)return card(s)+' · '+subjects[1-topic]+'의 얼굴이에요.';
      if(p.y>341)return card(s)+' · 얼굴보다 아래예요.';
      if(p.y<60)return card(s)+' · 머리 위쪽이에요.';
      return card(s)+' · '+Math.round(p.x/W*100)+'%, 위에서 '+Math.round(p.y/H*100)+'%';
    }
    function adjust(s){
      const {lens,zoom,frame}=glasses[s],p=page.points[s];
      lens.style.left=p.x/W*100+'%';lens.style.top=p.y/H*100+'%';
      zoom.style.left=50-p.x/153*100+'%';zoom.style.top=50-p.y/153*100+'%';
      frame.setAttribute('aria-description',descriptions[s]+'. '+locate(s)+' 방향키로 렌즈를 옮겨요.');
      frame.removeAttribute('data-hit');
    }
    function select(s){
      page.side=s;
      for(const [i,g] of glasses.entries()){
        g.frame.setAttribute('aria-pressed',String(i===s));
        g.tag.textContent=card(i)+(s===i?' · 선택':'');
      }
    }
    function step(dx,dy){
      const s=page.side,p=page.points[s];
      page.points[s]=normalize({x:p.x+dx*58,y:p.y+dy*43},s);
      adjust(s);tell(locate(s));save();
    }
    function stopDrag(){
      if(!drag)return;
      const {el,id}=drag;drag=null;
      if(el.hasPointerCapture(id))el.releasePointerCapture(id);
      save();
    }
    function makeFrame(s){
      const tag=el('span',{'aria-hidden':'true'});
      const zoom=detail(photo,s,defaults[s],153);
      const lens=el('span',{class:'dn-lens','aria-hidden':'true'},zoom);
      const frame=el('button',{type:'button',class:'dn-photo'},photo(places[s],''),lens,tag);
      function point(e){
        const r=frame.getBoundingClientRect();
        const x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
        page.points[s]=normalize({x,y},s);adjust(s);
      }
      frame.addEventListener('focus',()=>{if(!page.step)select(s);});
      frame.addEventListener('pointerdown',e=>{
        if(page.step||drag||e.button!==0||!e.isPrimary)return;
        e.preventDefault();frame.focus({preventScroll:true});
        select(s);frame.setPointerCapture(e.pointerId);drag={id:e.pointerId,el:frame};
        point(e);
      });
      frame.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)point(e);});
      frame.addEventListener('pointerup',e=>{
        if(e.pointerId!==drag?.id)return;
        point(e);tell(locate(s));stopDrag();
      });
      for(const name of ['pointercancel','lostpointercapture'])frame.addEventListener(name,stopDrag);
      frame.addEventListener('click',e=>{
        if(page.step||e.detail!==0)return;
        select(s);tell(locate(s));save();
      });
      frame.addEventListener('keydown',e=>{
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!delta||page.step)return;
        e.preventDefault();select(s);step(...delta);
      });
      return {frame,tag,lens,zoom};
    }
    function check(){
      stopDrag();
      const targets=[nearest(0),nearest(1)];
      targets.forEach((t,s)=>glasses[s].frame.dataset.hit=String(t.hit));
      const retry=order().find(s=>!targets[s].hit);
      if(retry!==undefined){
        select(retry);save();
        const one=targets[1-retry].hit?'한 곳은 맞았어요. ':'';
        tell(one+card(retry)+' 렌즈를 '+targets[retry].cue+'으로 옮겨 봐요.',true);
        glasses[retry].frame.focus({preventScroll:true});return;
      }
      page.found=targets.map(t=>t.index);
      page.points=targets.map((t,s)=>normalize(spots[topic][s][t.index],s));
      page.step=1;render(true);
    }
    function hint(){
      const s=page.side,t=nearest(s);
      tell(t.hit?card(s)+' 눈가가 보여요. 다른 사진도 확인해요.':
        card(s)+'에서 '+t.cue+'으로 옮겨요. '+(topic?'머리수건을 찾아요.':s?'머리카락이 곱슬해요.':'가운데 아이 둘 중 한 명을 찾아요.'));
    }
    function explore(){
      task.textContent=topic?'두 사진에서 머리수건을 쓴 여인의 눈을 짚어요.':'사진마다 아이 한 명의 눈을 짚어요.';
      for(const s of order()){
        const {frame}=glasses[s];
        frame.setAttribute('aria-label',card(s)+' 렌즈');
        views.append(frame);adjust(s);
      }
      select(page.side);
      const arrows=[['←','왼쪽',-1,0],['↑','위쪽',0,-1],['↓','아래쪽',0,1],['→','오른쪽',1,0]];
      arrows.forEach(([icon,name,dx,dy])=>{
        const key=button(icon,()=>step(dx,dy),'dn-nudge');
        key.setAttribute('aria-label','렌즈 '+name+'으로');action.append(key);
      });
      tell('사진을 짚거나 선택한 렌즈를 방향키로 움직여요.');
      panel.append(button('실마리',hint),button('눈높이 맞추기',check,'dn-go'));
    }
    function showPair(){
      views.append(prints(photo,topic,page.found,order()));
      const originals=el('div',{class:'dn-originals'});
      order().forEach(s=>{
        const img=photo(places[s],descriptions[s]);
        const aim=spots[topic][s][page.found[s]];
        const ring=el('span',{'aria-hidden':'true',style:'left:'+aim.x/W*100+'%;top:'+aim.y/H*100+'%'});
        originals.append(el('div',{},img,ring));
      });
      views.append(originals);
    }
    function redo(){
      page.step=0;page.found=null;
      page.flipped=!page.flipped;
      page.side=order()[0];page.points=defaults.map(point=>({...point}));render(true);
    }
    function choose(index){
      const correct=page.step===1?order().indexOf(topic===0?1:0):topic;
      if(index!==correct){
        [...action.children].forEach((b,j)=>b.dataset.retry=String(index===j));
        const clue=topic?'머리를 기댄 여인 곁에 벽이 있나요?':'턱과 코가 향한 쪽을 견줘요.';
        tell(page.step===1?clue:'두루마리에서 사람의 자세와 거처의 빛 중 어느 쪽을 말하는지 찾아봐요.',true);
        return;
      }
      if(++page.step===3)page.kept=page.found.slice();
      render(true);
    }
    function compare(){
      showPair();
      const read=button('출 10:23 읽기',()=>openBook('10:23'));
      if(page.step===3){
        task.textContent=subjects[topic]+'의 눈높이 · 일지에 남겼어요.';
        tell(topic?'거처에 빛이 있었다는 것은 말씀에서도 확인해요.':'아이의 시선과 자세는 이 그림에서 살핀 모습이에요.');
        const other=button(pages[1-topic].kept?'다른 기록 보기':'다음 관찰',()=>{
          const tab=tabs[1-topic];tab.click();tab.focus();
        },'dn-go');
        action.append(other);
        panel.append(read,button('다시 맞추기',redo));
        return;
      }
      if(page.step===1){
        task.textContent=topic?'벽에 기댄 여인은 어느 사진에 있나요?':'고개를 든 아이는 어느 사진에 있나요?';
        tell('두 눈의 높이를 맞췄어요. 얼굴이 향한 쪽을 견줘요.');
        action.append(...cardNames.map((name,i)=>button(name,()=>choose(i))));
        panel.append(button('다시 맞추기',redo));
      }else{
        task.textContent=topic?'이스라엘 자손의 거처에 빛이 있었다는 건 어디에서 확인할 수 있나요?':
          '아이가 고개를 들고 여인을 본다는 건 어디에서 확인할 수 있나요?';
        tell('그림 속 표현과 말씀에 나오는 일을 구별해요.');
        action.append(button('그림에서만',()=>choose(0)),button('본문에서도',()=>choose(1)));
        panel.append(read);
      }
    }
    function render(focus=false){
      markTabs();save();
      views.replaceChildren();action.replaceChildren();panel.replaceChildren();
      dlg.dataset.step=String(page.step);
      if(page.step===0)explore();else compare();
      dlg.scrollTop=0;
      if(focus)task.focus({preventScroll:true});
    }
    dlg.addEventListener('keydown',e=>e.stopPropagation());
    // close 이벤트는 다음 화면 갱신까지 늦어지기도 한다. 입력이 끝날 때 바로 일지를 복원한다.
    let closed=false;
    function finish(){
      if(closed)return;
      closed=true;stopDrag();
      if(dlg.open)dlg.close();
      dlg.remove();refresh();
      if(trigger.isConnected){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest'});}
    }
    dlg.addEventListener('cancel',e=>{e.preventDefault();finish();});
    dlg.addEventListener('close',finish,{once:true});
    render();
    if(openMediaDialog)openMediaDialog(dlg);else dlg.showModal();
    if(!page.step)glasses.forEach((g,i)=>adjust(i));
  }
  app.darknessNotebook={eligible,notebook};
})();
