/* 탐험대의 관찰경을 움직여 그림의 세 부분을 수첩에 찍는다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const clues=[
    {id:'tablets',name:'두 돌판',x:34.6,y:43,rx:6.2,ry:11,ref:'34:29',cue:'wild-calf-return'},
    {id:'face',name:'모세의 얼굴',x:30,y:26,rx:5.1,ry:9.3,ref:'34:29',cue:'wild-tents'},
    {id:'people',name:'산 아래 백성',x:75.2,y:54.5,rx:10.6,ry:14,ref:'34:30',cue:'wild-sinai-witness'}
  ];
  const verses=/* 개역성경 KorRV · BO.wildScripture.revision */ {
    "34:28": "모세가 여호와와 함께 사십 일 사십 야를 거기 있으면서 떡도 먹지 아니하였고 물도 마시지 아니하였으며 여호와께서는 언약의 말씀 곧 십계를 그 판들에 기록하셨더라",
    "34:29": "모세가 그 증거의 두 판을 자기 손에 들고 시내산에서 내려오니 그 산에서 내려올 때에 모세는 자기가 여호와와 말씀하였음을 인하여 얼굴 꺼풀에 광채가 나나 깨닫지 못하였더라",
    "34:30": "아론과 온 이스라엘 자손이 모세를 볼 때에 모세의 얼굴 꺼풀에 광채 남을 보고 그에게 가까이 하기를 두려워하더니"
};
  function button(label,action,cls) {
    return el('button',{type:'button',class:cls,on:{click:action}},label);
  }
  function open(saved,leave,returnLabel) {
    const score=BO.sceneMusic.create(), sound=BO.wildFeel.audio();
    const marks=new Set(Array.isArray(saved.marks)?saved.marks.filter(id=>clues.some(c=>c.id===id)):[]);
    let x=Number.isFinite(saved.x)?saved.x:51, y=Number.isFinite(saved.y)?saved.y:48;
    let active, pointer=null, closed=false, lastRole='';
    const art=el('canvas',{'aria-hidden':'true'}), lens=el('canvas',{'aria-hidden':'true',width:220,height:220,class:'ts-lens'});
    const picture=el('div',{class:'ts-picture',role:'group',tabindex:'0','aria-label':'그림 관찰경. 그림을 누르거나 방향키로 렌즈를 움직여요.'},art,lens);
    const status=el('p',{class:'ts-status',role:'status'}), count=el('strong',{class:'ts-count'});
    const role=el('div',{class:'ts-role'}), roleName=el('strong',{});
    const capture=button('이곳 수첩에 찍기',stamp,'ts-capture');
    const seal=button('',()=>scroll(active?.ref || '34:28'),'ts-seal');
    const locations=el('div',{class:'ts-locations',role:'group','aria-label':'관찰경을 옮길 곳'});
    const controls=clues.map(clue=>{
      const b=button(clue.name,()=>{aim(clue.x,clue.y);savePosition();},'ts-location');
      locations.append(b);return b;
    });
    const photos=el('section',{class:'ts-memory','aria-label':'온우와 맞춘 세 장의 확대 기록'});
    function develop(){
      photos.hidden=marks.size===0;
      photos.replaceChildren(el('strong',{},'온우의 관찰 순서 · '+marks.size+' / 3'));
      const order=el('div',{class:'ts-memory-strip'});
      for(const id of marks){
        const c=clues.find(item=>item.id===id);
        const view=button('',()=>{
          aim(c.x,c.y);savePosition();picture.focus({preventScroll:true});
          picture.scrollIntoView({block:'nearest'});
          status.textContent=c.name+'을 다시 살펴봐요. 출 '+c.ref+'에서 확인할 수 있어요.';
        },'ts-memory-card');
        const crop=el('canvas',{width:180,height:158,'aria-hidden':'true'});
        crop.getContext('2d')?.drawImage(art,c.x*art.width/100-80,c.y*art.height/100-70,160,140,0,0,180,158);
        view.setAttribute('aria-label',c.name+' 사진 다시 보기');
        const description={tablets:'손에 들린 두 판',face:'빛나는 얼굴',people:'산 아래 사람들'}[id];
        view.append(crop,el('span',{},description),el('small',{},'출 '+c.ref));order.append(view);
      }
      photos.append(order);
    }
    const close=button(returnLabel,()=>dialog.close(),'ts-back');
    const dialog=el('dialog',{class:'ts-dialog','aria-labelledby':'ts-title'},
      el('article',{class:'ts-page'},
        el('nav',{class:'ts-nav'},close,score.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 34:28–30'),
          el('h1',{id:'ts-title'},'두 돌판을 들고 내려오는 모세')),
        el('p',{class:'ts-lead'},'그림 위를 손가락으로 밀어 보세요. 렌즈가 금빛이 되면 그 자리를 수첩에 찍을 수 있어요.'),
        el('figure',{class:'ts-frame'},picture,el('figcaption',{},el('span',{},'탐험대가 그린 관찰 그림'),count)),
        locations, el('div',{class:'ts-help'},role,el('div',{},roleName,status)), el('div',{class:'ts-actions'},capture,seal),photos));
    function savePosition(){saved.x=x;saved.y=y;app.save();}
    function aim(nextX,nextY) {
      x=Math.max(0,Math.min(100,nextX));y=Math.max(0,Math.min(100,nextY));
      const spot=clues.find(c=>((x-c.x)/c.rx)**2+((y-c.y)/c.ry)**2<=1);
      const sourceX=art.width*x/100,sourceY=art.height*y/100;
      lens.style.left=x+'%';lens.style.top=y+'%';
      const ctx=lens.getContext('2d');
      ctx.fillStyle='#c9b799';ctx.fillRect(0,0,220,220);
      ctx.drawImage(art,sourceX-60,sourceY-60,120,120,0,0,220,220);
      picture.dataset.spot=spot?.id||'';
      capture.disabled=!spot || marks.has(spot.id);
      capture.textContent=spot ? spot.name+(marks.has(spot.id)?' · 기록함':' 수첩에 찍기') : '그림에서 단서 찾기';
      controls.forEach((b,i)=>{
        const c=clues[i];b.setAttribute('aria-pressed',String(c===spot));
        b.textContent=(marks.has(c.id)?'✓ ':'')+c.name;
      });
      count.textContent='내 관찰 '+marks.size+' / 3';
      const remaining=clues.find(c=>!marks.has(c.id));
      let helper='choeon', label='최온 · 단서 찾기', message='다음에 찾을 곳 · '+(remaining?.name || '');
      if(spot && !marks.has(spot.id)) {
        helper='hyu';label='휴 · 관찰경';message='초점이 맞았어요. 수첩에 찍어 보세요.';
      } else if(!remaining) {
        helper='onwoo';label='온우 · 말씀 대조';message='세 곳을 기록했어요. 말씀에서 모세와 백성의 모습을 확인해요.';
      }
      if(helper!==lastRole){
        role.replaceChildren(BO.wildFeel.portrait(helper,helper==='choeon'?'neutral':'smile'));
        roleName.textContent=label;lastRole=helper;
      }
      if(status.textContent!==message)status.textContent=message;
      seal.textContent='말씀 펼치기 · 출 '+(spot?.ref || '34:28');
      score.setCue(spot?.cue || 'wild-calf-return',.16);
      active=spot;
    }
    function stamp() {
      if(!active||marks.has(active.id))return;
      marks.add(active.id);saved.marks=Array.from(marks);savePosition();
      if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false)sound.play('shutter');
      develop();aim(x,y);seal.focus({preventScroll:true});
    }
    // 관찰경을 민 직후 일부 터치 브라우저가 다음 탭의 click을 생략한다.
    // 스크롤로 취소된 탭이나 단추 밖에서 손을 뗀 경우는 기록하지 않는다.
    capture.addEventListener('pointerup',e=>{
      if(e.isPrimary && e.pointerType==='touch' && !capture.disabled &&
         capture.contains(document.elementFromPoint(e.clientX,e.clientY)))stamp();
    });
    function scroll(ref) {
      saved.reading=ref;app.save();
      score.setPaused(true);sound.stop();
      // 브라우저가 닫기 뒤에 복귀시킬 실제 인장 단추.
      seal.focus({preventScroll:true});
      app.openFieldScroll('34:28–30',verses,ref,()=>{
        delete saved.reading;app.save();score.setPaused(false);
      });
    }
    function place(e) {
      const box=picture.getBoundingClientRect();
      aim((e.clientX-box.left)*100/box.width,(e.clientY-box.top)*100/box.height);
    }
    picture.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      pointer=e.pointerId;picture.setPointerCapture(pointer);place(e);savePosition();
    });
    picture.addEventListener('pointermove',e=>{if(e.pointerId===pointer)place(e);});
    picture.addEventListener('lostpointercapture',()=>{pointer=null;savePosition();});
    picture.addEventListener('keydown',e=>{
      const offset={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}[e.key];
      if(offset){e.preventDefault();aim(x+offset[0],y+offset[1]);savePosition();}
      else if(e.key==='Enter'||e.key===' '){e.preventDefault();stamp();}
    });
    dialog.addEventListener('close',()=>{
      closed=true;score.close();sound.stop();delete saved.reading;dialog.remove();leave();
    },{once:true});
    for (const event of ['pointerdown','keydown','click']) dialog.addEventListener(event,score.gesture,true);
    document.body.append(dialog);dialog.showModal();BO.tabletArt.draw(art);aim(x,y);develop();
    const landscape=new Image();
    landscape.onload=()=>{if(!closed){BO.tabletArt.draw(art,landscape);aim(x,y);develop();}};
    landscape.src=BO.sinaiImages?.arrival || 'assets/sinai/arrival.webp';
    if(Object.hasOwn(verses,saved.reading))scroll(saved.reading);
  }
  BO.tabletStudy={open};
})();
