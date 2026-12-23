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
    // 사진이 추가되며 단추가 움직인다. 한 번의 터치가 아래 말씀 인장으로 이어지지 않게 한다.
    const capture=app.tapAfterDrag(button('이곳 수첩에 찍기',stamp,'ts-capture'));
    const seal=button('',()=>scroll(active?.ref || '34:28'),'ts-seal');
    const locations=el('div',{class:'ts-locations',role:'group','aria-label':'관찰경을 옮길 곳'});
    const controls=clues.map(clue=>{
      const b=button(clue.name,()=>{aim(clue.x,clue.y);savePosition();},'ts-location');
      locations.append(b);return b;
    });
    const photos=el('section',{class:'ts-memory','aria-label':'온우와 맞춘 세 장의 확대 기록'});
    // 세 사진을 직접 찍고, 온우의 질문에 해당하는 칸에만 붙인다.
    const prompts=[
      ['모세의 손에 무엇이 있나요?','손에 든 것을 찾아요.'],
      ['어디에서 빛이 났나요?','모세의 얼굴을 살펴봐요.'],
      ['누가 모세를 바라보았나요?','산 아래에 서 있는 사람들을 찾아요.']
    ];
    const fields=new Set(Array.isArray(saved.fields)?saved.fields.filter(id=>marks.has(id)):[]);
    const write=button('',openPage,'ts-write');
    const follow=button('백성의 눈길 따라가기',watch,'ts-follow');
    const path=el('canvas',{class:'ts-sightline',width:1000,height:550,'aria-hidden':'true'});
    picture.insertBefore(path,lens);
    function writeLabel(){
      write.textContent='온우의 빈칸 · '+fields.size+' / 3';
      follow.hidden=!marks.has('people');
      if(marks.size===3)status.textContent=photoHint();
      cue();
    }
    // 8~10세는 지금 할 일 하나만 금빛이다 (exodus-trail.css). 아이 흉내 33판은 사진을 찍기 전에 옅은 금빛 '온우의 빈칸'부터 열어
    // 빈칸의 ＋만 거듭 눌렀다 (사진을 먼저 골라야 붙는다). 세 사진을 잇기까지 170초를 맴돌다 멈췄다.
    // 렌즈가 아직 안 찍은 단서에 있으면 '수첩에 찍기', 아니면 다음에 찾을 곳 (말풍선의 '다음에 찾을 곳'과 같은 곳),
    // 세 장을 다 찍으면 '온우의 빈칸'. 빈칸 창은 sheetCue가 맡는다.
    // 34판은 세 칸을 다 채운 뒤 금빛이 없어 사진 칸과 '백성의 눈길 따라가기'만 거듭 누르다 멈췄다. 다 마치면 나가는 단추가 금빛이다.
    const young=app.state.tier==='t1';
    function cue(){
      if(!young)return;
      const remaining=clues.find(c=>!marks.has(c.id));
      const todo=active&&!marks.has(active.id)?'capture':remaining?'find':fields.size<3?'write':'leave';
      if(todo)dialog.dataset.todo=todo;else delete dialog.dataset.todo;
      controls.forEach((b,i)=>b.toggleAttribute('data-todo',todo==='find'&&clues[i]===remaining));
      close.toggleAttribute('data-todo',todo==='leave');
    }
    function photoHint(){
      if(fields.size===3)return '세 장을 이었어요. 말씀에서 다시 확인해요.';
      if(fields.size)return '온우의 빈칸에 남은 사진 '+(3-fields.size)+'장을 붙여 봐요.';
      return '사진 세 장을 찍었어요. 온우의 빈칸에 사진을 붙여 봐요.';
    }
    // 새로고침으로 세 대화창을 함께 복원해도 Esc 한 번에 한 장만 닫는다.
    function closeLayer(event){
      if(event.key!=='Escape'||event.defaultPrevented)return;
      event.preventDefault();
      if(!event.repeat)event.currentTarget.close();
    }
    function crop(c){
      const small=el('canvas',{width:180,height:158,'aria-hidden':'true'});
      small.getContext('2d')?.drawImage(art,c.x*art.width/100-80,c.y*art.height/100-70,160,140,0,0,180,158);
      return small;
    }
    function watch(){
      aim(clues[1].x,clues[1].y);savePosition();
      picture.focus({preventScroll:true});picture.scrollIntoView({block:'nearest'});
      status.textContent='산 아래 백성이 바라보는 쪽에 모세의 얼굴이 보여요.';
      const g=path.getContext('2d');
      g.beginPath();g.moveTo(755,301);g.quadraticCurveTo(541,128,322,144);
      g.lineWidth=9;g.strokeStyle='#453222';g.stroke();
      g.lineWidth=5;g.strokeStyle='#ffe692';g.setLineDash([16,9]);g.stroke();g.setLineDash([]);
      if(path.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        path.animate([{clipPath:'inset(0 0 0 76%)'},{clipPath:'inset(0 0 0 0)'}],{duration:880,easing:'ease-out'});
    }
    function openPage(){
      saved.writing=true;app.save();
      const page=el('dialog',{class:'ts-sheet','aria-labelledby':'ts-sheet-heading'});
      const back=button('관찰경으로',()=>page.close(),'ts-back');
      const header=el('header',{},el('h2',{id:'ts-sheet-heading'},'온우의 빈칸'),back);
      const text=el('p',{class:'ts-result',role:'status'});
      const bank=el('div',{class:'ts-bank',role:'group','aria-label':'내가 찍은 사진'});
      const places=el('div',{class:'ts-blanks',role:'group','aria-label':'사진을 붙일 자리'});
      const link=button('',covenant,'ts-seal');
      const retry=button('같은 사진 다시 잇기',()=>{fields.clear();commit();draw();focusNext();},'ts-seal');
      let drag,selected=-1;
      function mark(){
        const verse=app.state.exodusTrail?.covenantVerse;
        link.textContent=verse&&/^24:[3-8]$/.test(verse)?'언약 책갈피 · 출 '+verse:
          app.state.exodusTrail?.covenantVisited?'언약 두루마리 다시 보기':'앞선 기록 · 언약 두루마리';
      }
      function covenant(){
        saved.covenantOpen=true;app.save();sound.stop();score.setPaused(true);
        link.focus();
        app.exodusTrail.readCovenant(()=>{delete saved.covenantOpen;app.save();score.setPaused(false);mark();});
      }
      function choose(i){
        selected=i;
        for(const b of bank.children)b.setAttribute('aria-pressed',String(b.dataset.clue===clues[i].id));
        text.textContent=clues[i].name+' 사진을 놓을 칸을 짚어요.';
        sheetCue();
      }
      // 8~10세 빈칸 창: 고를 사진 (없으면 맨 앞의 '찍으러 가기'), 사진을 고르면 그 사진의 빈칸이 금빛이다.
      // 세 칸을 다 채우면 '관찰경으로' (34판은 '같은 사진 다시 잇기'로 다 붙인 사진을 세 번 떼어 냈다).
      function sheetCue(){
        if(!young)return;
        const pieces=Array.from(bank.children),own=pieces.find(b=>!b.disabled&&marks.has(b.dataset.clue));
        const go=pieces.find(b=>!marks.has(b.dataset.clue));
        const todo=fields.size===3?'back':selected>=0?'place':own?'pick':go?'go':'';
        if(todo)page.dataset.todo=todo;else delete page.dataset.todo;
        for(const b of pieces)b.toggleAttribute('data-todo',todo==='pick'?b===own:todo==='go'&&b===go);
        Array.from(places.children).forEach((b,i)=>b.toggleAttribute('data-todo',todo==='place'&&i===selected));
        back.toggleAttribute('data-todo',todo==='back');
      }
      function commit(){
        saved.fields=Array.from(fields);writeLabel();app.save();
      }
      function focusNext(){
        // 맨 위의 사진이 고정 머리글 밑에 숨지 않게 한다. 완료 후에는 재시작보다 말씀을 먼저 읽는다.
        const next=bank.querySelector('button:not(:disabled)');
        if(!next){link.focus();return;}
        next.focus({preventScroll:true});
        if(next.matches(':focus-visible'))page.scrollTop=0;
      }
      function fill(i){
        if(selected<0){text.textContent='위에서 사진을 먼저 고르세요.';return;}
        if(i!==selected){
          text.textContent='이 칸은 다른 사진이에요. '+prompts[i][1]+' 출 '+clues[i].ref;
          return;
        }
        fields.add(clues[i].id);commit();draw();
        if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false)sound.play('found');
        if(fields.size<3)text.textContent=clues[i].name+' 사진을 붙였어요. '+(fields.size===marks.size?'관찰경에서 다음 사진을 찍어 봐요.':'남은 사진도 이어 봐요.');
        focusNext();
      }
      function dropTarget(e){
        const node=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ts-blank:not(:disabled)');
        const index=Array.from(places.children).indexOf(node);
        for(const child of places.children)child.classList.toggle('ts-hover',child===node);
        return index;
      }
      function clearDrag(){
        drag?.ghost?.remove();drag=null;
        for(const child of places.children)child.classList.remove('ts-hover');
      }
      function prepare(photo,c,i){
        let moved=false;
        photo.addEventListener('pointerdown',e=>{
          if(!e.isPrimary||e.button!==0||photo.disabled)return;
          moved=false;drag={x:e.clientX,y:e.clientY,id:e.pointerId};photo.setPointerCapture(e.pointerId);
        });
        photo.addEventListener('pointermove',e=>{
          if(e.pointerId!==drag?.id||(!moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7))return;
          if(!moved){
            moved=true;choose(i);drag.ghost=crop(c);drag.ghost.className='ts-drag';page.append(drag.ghost);
          }
          drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';dropTarget(e);
        });
        photo.addEventListener('pointerup',e=>{
          if(e.pointerId!==drag?.id||!moved)return;
          const target=dropTarget(e);clearDrag();
          if(target>=0)fill(target);else text.textContent='사진을 놓을 자리를 짚어도 돼요.';
        });
        photo.addEventListener('lostpointercapture',clearDrag);
        photo.addEventListener('click',e=>{if(moved&&e.detail)e.stopImmediatePropagation();moved=false;},true);
      }
      function draw(){
        selected=-1;bank.replaceChildren();places.replaceChildren();
        for(const [i,c] of clues.entries()){
          const own=marks.has(c.id),filled=fields.has(c.id);
          const photo=button('',()=>{
            if(!own){page.close();aim(c.x,c.y);savePosition();return;}
            choose(i);
          },'ts-piece');
          photo.dataset.clue=c.id;photo.disabled=filled;
          if(own){
            photo.append(crop(c),el('span',{},c.name));
            photo.setAttribute('aria-label',c.name+' 사진 고르기');prepare(photo,c,i);
          }else photo.append(el('span',{},c.name+' 찍으러 가기'));
          const slot=app.tapAfterDrag(button('',()=>fill(i),'ts-blank'));
          slot.setAttribute('aria-label',prompts[i][0]+(filled?' · '+c.name:' · 빈칸'));
          slot.append(filled?crop(c):el('span',{'aria-hidden':'true'},'＋'),el('span',{},prompts[i][0],el('small',{},'출 '+c.ref)));
          slot.disabled=filled;places.append(slot);bank.append(photo);
        }
        // 사진은 촬영 순서로 보존하고 질문은 내용 순서로 둔다.
        const cards=Array.from(bank.children);
        for(const id of marks)bank.append(cards.find(card=>card.dataset.clue===id));
        for(const card of cards)if(!marks.has(card.dataset.clue))bank.append(card);
        const done=fields.size===3;retry.hidden=!done;bank.hidden=done;
        text.textContent=done?'온우 · 사진 세 장을 이어 붙였어! 손과 얼굴, 그 모습을 본 사람들을 살펴보자.':
          '찍은 사진을 빈칸으로 끌거나 사진과 빈칸을 차례로 짚어요.';
        mark();sheetCue();
      }
      page.append(header,bank,text,places,el('footer',{},link,retry));draw();
      page.addEventListener('keydown',closeLayer);
      page.addEventListener('close',()=>{
        delete saved.writing;delete saved.covenantOpen;app.save();page.remove();
        write.focus();
      },{once:true});
      dialog.append(page);page.showModal();
      if(saved.covenantOpen)covenant();
    }
    function develop(){
      writeLabel();photos.hidden=marks.size===0;
      photos.replaceChildren(el('strong',{},'온우의 관찰 순서 · '+marks.size+' / 3'));
      const order=el('div',{class:'ts-memory-strip'});
      for(const id of marks){
        const c=clues.find(item=>item.id===id);
        const view=button('',()=>{
          aim(c.x,c.y);savePosition();picture.focus({preventScroll:true});
          picture.scrollIntoView({block:'nearest'});
          status.textContent=c.name+'을 다시 살펴봐요. 출 '+c.ref+'에서 확인할 수 있어요.';
        },'ts-memory-card');
        view.setAttribute('aria-label',c.name+' 사진 다시 보기');
        const description={tablets:'손에 들린 두 판',face:'빛나는 얼굴',people:'산 아래 사람들'}[id];
        view.append(crop(c),el('span',{},description),el('small',{},'출 '+c.ref));order.append(view);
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
        el('figure',{class:'ts-frame'},picture,el('figcaption',{},write,count)),
        locations, el('div',{class:'ts-help'},role,el('div',{},roleName,status)), el('div',{class:'ts-actions'},capture,seal,follow),photos));
    function savePosition(){saved.x=x;saved.y=y;app.save();}
    function aim(nextX,nextY) {
      path.getContext('2d').clearRect(0,0,path.width,path.height);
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
      let helper='choeon', label='최온 · 단서 찾기', message=marks.size?'다음에 찾을 곳 · '+(remaining?.name || ''):'세 곳 중 어디부터 살펴볼까요?';
      if(spot && !marks.has(spot.id)) {
        helper='hyu';label='휴 · 관찰경';message='초점이 맞았어요. 수첩에 찍어 보세요.';
      } else if(!remaining) {
        helper='onwoo';label='온우 · 말씀 대조';message=photoHint();
      }
      if(helper!==lastRole){
        role.replaceChildren(BO.wildFeel.portrait(helper,helper==='choeon'?'neutral':'smile'));
        roleName.textContent=label;lastRole=helper;
      }
      if(status.textContent!==message)status.textContent=message;
      seal.textContent='말씀 펼치기 · 출 '+(spot?.ref || '34:28');
      score.setCue(spot?.cue || 'wild-calf-return',.16);
      active=spot;cue();
    }
    function stamp() {
      if(!active||marks.has(active.id))return;
      marks.add(active.id);saved.marks=Array.from(marks);savePosition();
      if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false)sound.play('shutter');
      develop();aim(x,y);seal.focus({preventScroll:true});
    }
    function scroll(ref) {
      saved.reading=ref;app.save();
      score.setPaused(true);sound.stop();
      // 브라우저가 닫기 뒤에 복귀시킬 실제 인장 단추.
      seal.focus();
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
    else if(saved.writing)openPage();
    if(saved.reading||saved.covenantOpen)
      document.activeElement?.closest('dialog.by-scroll')?.addEventListener('keydown',closeLayer);
  }
  BO.tabletStudy={open};
})();
