// 구름 기둥과 불 기둥의 같은 지형을 찾아보는 탐험대 놀이.
// 두 장의 원래 사진·도장, 말씀 인장, 다음 사건은 건드리지 않는다.
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const points=[
    {x:57,y:82,label:'가까운 발자국',hint:'가까운 발자국을 짚어 봐요.'},
    {x:67,y:56,label:'사람들 사이',hint:'사람들 사이를 짚어 봐요.'},
    {x:45,y:42,label:'굽은 길',hint:'굽은 길을 짚어 봐요.'},
    {x:60,y:31,label:'불빛 아래',hint:'불빛 아래를 짚어 봐요.'}
  ];
  const orders=[[0,3],[0,2,3],[0,1,2,3]];
  const actors=['choeon','hyu','onwoo'];

  function attach(landscape,muted,photos){
    const k=app.state.tier==='t1'?0:app.state.tier==='t3'?2:1;
    const order=orders[k], n=order.length;
    const saved=()=>app.state.pillarTrail?.[k];
    const done=()=>saved()?.done===true;
    const enter=app.tapAfterDrag(el('button',{type:'button',class:'pillar-action pt-enter',hidden:true}));
    const refresh=()=>{enter.textContent='세 친구의 밤길'+(done()?' ✓':'');};
    let active;
    refresh();
    enter.addEventListener('click',()=>{
      if(active||photos.some(v=>v===null))return;
      const sig=photos.join('-'),old=saved(),max=k+2;
      // 높은 연령은 어느 높이에서 찍었는지에 따라 기준 산등성이도 달라진다.
      const level=k===0?0:(photos[0]+k*photos[1])%(2*k+1)-k;
      const units=k===0?7:5;
      const fits=old?.sig===sig,steps=Number.isInteger(old?.steps)?old.steps:-1;
      let amount=fits&&Number.isInteger(old.shift)&&Math.abs(old.shift)<=max?old.shift:
        (photos[0]>photos[1]?-1:1)*(k+1);
      let progress=fits&&steps>=0&&steps<=n&&amount===level?steps:-1;
      let missed=0,contact=null;
      const beat=BO.redSeaPlay.instrument();
      const sound=()=>{if(!muted()&&window.OnyouCampaign?.sound()!==false)beat.hit('step');};
      const save=()=>{
        if(!Array.isArray(app.state.pillarTrail))app.state.pillarTrail=[];
        app.state.pillarTrail[k]={sig,shift:amount,steps:progress,done:done()||progress===n};
        app.save();refresh();
      };
      const root=active=el('dialog',{class:'pt-dialog','aria-labelledby':'pt-title'});
      const button=(label,fn,cls)=>app.tapAfterDrag(el('button',{type:'button',class:'pt-'+cls,on:{click:fn}},label));
      const close=button('비교선으로',()=>root.close(),'close');
      const top=el('header',{},el('div',{},el('small',{},'『탐험대 이야기』 · 출 13:21–22'),
        el('h2',{id:'pt-title'},'세 친구의 밤길')),close);
      const stage=el('div',{class:'pt-stage'});
      const night=el('img',{src:landscape(true,true),draggable:'false',alt:'장막 사이로 굽어 올라가 불빛에 닿는 길'});
      night.style.setProperty('--rise',(-level*units)+'%');
      const day=el('img',{src:landscape(false,true),draggable:'false',alt:'같은 광야 길의 낮 풍경'});
      const split=el('div',{class:'pt-cut'},day);
      const sand=el('div',{class:'pt-sand','aria-hidden':'true'});
      const crew=actors.map(id=>el('span',{class:'pt-friend'},app.pic(id+'-full','','')));
      const hint=el('p',{class:'pt-hint',role:'status'});
      const guide=el('p',{class:'pt-guide'});
      const range=el('input',{type:'range',min:-max,max,step:1,'aria-label':'낮 사진 높이'});
      const up=button('위로',()=>shift(amount+1),'up');
      const down=button('아래로',()=>shift(amount-1),'down');
      const fine=el('div',{class:'pt-bar'},down,range,up);
      const next=button('포개기',fit,'fit');
      const retry=button('다시 맞추기',reset,'reset');
      const panel=el('section',{},guide,hint,fine,next,retry);
      const flag=el('div',{class:'pt-ridge','aria-hidden':'true'});
      const keys=points.map(({x,y,label},i)=>{
        const hit=button('',()=>choose(i,x,y),'point');
        hit.setAttribute('aria-label',label);
        hit.style.left=x+'%';hit.style.top=y+'%';
        return hit;
      });
      stage.append(night,split,sand,flag,...keys,...crew);
      root.append(top,stage,panel);
      function shift(value){
        amount=Math.max(-max,Math.min(max,Math.round(value)));
        range.value=amount;
        const text=amount===0?'가운데 눈금':(amount>0?'위로 ':'아래로 ')+Math.abs(amount)+'칸';
        const side=amount===level?'산등성이가 이어짐':amount>level?'낮 사진의 산이 높음':'낮 사진의 산이 낮음';
        range.setAttribute('aria-valuetext',text+' · '+side);
        day.style.setProperty('--lift',(-amount*units)+'%');
        up.disabled=amount===max;down.disabled=amount===-max;
        if(k===0||missed>=2)hint.textContent=amount===level?'산등성이가 이어졌어요. 포개 보세요.':
          '왼쪽 낮 사진을 조금 '+(amount>level?'아래로':'위로')+' 옮겨 봐요.';
        else hint.textContent='왼쪽 사진을 밀어 두 산등성이를 이어요.';
        if(progress<0&&(saved()?.sig!==sig||saved()?.shift!==amount||saved()?.steps!==-1))save();
      }
      function showRidge(){
        stage.classList.remove('pt-walking','pt-together');
        split.hidden=fine.hidden=next.hidden=flag.hidden=false;
        retry.hidden=true;
        for(const x of [...keys,...crew])x.hidden=true;
        sand.replaceChildren();
        guide.textContent='최온이 멈춰 섰어요. 낮에 본 길이 맞을까요?';
        shift(amount);
      }
      function reset(){
        progress=-1;missed=0;amount=amount>=0?-(1+k):1+k;
        showRidge();range.focus({preventScroll:true});
      }
      function fit(){
        if(progress!==-1)return;
        if(amount!==level){
          missed++;
          hint.textContent=missed<2?'맞닿은 산이 계단처럼 보여요. 다시 살펴봐요.':
            '낮 사진을 조금 '+(amount>level?'내려':'올려')+' 보세요.';
          range.focus({preventScroll:true});return;
        }
        progress=0;missed=0;save();sound();walk();
        stage.focus({preventScroll:true});
      }
      function guidePath(){
        if(progress===n)return;
        const target=order[progress];
        hint.textContent=k===0||missed>=2?points[target].hint:
          progress?'발자국에서 이어지는 길을 짚어요.':'먼저 바로 앞의 발자국을 찾아요.';
        keys.forEach((x,i)=>x.classList.toggle('pt-help',(k===0||missed>=2)&&i===target));
      }
      function feet(from,to,wrong){
        const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)||1;
        const count=Math.max(2,Math.round(d/4));
        const group=el('span',{class:'pt-prints'+(wrong?' pt-wrong':'')});
        for(let j=1;j<=count;j++){
          const step=el('i'),part=j/count,w=j%2?-1:1;
          step.style.left=(from.x+dx*part+dy*w/d*1.35)+'%';
          step.style.top=(from.y+dy*part-dx*w/d*1.35)+'%';
          step.style.transform='rotate('+Math.atan2(dx,-dy)+'rad) scale('+(1-part*.25)+')';
          group.append(step);
        }
        sand.append(group);
      }
      const start={x:47,y:96};
      function walk(){
        const end=progress===n;
        stage.classList.add('pt-walking');
        stage.classList.toggle('pt-together',end);
        stage.tabIndex=0;
        stage.setAttribute('role','group');stage.setAttribute('aria-label','불빛에 이르는 길');
        split.hidden=fine.hidden=next.hidden=flag.hidden=true;
        retry.hidden=!end;
        keys.forEach(b=>{b.hidden=end;b.classList.remove('pt-help');});
        sand.replaceChildren();
        let from=start;
        for(const i of order.slice(0,progress)){feet(from,points[i],false);from=points[i];}
        crew.forEach((friend,i)=>{
          friend.hidden=false;
          const lead=order[progress-1-i];
          const pos=lead===undefined?[{x:74,y:74},{x:27,y:90},{x:39,y:89}][i]:points[lead];
          friend.style.left=(end?58+(i-1)*10:pos.x)+'%';
          friend.style.top=(end?44+Math.abs(i-1)*2:pos.y)+'%';
          friend.style.width=(end?12:Math.max(8,pos.y*.175))+'%';
        });
        if(end){
          guide.textContent='최온과 휴, 온우가 만났어요.';
          hint.textContent='낮의 구름 기둥과 밤의 불 기둥이 백성 앞을 떠나지 않았어요.';
          retry.focus({preventScroll:true});
        }else{
          guide.textContent='불빛을 따라 셋이 만나요. '+progress+' / '+n;
          guidePath();
        }
      }
      function choose(i,x,y){
        if(progress<0||progress>=n)return;
        sand.querySelector('.pt-wrong')?.remove();
        if(i!==order[progress]){
          missed++;
          const from=progress===0?start:points[order[progress-1]];
          feet(from,{x,y},true);
          if(missed<2)hint.textContent=i<0?'발자국이 갈라졌어요. 모래길을 살펴봐요.':
            progress?'지나온 발자국에서 한 걸음씩 이어요.':'발밑에서 출발해요.';
          else guidePath();
          return;
        }
        sound();progress++;missed=0;save();walk();
      }
      range.addEventListener('input',()=>shift(+range.value));
      stage.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||progress>=0)return;
        contact={id:e.pointerId,y:e.clientY,start:amount};stage.setPointerCapture(e.pointerId);
      });
      stage.addEventListener('pointermove',e=>{
        if(contact?.id!==e.pointerId||progress>=0)return;
        const delta=(contact.y-e.clientY)*100/stage.clientHeight;
        if(Math.round(contact.start+delta/units)!==amount)shift(contact.start+delta/units);
      });
      const release=e=>{if(contact?.id===e.pointerId)contact=null;};
      for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,release);
      stage.addEventListener('click',e=>{
        if(progress<0||progress>=n||e.target.closest('button'))return;
        const r=stage.getBoundingClientRect();
        choose(-1,100*(e.clientX-r.left)/r.width,100*(e.clientY-r.top)/r.height);
      });
      root.addEventListener('close',()=>{
        active=null;beat.close();root.remove();
        if(enter.isConnected)enter.focus({preventScroll:true});
      },{once:true});
      document.body.append(root);root.showModal();
      if(progress===-1){showRidge();range.focus({preventScroll:true});}
      else {walk();if(progress<n)stage.focus({preventScroll:true});}
    });
    return {enter,close(){active?.close();}};
  }
  BO.pillarTrail={attach};
})();
