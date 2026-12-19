/* 탐험대 장비와 개인 사진. 성경 사건의 진행 상태와 따로 저장한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el, field = BO.sinaiField;
  const parts = [
    {id:'gear', name:'톱니바퀴', symbol:'⚙', actor:'choeon', who:'최온'},
    {id:'needle', name:'나침반 바늘', symbol:'➤', actor:'hyu', who:'휴'},
    {id:'lens', name:'등불 유리', symbol:'◉', actor:'onwoo', who:'온우'}
  ];
  const views = {camp:'머문 진영', road:'떠난 행렬', arrival:field.views.arrival.name, witness:field.views.witness.name};
  const columns = ['왼쪽','가운데','오른쪽'], rows = ['위','가운데','아래'];
  const button = (name, fn, cls) => el('button',{type:'button',class:cls,on:{click:fn}},name);
  // 키보드 초점 테두리가 보이는 단추인가 (focusPart). 옛 사파리 (15.4 전)는 :focus-visible을 몰라 matches가 오류를 내므로 그때는 아니라고 본다
  // (calf-field.js와 같다. 고침 122 전에는 부품·홈을 누를 때마다 오류가 났다).
  const byKey = n => { try { return !!n && n.matches(':focus-visible'); } catch (e) { return false; } };
  function validPhoto(photo) {
    return photo && Object.hasOwn(views,photo.scene) && field.point(photo.xy,null);
  }
  function personalPhoto() {
    const wild = app.state.wilderness;
    const index = wild?.stageIds?.indexOf('sinai');
    const stop = wild?.stops?.[index];
    const previous = stop?.personalPhoto;
    if (validPhoto(previous) && Object.hasOwn(field.views,previous.scene)) return previous;
    const fromBook = app.state.exodusTrail?.sinaiNotes?.record;
    if (field.point(fromBook,null)) return {scene:'witness',xy:fromBook};
    if (field.point(stop?.crowdPhoto,null)) return {scene:'witness',xy:stop.crowdPhoto};
    if (field.point(stop?.tentPhoto,null)) return {scene:'arrival',xy:stop.tentPhoto};
    return null;
  }
  // 시내산에서 아이가 직접 셔터를 눌러 남긴 사진들 (자유롭게 고른 풍경, 멀리 선 백성, 산 앞에 친 장막).
  function roadBook(tier) {
    const active=app.state.roadTier || app.state.tier;
    const source=!tier || !active || active===tier ? app.state : app.state.roadStash?.[tier];
    return {wilderness:source?.wilderness,trip:source?.exodusTrail?.tentRecord?.trip};
  }
  function ownPhotos(tier) {
    const wild = roadBook(tier)?.wilderness, stop = wild?.stops?.[wild?.stageIds?.indexOf('sinai')], list = [];
    const add = (scene, xy, label) => {
      if (!Object.hasOwn(field.views,scene) || !field.point(xy,null)) return;
      if (!list.some(p=>p.scene===scene && p.xy[0]===xy[0] && p.xy[1]===xy[1])) list.push({scene,xy:[...xy],label});
    };
    if (stop?.personalPhoto) add(stop.personalPhoto.scene,stop.personalPhoto.xy,'내가 고른 풍경');
    add('witness',stop?.crowdPhoto,field.views.witness.name);
    add('arrival',stop?.tentPhoto,field.views.arrival.name);
    return list;
  }
  function print(photo) { return validPhoto(photo) && Object.hasOwn(field.views,photo.scene) ? field.crop(photo.scene,photo.xy) : null; }
  function cellFor([x,y]) {
    return Math.min(2,Math.floor(y*3/100))*3 + Math.min(2,Math.floor(x*3/100));
  }
  const subjects = {
    camp:[['구름', [38,30]], ['장막 사이', [21,53]], ['기다리는 사람들', [44,60]]],
    road:[['떠오른 구름', [48,18]], ['앞서 가는 사람들', [76,44]], ['뒤따르는 사람들', [48,79]]]
  };
  function locationName(cell) { return cell===4?'한가운데':rows[Math.floor(cell/3)]+' '+columns[cell%3]; }
  const stations = {egypt:'애굽 일터',horeb:'호렙',sea:'홍해',desert:'광야',sinai:'시내산'};
  const samePhoto=(a,b)=>a.scene===b.scene && a.xy.every((n,i)=>n===b.xy[i]);
  // 시내산에서 미리 고른 사진. 차례가 바뀌거나 다시 찍은 뒤에는 원본 좌표까지 대조한다.
  // 이 표시만으로 성막 수첩이나 귀환 기록을 만들지 않는다.
  function pinnedIndex(photos) {
    const pin=roadBook().wilderness?.labPrint;
    return validPhoto(pin) ? photos.findIndex(p=>samePhoto(p,pin)) : -1;
  }
  function pinPhoto(photo) {
    const wild=roadBook().wilderness;
    if (!wild) return false;
    if (photo) wild.labPrint={scene:photo.scene,xy:[...photo.xy]};
    else delete wild.labPrint;
    return app.save();
  }
  function photoTitle(photo,withCell=true,tier) {
    if (!validPhoto(photo)) return '';
    const shot=ownPhotos(tier).find(s=>samePhoto(s,photo));
    return (shot?.label || photo.label || views[photo.scene])+(withCell?' · '+locationName(cellFor(photo.xy)):'');
  }
  // 별도 사진첩. 원정에 제출한 원본과 조각 보상은 바꾸지 않는다.
  function albumButton(delivered,tier=app.state.tier) {
    if (!validPhoto(delivered)) return null;
    if (Object.hasOwn(field.views,delivered.scene)) {
      return button('세 친구의 사진첩 열기',e=>openAlbum(delivered,e.currentTarget,tier,'박사에게 전달'),'rp-open');
    }
    // 단독 성막에서 찍은 그림은 그대로 연구실에 두고, 같은 나이의 시내산 수첩만 따로 펼친다.
    const shots=ownPhotos(tier);
    if (!shots.length) return null;
    const sent=window.OnyouCampaign?.roadStatus(tier)?.marks?.photo;
    const prior=validPhoto(sent) && shots.find(v=>samePhoto(v,sent));
    return button('내 수첩의 시내산 사진첩 열기',e=>openAlbum(prior || shots[0],e.currentTarget,tier,prior?'원정 때 전달':'내 수첩'),'rp-open');
  }
  function labPhoto(shot,tier=app.state.tier) {
    const b=button('',()=>{
      const trip=roadBook(tier).trip;
      const sent=window.OnyouCampaign?.roadStatus(tier)?.marks?.photo;
      const matches=p=>validPhoto(p) && ownPhotos(tier).some(v=>samePhoto(v,p));
      const prior=matches(sent) ? sent : trip?.delivered && matches(trip.photo) ? trip.photo : null;
      openAlbum(prior || shot,b,tier,prior?'박사에게 전달':'내 수첩',shot);
    },'campaign-photo rp-thumbnail');
    b.dataset.xy=shot.xy.join(',');
    b.dataset.scene=shot.scene;
    b.setAttribute('aria-label',shot.label+' 사진첩 열기');
    b.append(print(shot),el('strong',{},shot.label),el('small',{},'사진첩 열기'));
    return b;
  }
  function openAlbum(delivered,opener,tier,firstLabel,selected=delivered) {
    const photos=[delivered,...ownPhotos(tier).filter(v=>!samePhoto(v,delivered))];
    const signals=app.state.kitCards?.[tier] || {};
    const recorded=parts.find(p=>Object.hasOwn(stations,signals[p.actor]));
    const photoKey=p=>p.scene+'-'+p.xy.join(',');
    const stampOf=p=>app.state.researchPhotos?.[tier]?.[photoKey(p)];
    const dialog=el('dialog',{class:'rp-album','aria-labelledby':'rp-heading'});
    const close=button('닫기',()=>dialog.close());
    const sheet=el('div',{class:'rp-sheet',role:'group','aria-label':'사진 한 장 고르기'});
    const choices=el('div',{class:'rp-friends',role:'group','aria-label':'함께 표시할 친구'});
    const caption=el('p',{class:'rp-caption'});
    const task=el('p',{class:'rp-task'});
    const stage=el('div',{});
    const note=el('p',{class:'rp-status',role:'status'});
    const keep=app.tapAfterDrag(button('사진에 도장 찍기',collect,'rp-keep'));
    const counter=el('small',{class:'rp-total'});
    const zoom=button('크게',inspect,'rp-zoom');
    zoom.setAttribute('aria-label','선택한 사진 크게 보기');
    dialog.append(el('header',{},el('h2',{id:'rp-heading'},'시내산 사진첩'),counter,zoom,close),
      el('div',{class:'rp-work'},el('section',{},sheet,choices,caption),
        el('section',{},task,stage,note,keep)));
    let photo=photos.find(v=>samePhoto(v,selected)) || delivered;
    let tool=parts.find(p=>p.actor===stampOf(photo)?.actor) || recorded || parts.find(p=>p.actor===app.state.char) || parts[0];
    let place=-1, solved=false;
    function inspect() {
      const view=el('dialog',{class:'rp-view','aria-labelledby':'rp-view-title'});
      const image=print(photo);
      const label=photoTitle(photo,!!stampOf(photo),tier);
      image.setAttribute('aria-label',label+' 확대');
      const back=button('사진첩으로',()=>view.close());
      const normal=image.style.backgroundPosition;
      const toggle=button('두 배 확대',()=>{
        const enlarge=toggle.getAttribute('aria-pressed')!=='true';
        toggle.setAttribute('aria-pressed',String(enlarge));
        toggle.textContent=enlarge?'원래 크기':'두 배 확대';
        image.style.backgroundSize=enlarge?'500% 500%':'';
        // 배율이 바뀌어도 찍은 지점이 가운데 오도록 한다. 화면 끝에서는 사진의 경계를 지킨다.
        image.style.backgroundPosition=enlarge ? photo.xy.map(n=>Math.max(0,Math.min(100,(n-10)/.8))+'%').join(' ') : normal;
      });
      toggle.setAttribute('aria-pressed','false');
      view.append(el('h3',{id:'rp-view-title'},label),image,el('div',{},toggle,back));
      view.addEventListener('close',()=>{view.remove();zoom.focus({preventScroll:true});},{once:true});
      dialog.append(view);
      view.showModal();
    }
    function showSheet() {
      const count=photos.filter(p=>stampOf(p)).length;
      counter.textContent='도장 '+count+' / '+photos.length;
      sheet.replaceChildren();
      photos.forEach((p,i)=>{
        const b=button('',()=>{
          photo=p;
          const previous=stampOf(p);
          tool=parts.find(v=>v.actor===previous?.actor) || tool;
          update();
        });
        const image=print(p);
        const title=photoTitle(p,tier==='t1'||!!stampOf(p),tier);
        image.setAttribute('aria-label',title+' 확대');
        b.dataset.photo=String(i);
        b.append(image,el('strong',{},i?'내 수첩':firstLabel),el('span',{},title));
        const stamp=stampOf(p);
        const owner=parts.find(v=>v.actor===stamp?.actor);
        if (owner) {
          const signal=Object.hasOwn(stations,stamp.signal)?' · '+stations[stamp.signal]:'';
          b.dataset.seal=owner.who+signal;
          b.append(app.pic(owner.actor+'-avatar','rp-stamp',''),el('small',{},owner.who+'의 '+owner.name+signal));
        }
        sheet.append(b);
      });
    }
    parts.forEach(p=>{
      const b=button('',()=>{tool=p;update();});
      b.append(app.pic(p.actor+'-avatar','',''),el('span',{},p.who));
      choices.append(b);
    });
    function update() {
      solved=false;
      place=-1;
      keep.textContent='사진에 도장 찍기';
      [...sheet.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(photos[i]===photo)));
      [...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(parts[i]===tool)));
      const destination=signals[tool.actor];
      caption.textContent=tool.who+'의 '+tool.name+(Object.hasOwn(stations,destination) ?
        ' · '+stations[destination]+' 신호' : ' · 모형');
      const goal=cellFor(photo.xy);
      const marker=el('span',{class:'rp-marker','aria-hidden':'true'},tool.symbol);
      const line=el('span',{class:'rp-radial','aria-hidden':'true'});
      const board=el('div',{class:'rp-print rp-'+tool.id,role:'group','aria-label':'장비를 놓을 칸'},
        el('img',{src:field.source(photo.scene),alt:field.views[photo.scene].alt}),line,marker);
      const cells=[];
      task.textContent=tool.id==='gear'?'톱니를 움직여 고른 사진의 칸에 놓아요.':
        tool.id==='needle'?'바늘을 따라 사진 자리를 찾아요.':
        '등불을 밀어 사진과 같은 칸을 밝혀요.';
      function move(cell,initial=false) {
        if (solved) return;
        place=cell;
        const x=cell%3,y=Math.floor(cell/3),dx=goal%3-x,dy=Math.floor(goal/3)-y;
        const heading=Math.atan2(dy,dx);
        const row=rows[Math.floor(goal/3)];
        const clue=dy===0?(dx<0?'왼쪽':dx>0?'오른쪽':'같은 칸'):(dy<0?'위쪽':'아래쪽');
        cells.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===place)));
        marker.style.left=(x+.5)*100/3+'%';
        marker.style.top=(y+.5)*100/3+'%';
        line.hidden=tool.id!=='needle'||cell===goal;
        if(tool.id==='needle'){
          marker.textContent=cell===goal?'✓':['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(heading*4/Math.PI)+8)%8];
          line.style.left=marker.style.left;
          line.style.top=marker.style.top;
          line.style.width='14%';
          line.style.transform='rotate('+heading+'rad)';
        } else if (tool.id==='gear') marker.style.transform='translate(-50%,-50%) rotate('+cell*42+'deg)';
        if (initial) note.textContent=(tier==='t1'?locationName(goal):'사진과 같은 곳을 찾아요')+' · 밀거나 칸을 짚어요.';
        else note.textContent=locationName(place)+' · '+(cell===goal?'사진과 같은 자리예요. 도장을 찍어요!':
          tier==='t1' ? locationName(goal)+' 칸으로 옮겨요.' : tool.id==='gear' ?
            (dy===0?'높이는 맞아요. '+clue+'을 살펴봐요.':row+' 줄을 찾아요.') :
            tool.id==='needle'?clue+'을 가리켜요.':'고른 사진의 가장자리와 불빛 속 풍경을 비교해요.');
      }
      for (let i=0;i<9;i++) {
        const cell=button('',()=>move(i));
        cell.setAttribute('aria-label',locationName(i)+'에 장비 놓기');
        board.append(cell);
        cells.push(cell);
      }
      let active=null;
      function slide(e) {
        if (e.pointerId!==active) return;
        const r=board.getBoundingClientRect();
        const part=(n,size)=>Math.max(0,Math.min(2,Math.floor(n*3/size)));
        const at=part(e.clientX-r.left,r.width)+3*part(e.clientY-r.top,r.height);
        if (at!==place) move(at);
      }
      board.addEventListener('pointerdown',e=>{
        if (solved || !e.isPrimary || e.button!==0) return;
        active=e.pointerId;
        board.setPointerCapture(active);
        slide(e);
      });
      board.addEventListener('pointermove',slide);
      board.addEventListener('lostpointercapture',()=>{ active=null; });
      stage.replaceChildren(board);
      const signalIndex=Object.keys(stations).indexOf(destination);
      const start=signalIndex<0?4:[0,2,6,8,4][signalIndex];
      move(start===goal?(start+1)%9:start,true);
    }
    function collect() {
      if (solved) {
        if (photos.every(stampOf)) { dialog.close(); return; }
        photo=photos[(photos.indexOf(photo)+1)%photos.length];
        tool=parts[(parts.indexOf(tool)+1)%parts.length];
        update();
        sheet.querySelector('[aria-pressed=true]').focus();
        return;
      }
      const goal=cellFor(photo.xy);
      if (place!==goal) {
        note.textContent='도장이 빗나갔어요. '+locationName(goal)+' 칸에 놓아 봐요.';
        return;
      }
      const isRecord=value=>value && typeof value==='object' && !Array.isArray(value);
      if (!isRecord(app.state.researchPhotos)) app.state.researchPhotos={};
      const store=app.state.researchPhotos;
      if (!isRecord(store[tier])) store[tier]={};
      const stamp={actor:tool.actor};
      if (Object.hasOwn(stations,signals[tool.actor])) stamp.signal=signals[tool.actor];
      store[tier][photoKey(photo)]=stamp;
      const saved=app.save();
      solved=true;
      showSheet();
      const marker=stage.querySelector('.rp-marker');
      marker.replaceChildren(app.pic(tool.actor+'-avatar','rp-stamp',''));
      marker.style.left=Math.max(8,Math.min(92,photo.xy[0]))+'%';
      marker.style.top=Math.max(16,Math.min(84,photo.xy[1]))+'%';
      note.textContent=photoTitle(photo,true,tier)+' · '+tool.who+'의 도장을 찍었어요.'+(saved===false?' 이 화면에서만 보여요.':'');
      keep.textContent=photos.every(stampOf)?'사진첩 닫기':'다음 사진에 도장 찍기';
    }
    showSheet(); update();
    dialog.addEventListener('close',()=>{
      dialog.remove();
      if(!opener.isConnected)return;
      opener.focus({preventScroll:true});
      opener.scrollIntoView({block:'nearest',inline:'nearest'});
    },{once:true});
    (opener.closest('dialog') || document.getElementById('app')).append(dialog);
    dialog.showModal();
  }
  // tour: 후반 원정. 시내산에서 찍은 사진 한 장이 연구실까지 간다. 건넨 사진은 원정 기록(수첩)에 남는다.
  function open({trip, maps, host, music, fx, back, finish, bookLabel, tour}) {
    trip.fitted = parts.filter(p=>Array.isArray(trip.fitted) && trip.fitted.includes(p.id)).map(p=>p.id);
    if (!validPhoto(trip.photo)) delete trip.photo;
    if (trip.fitted.length!==3 || !trip.photo) { delete trip.arrived; delete trip.filed; delete trip.delivered; }
    const originalNav = music.button.parentNode;
    const nav = el('nav',{class:'rv-nav'},button('성막으로',()=>dialog.close(),'xt-link'),music.button);
    const title = el('h1',{id:'rv-title',tabindex:'-1'});
    const instruction = el('p',{class:'rv-guide'});
    const content = el('div',{class:'rv-content'});
    const feedback = el('p',{class:'rv-feedback',role:'status'});
    const dialog = el('dialog',{class:'ts-dialog rv-dialog','aria-modal':'true','aria-labelledby':'rv-title'},nav,
      el('div',{class:'rv-page'},el('header',{},el('small',{},'『탐험대 이야기』'),title),instruction,content,feedback));
    host.append(dialog);
    let toBook=false, selected=null, handed=false, handedAt=-1e9;
    // 고침 122: 마지막 입력이 키보드였는가. 홈은 손가락으로 눌러도 tapAfterDrag가 스크립트로 초점을 옮기고, 브라우저는 그 초점에
    // :focus-visible을 줄 수 있어 (크롬은 앞서 키보드를 썼으면, 사파리는 규칙이 다르다) 창 안의 키 누름과 손가락·마우스로 직접 가린다. 저장하지 않는다.
    let viaKey=false;
    dialog.addEventListener('keydown',()=>{viaKey=true;},true);
    dialog.addEventListener('pointerdown',()=>{viaKey=false;},true);
    dialog.addEventListener('touchstart',()=>{viaKey=false;},{capture:true,passive:true});
    // 고침 88: 조립 창에서 홈을 짚지 않고 부품만 누른 수와, 11세 이상에게 할 일 표시를 켰는지. 저장하지 않는다.
    let presses=0, aware=false;
    function drawPhoto(photo) {
      if (Object.hasOwn(field.views,photo.scene)) return field.crop(photo.scene,photo.xy);
      const source=maps[photo.scene], crop=el('canvas',{'aria-label':views[photo.scene]+' 사진',role:'img'});
      crop.width=Math.round(source.width/3); crop.height=Math.round(source.height/3);
      const offset=(n,size,range)=>Math.max(0,Math.min(size-range,n*size/100-range/2));
      crop.getContext('2d')?.drawImage(source,offset(photo.xy[0],source.width,crop.width),
        offset(photo.xy[1],source.height,crop.height),crop.width,crop.height,0,0,crop.width,crop.height);
      return crop;
    }
    function whole(scene) {
      if (Object.hasOwn(field.views,scene)) return el('img',{src:field.source(scene),alt:field.views[scene].alt});
      const source=maps[scene], copy=el('canvas',{width:source.width,height:source.height,role:'img','aria-label':views[scene]});
      copy.getContext('2d')?.drawImage(source,0,0); return copy;
    }
    function photoCard(photo,caption) {
      return el('figure',{class:'rv-print'},drawPhoto(photo),el('figcaption',{},caption));
    }
    function contactSheet(scene, label, choose) {
      const board=el('div',{class:'rv-frame',role:'group','aria-label':label},whole(scene));
      for(let i=0;i<9;i++) {
        const cell=button('',()=>choose(i),'rv-cell');
        cell.setAttribute('aria-label',locationName(i)+' · '+label);
        board.append(cell);
      }
      return board;
    }
    function head(name,guide,cue) {
      title.textContent=name; instruction.textContent=guide; feedback.textContent='';
      content.replaceChildren(); music.setCue(cue,.14);
    }
    function next(render) {
      app.save(); render(); dialog.scrollTop=0; title.focus({preventScroll:true});
    }
    // 조각의 출처만 읽는다. 독립 입구의 부품함을 잠그거나 조각 보상을 소모하지 않는다.
    const campaign=window.OnyouCampaign;
    const collected=campaign?.status(app.state.tier)?.done||{};
    const segments=[[0,3],[3,6],[6,10]];
    function ribbon(part){
      const [start,end]=segments[parts.indexOf(part)];
      const entries=campaign.missions.slice(start,end);
      const amount=entries.filter(m=>collected[m.id]).length;
      const label='원정 '+(start+1)+'~'+end+'번째 조각 '+amount+'/'+entries.length;
      return el('span',{class:'rv-fragments',role:'img','aria-label':label,title:label},
        entries.map((m,i)=>el('i',{class:collected[m.id]?'rv-got':'',title:m.title},String(i+start+1))));
    }
    function draggable(item,part,machine){
      let start,ghost,over,consumed=false;
      function cleanup(){
        ghost?.remove();ghost=null;start=null;
        over?.classList.remove('rv-hover');over=null;
      }
      item.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||item.disabled)return;
        consumed=false;start={id:e.pointerId,x:e.clientX,y:e.clientY};
        item.setPointerCapture(e.pointerId);
      });
      item.addEventListener('pointermove',e=>{
        if(start?.id!==e.pointerId)return;
        if(!ghost&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)return;
        if(!ghost){
          ghost=el('span',{class:'rv-drag','aria-hidden':'true'},part.symbol);
          dialog.append(ghost);item.click();
        }
        ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
        const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.rv-socket');
        over?.classList.remove('rv-hover');over=null;
        if(hit&&machine.contains(hit)&&!hit.disabled){over=hit;over.classList.add('rv-hover');}
      });
      item.addEventListener('pointerup',e=>{
        if(start?.id!==e.pointerId)return;
        consumed=!!ghost;
        const target=over;cleanup();
        if(target)target.click();
        else if(consumed)feedback.textContent='부품함에 두었어요. 같은 모양의 홈을 짚어도 돼요.';
      });
      item.addEventListener('lostpointercapture',cleanup);
      item.addEventListener('click',e=>{if(consumed&&e.detail){e.stopImmediatePropagation();consumed=false;}},true);
    }
    function focusPart(node) {
      node.focus({preventScroll:true});
      // 가로 화면에서 부품함과 홈을 오갈 때 키보드 초점 테두리까지 보여 준다.
      if(byKey(node))node.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function workshop() {
      head('시간 나침반 조립','부품을 같은 모양의 홈으로 끌거나, 부품과 홈을 차례로 짚어요.','wild-clockwork');
      tour?.note('시간 나침반 조립 · 끼운 부품 '+trip.fitted.length+'/3');
      // 고침 123: 부품을 끌기 시작한 그때 기계를 창 안으로 옮기면, 마우스를 누른 자리에 기계 그림이 와서 브라우저가 그 그림을 끌어 가고
      // (dragstart) 부품 끌기가 취소되었다 (pointercancel). 다른 현장의 그림처럼 끌 수 없게 둔다.
      const look=app.pic('timemachine','','타임머신'); look.setAttribute('draggable','false');
      const machine=el('div',{class:'rv-machine'},look);
      const tray=el('div',{class:'rv-tray',role:'group','aria-label':'세 아이의 부품함'});
      const progress=el('p',{class:'rv-counter'},'끼운 부품 '+trip.fitted.length+' / 3');
      const showPieces=campaign&&campaign.missions.some(m=>collected[m.id]);
      content.append(machine,progress,tray);
      if(showPieces){
        const log=el('details',{class:'rv-sources'},el('summary',{},'세 부품에 들어간 원정 조각 보기'));
        parts.forEach((part,i)=>{
          const list=campaign.missions.slice(...segments[i]).filter(m=>collected[m.id]);
          if(list.length)log.append(el('p',{},el('b',{},part.who+'의 '+part.name+' · '),list.map(m=>m.title).join(' / ')));
        });
        content.append(log);
      }
      // 8~10세는 지금 할 일 하나만 금빛: 고른 부품이 없으면 아직 끼우지 않은 첫 부품, 고르면 같은 모양의 홈.
      // 36판은 금빛이 없어 부품만 거듭 눌렀다 (홈의 금빛 그림자는 금빛 기계 위라 잘 보이지 않는다).
      // 고침 88 (12-18, 아이 흉내 101판): 11세 이상은 처음에는 원래 색이다. 홈을 짚지 않고 부품만 세 번 이어 누르면
      // (같은 부품이든 다른 부품이든, 끌어서 홈 밖에 놓은 것도) 8~10세와 같은 표시를 켜고 창을 닫을 때까지 둔다. 홈을 짚으면 처음부터 센다.
      // 101판 (11~13세)은 큰 부품 단추만 거듭 누르고 (나침반 바늘 네 번, 톱니바퀴·등불 유리와 번갈아) 기계 위 작은 홈은 한 번도 누르지 않아 멈췄다.
      const slots={},items={};
      // 고침 123: 안내 글을 화면 안으로 들이고, 부품함을 화면 안으로 (금빛 부품이 있으면 그 부품, 없으면 아직 끼우지 않은 첫 부품).
      // 둘이 한 화면에 들어오지 않으면 부품이 먼저다. 어느 부품이 맞는지는 알려 주지 않는다.
      function toTray() {
        feedback.scrollIntoView({block:'nearest'});
        (content.querySelector('.rv-part[data-todo]')||content.querySelector('.rv-part:not(:disabled)'))?.scrollIntoView({block:'nearest'});
      }
      function todo() {
        if (app.state.tier!=='t1'&&!aware) return;
        const pick=selected?null:parts.find(q=>!trip.fitted.includes(q.id))?.id;
        for (const q of parts) {
          slots[q.id].toggleAttribute('data-todo',q.id===selected);
          items[q.id].toggleAttribute('data-todo',q.id===pick);
        }
      }
      for (const p of parts) {
        const fitted=trip.fitted.includes(p.id);
        const slot=button(p.symbol,()=>{
          presses=0;
          if (selected!==p.id) {
            if(selected&&!matchMedia('(prefers-reduced-motion: reduce)').matches)slot.animate?.([
              {rotate:'0deg'},{rotate:'-12deg'},{rotate:'12deg'},{rotate:'0deg'}],{duration:300});
            feedback.textContent=selected?'고른 부품과 홈의 모양을 맞춰 보세요.':'아래 부품함에서 먼저 하나를 골라 보세요.';
            // 고침 122 (12-20, 가로 봇 220판 8~10세 844×340): 부품을 고르지 않고 홈을 먼저 짚으면, 금빛 부품은 기계 아래 부품함에 있어
            // 가로 화면 다섯 크기에서 창 밖이었다. 봇은 보이는 홈 '⚙'만 열 번 넘게 눌렀다. 금빛 부품이 있으면 (8~10세, 또는 고침 88의 표시가
            // 켜진 11세 이상) 손가락으로 홈을 짚은 그때 그 부품을 화면 안으로 올린다. 키보드로 짚은 때는 그대로다.
            // 고침 123 (12-20, 가로 봇 222·223판 11~13·14~19세 844×390): 표시가 꺼진 11세 이상은 금빛 부품이 없어 고침 122로도 움직이지
            // 않았다. 가로 화면 네 크기 모두 부품함과 이 안내 글이 창 밖이라, 봇은 보이는 홈만 열 번 누르고 '성막으로' 나갔다. 손가락으로 짚은
            // 그때 안내 글과 부품함을 화면 안으로 (toTray. 금빛 부품이 있으면 고침 122처럼 그 부품이 보인다).
            if(!selected&&!viaKey)toTray();
            return;
          }
          trip.fitted.push(p.id); selected=null; fx('found'); app.save();
          if (trip.fitted.length===3) { next(camera); return; }
          workshop(); feedback.textContent=p.name+(p.id==='needle'?'을':'를')+' 끼웠어요.';
          focusPart(content.querySelector('.rv-part:not(:disabled)'));
          // 고침 88: 가로 화면에서는 부품함과 기계가 한 화면에 들어오지 않는다. 표시가 켜져 있으면 다음 금빛 부품을 화면 안으로.
          // 고침 123: 표시가 꺼진 11세 이상은 끼운 뒤에도 남은 부품이 창 밖이었다. 손가락으로 끼웠으면 안내 글과 남은 부품을 화면 안으로.
          if(!viaKey)toTray();
          else content.querySelector('.rv-part[data-todo]')?.scrollIntoView({block:'nearest'});
        },'rv-socket rv-'+p.id);
        slot.disabled=fitted; slot.setAttribute('aria-label',p.name+(fitted?' 조립됨':' 홈'));
        machine.append(app.tapAfterDrag(slot));
        const item=button('',()=>{
          if(++presses>=3)aware=true;
          selected=p.id;
          for(const b of tray.children)b.setAttribute('aria-pressed',String(b===item));
          feedback.textContent=p.name+' 선택 · 타임머신에서 같은 모양을 짚어요.';
          machine.querySelectorAll('button').forEach(b=>b.classList.toggle('rv-hint',(app.state.tier==='t1'||aware)&&b===slot));
          todo();
          focusPart(machine.querySelector('button:not(:disabled)'));
          // 고침 123: 표시가 꺼진 11세 이상은 금빛 홈이 없어 아래 고침 88로도 움직이지 않았다. 가로 화면에서 부품함을 보며 고르면 기계가
          // 창 위에 있다. 손가락으로 고른 그때 기계 전체 (빈 홈 모두, 맞는 홈을 알려 주지 않고)를 화면 안으로. 키보드는 focusPart가 첫 홈을
          // 보여 준다. 기계가 창보다 커도 금빛 홈은 바로 아래 고침 88 줄이 한 번 더 챙긴다.
          if(!viaKey)machine.scrollIntoView({block:'nearest'});
          // 고침 88: 가로 화면 (844×390)에서는 부품을 고르면 기계가 화면 위로 밀려 금빛 홈이 보이지 않았다 (8~10세도). 금빛 홈을 화면 안으로.
          if(slot.hasAttribute('data-todo'))slot.scrollIntoView({block:'nearest'});
        },'rv-part');
        item.disabled=fitted; item.setAttribute('aria-pressed','false'); item.setAttribute('aria-label',p.who+'의 '+p.name);
        item.append(app.pic(p.actor+'-avatar','',''),el('span',{},p.symbol+' '+p.name),el('small',{},p.who+(fitted?' · 조립됨':'')));
        if(showPieces)item.append(ribbon(p));
        if(!fitted)draggable(item,p,machine);
        tray.append(app.tapAfterDrag(item));
        slots[p.id]=slot; items[p.id]=item;
      }
      todo();
    }
    function camera() {
      const own=tour?ownPhotos():[];
      // 8~10세 화면에서는 '귀환하기'를 '돌아가기'로 보여 준다 (대표 결정 2026-12-08).
      const young=app.state.tier==='t1', goHome=young?'연구실로 돌아가기':'귀환하기';
      function keep(photo) {
        trip.photo={scene:photo.scene,xy:[...photo.xy]}; trip.arrived=true; delete trip.filed; delete trip.delivered;
        if (own.length) delete roadBook().wilderness.labPrint;
        fx('shutter'); next(()=>lab(true));
      }
      if (own.length) {
        const pin=pinnedIndex(own);
        head('가져갈 사진 한 장',pin<0?'시내산에서 직접 찍은 사진 가운데 한 장을 골라요. 이 사진이 연구실까지 가요.':
          '시내산에서 고른 사진을 꺼냈어요. 다른 사진으로 바꿔도 돼요.','wild-clockwork');
        tour.note('연구실로 가져갈 사진 고르기');
        let chosen=pin>=0?pin:Number.isInteger(trip.pick)&&trip.pick>=0&&trip.pick<own.length?trip.pick:0;
        const list=el('div',{class:'rv-own',role:'group','aria-label':'시내산에서 찍은 내 사진'});
        const cards=own.map((photo,i)=>{
          const card=button('',()=>{
            chosen=i;trip.pick=i;pinPhoto(null);mark();
            // 고침 122 (12-20, 가로 봇 220판 8~10세 844×340): 사진 세 장 아래의 '이 사진을 들고 …' 단추가 가로 화면 다섯 크기와 280×520에서
            // 창 밖이라, 봇은 사진 카드만 아홉 번 누르고 위의 '성막으로'로 나갔다. 손가락으로 사진을 고른 그때 그 단추를 화면 안으로 올린다
            // (나이마다 같다. 11세 이상도 같은 자리라 창 밖이었다). 창을 연 그때와 키보드로 고른 때는 그대로 맨 위다.
            if(!viaKey)carry.scrollIntoView({block:'nearest'});
          },'rv-use');
          card.append(photoCard(photo,photoTitle(photo)));card.dataset.scene=photo.scene;list.append(card);return card;
        });
        const mark=()=>cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(i===chosen)));
        mark();
        // 8~10세는 지금 할 일 하나만 금빛: 사진은 처음부터 한 장이 골라져 있으니 들고 돌아가는 단추다.
        // 37판은 금빛이 없어 사진 카드만 거듭 눌렀다 (고른 사진의 주황 테가 누를 곳처럼 보인다).
        const carry=button('이 사진을 들고 '+goHome,()=>keep(own[chosen]),'rv-primary');
        carry.toggleAttribute('data-todo',young);
        content.append(list,carry);
        return;
      }
      head('가져갈 사진 한 장','풍경에서 담고 싶은 자리를 짚고 셔터를 눌러요.','wild-clockwork');
      const previous=personalPhoto();
      let scene=trip.view==='road'?'road':'camp';
      let target=Number.isInteger(trip.target)&&trip.target>=0&&trip.target<3?trip.target:2;
      const switches=el('div',{class:'rv-switches'}), frame=el('div',{}), sample=el('div',{class:'rv-sample'});
      function aim(i) {
        target=i;trip.view=scene;trip.target=i;app.save();
        [...frame.querySelectorAll('button')].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
        sample.replaceChildren(photoCard({scene,xy:subjects[scene][i][1]},subjects[scene][i][0]+' · 셔터에 담길 자리'));
      }
      function compose(k) {
        scene=k;
        const cameraView=el('div',{class:'rv-frame rv-viewfinder',role:'group','aria-label':'촬영할 자리'},whole(k));
        subjects[k].forEach(([name,xy],i)=>{
          const focus=button('',()=>{
            aim(i);
            // 고침 122: 셔터 '사진 찍고 …'가 풍경과 '셔터에 담길 자리' 아래라 가로 화면 다섯 크기와 280×520에서 창 밖이었다 (봇 211판은 초점 자리만
            // 거듭 눌렀다). 손가락으로 자리를 짚은 그때 셔터를 화면 안으로 올린다 (나이마다 같다). 풍경을 바꾼 때·창을 연 그때·키보드로 짚은 때는 그대로다.
            if(!viaKey)shoot.scrollIntoView({block:'nearest'});
          },'rv-focus');
          focus.setAttribute('aria-label',name+'에 초점 맞추기');focus.style.left=xy[0]+'%';focus.style.top=xy[1]+'%';
          cameraView.append(focus);
        });
        frame.replaceChildren(cameraView);
        [...switches.children].forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===views[k])));
        aim(target);
      }
      for(const k of ['camp','road'])switches.append(button(views[k],()=>compose(k),'rv-choice'));
      // 8~10세: 담을 자리가 처음부터 하나 골라져 있으니 셔터 단추 하나만 금빛 (시내산 사진을 들고 가는 카드는 그대로).
      const shoot=button('사진 찍고 '+goHome,()=>keep({scene,xy:subjects[scene][target][1]}),'rv-primary');
      shoot.toggleAttribute('data-todo',young);
      content.append(switches,frame,sample,shoot);
      if (previous) {
        const use=button('',()=>keep(previous),'rv-use');
        use.append(photoCard(previous,young?'시내산에서 찍은 내 사진을 들고 연구실로 돌아가기':'시내산에서 찍은 내 사진으로 귀환하기'));content.append(use);
      }
      compose(scene);
    }
    function lab(landing=false) {
      const photo=trip.photo;
      head('최현 박사의 연구실',trip.delivered?'최현 박사에게 전한 사진과 촬영 위치가 수첩에 남았어요.':trip.filed?'찾은 자리에 표시했어요. 사진을 최현 박사에게 건네주세요.':
        '가져온 사진을 보고, 풍경에서 사진을 찍었던 자리를 짚어요.','wild-homecoming');
      const label=Object.hasOwn(field.views,photo.scene)?'시내산':'성막';
      tour?.note(trip.delivered?'':trip.filed?'연구실에서 최현 박사에게 사진 건네기':'연구실에서 사진을 찍은 자리 찾기');
      const friends=el('div',{class:'rv-team'});
      const dock=el('div',{class:'rv-dock'+(landing?' rv-landing':''),'aria-label':'연구실에 돌아온 타임머신과 세 아이',role:'group'},
        app.pic('timemachine','rv-cabin',''),friends);
      const print=photoCard(photo,label+'에서 가져온 내 사진');
      const position=cellFor(photo.xy);
      if(trip.filed)friends.append(...parts.map(p=>app.pic(p.actor+'-full','','')));
      else{
        const help=el('p',{class:'rv-help'});
        dock.append(help);
        const crew=parts.map((p,i)=>{
          const choice=button('',()=>{
            trip.helper=i;app.save();showHelper();fx('tap');
            const hints=[
              '두 사진의 가장자리와 닮은 곳을 찾아보자.',
              '사진을 찍을 때 렌즈는 '+rows[Math.floor(position/3)]+' 줄을 향했어.',
              '수첩에 그려 둔 건 '+columns[position%3]+' 세로줄이야.'
            ];
            feedback.textContent=p.who+' · '+hints[i];
            // 고침 124 (12-20 가로 봇 221·224판 8~10세, 222·223판 11세 이상): 가로 화면에서는 연구실을 연 그때 친구 셋만 보이고 아홉 칸과
            // 친구가 건넨 도움 글은 창 아래 밖이라, 봇은 친구만 11~22번 누르다 화면을 밀어야 칸을 찾았다. 손가락·마우스로 친구를 누른 그때
            // 도움 글, 다음에 아홉 칸을 화면 안으로 올린다 (둘이 다 들어가지 않으면 아홉 칸이 먼저). 맞는 칸은 알리지 않는다.
            // 창을 연 그때와 키보드로 누른 때는 그대로다.
            if(!viaKey){feedback.scrollIntoView({block:'nearest'});board.scrollIntoView({block:'nearest'});}
          },'rv-helper');
          choice.setAttribute('aria-label',p.who+(i?'와':'과')+' 촬영 위치 찾기');
          choice.append(app.pic(p.actor+'-full','',''));friends.append(choice);return choice;
        });
        function showHelper(){
          const who=parts[trip.helper]?.who;
          help.textContent=who?who+' · 함께 찾는 중':'친구를 짚어 도움받기';
          crew.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===trip.helper)));
        }
        showHelper();
      }
      // 고침 121 (12-20 가로 봇 211판, 8~10세 844×340): 아홉 칸에는 맞는 칸을 알려 주는 금빛이 없어, 봇은 글로 된 방향 도움을 읽지 못하고
      // 보이는 '가운데 왼쪽'(13번)·'한가운데'·'위 왼쪽'·'가운데 오른쪽'(3번씩)만 22번 짚다 멈췄다 (사진을 찍은 칸은 아래 줄). 8~10세는 두 번 빗나가면
      // 사진을 찍은 칸 하나를 금빛 테로 보인다 (르비딤 기록 비교·부두 물길 지도와 같은 도움). 칸의 자리와 크기는 그대로다.
      let misses=0;
      const board=contactSheet(photo.scene,'촬영 위치 짚기',i=>{
        if(position!==i){
          const cells=board.querySelectorAll('button');
          cells.forEach((b,k)=>b.classList.toggle('rv-probe',k===i));
          if(app.state.tier==='t1'&&++misses>=2)cells[position].toggleAttribute('data-todo',true);
          const shift=Math.floor(position/3)-Math.floor(i/3);
          const direction=shift===0?(i<position?'오른쪽':'왼쪽'):shift>0?'아래쪽':'위쪽';
          const closeView={scene:photo.scene,xy:[(i%3+.5)*100/3,(Math.floor(i/3)+.5)*100/3]};
          const pair=photoCard(closeView,locationName(i)+' · 지금 짚은 칸');
          pair.classList.add('rv-compare-shot');
          print.parentNode.querySelector('.rv-compare-shot')?.remove();print.after(pair);
          const clues=['두 사진의 가장자리를 살펴봐.','새로 짚은 칸의 높이를 살펴봐.','전체 풍경과 수첩을 비교해 보자.'];
          const helper=parts[trip.helper]||parts[0];
          feedback.textContent=helper.who+' · '+clues[parts.indexOf(helper)]+' '+direction+' 풍경은 어떨까?';
          fx('tap');return;
        }
        trip.filed=true; fx('found'); next(lab);
        // 8~10세: 칸을 찾은 그때 금빛 건네기 단추가 보이게 한다 (작은 화면에서는 연구실 그림 아래 화면 밖이었다).
        if (app.state.tier==='t1') content.querySelector('.rv-primary[data-todo]')?.scrollIntoView({block:'nearest'});
        // 고침 95: 11세 이상도 같은 때 건네기 단추(금빛 없는 원래 색)가 보이게 한다. 아이 흉내 125판 (11~13세 375×667)은 자리를 맞힌 뒤
        // 건네기 단추가 화면 아래 밖이라 보이는 위 띠의 '성막으로'를 눌러 나갔고, 다시 연 연구실에서도 같은 일을 되풀이했다.
        else content.querySelector('.rv-primary')?.scrollIntoView({block:'nearest'});
      });
      if (trip.filed) {
        const cells=board.querySelectorAll('button');
        cells.forEach(b=>{b.disabled=true;});
        const mark=cells[cellFor(photo.xy)];mark.textContent='✓';mark.classList.add('rv-pinned');
      }
      const photoName=Object.hasOwn(field.views,photo.scene)?photoTitle(photo,!!trip.filed):views[photo.scene];
      const inspect=el('div',{class:'rv-inspect'},print);
      if (!trip.filed) {
        // 첫 선택 후에도 사진과 비교 칸의 폭, 풍경의 탭 위치를 그대로 둔다.
        const space=el('div',{class:'rv-wait-cell','aria-hidden':'true'});
        const frame=print.firstElementChild;
        if (frame.tagName==='CANVAS') space.style.aspectRatio=frame.width+'/'+frame.height;
        inspect.append(el('figure',{class:'rv-print rv-compare-shot'},space,el('figcaption',{},'짚은 칸이 여기 보여요')));
      }
      content.append(dock,el('div',{class:'rv-lab'},inspect,el('div',{},el('h2',{},photoName),board)));
      if (trip.filed) {
        content.append(el('p',{class:'rv-route'},label+' · '+locationName(position)+' → 타임머신 → 최현 박사의 연구실'));
        if (trip.delivered) {
          if (tour) content.append(el('p',{class:'rv-route',id:'road-reward','data-first':String(!!handed)},
            (handed?'여정 기록 한 장을 얻었어요. ':'')+tour.progress()));
          const signatures=el('div',{class:'rv-signed'},
            el('span',{},'사진 전달 완료'),
            el('span',{},parts[trip.helper]?parts[trip.helper].who+(trip.helper?'와':'과')+' 찾은 '+photoName:photoName));
          content.append(signatures);
          // 고침 89: 11세 이상이 영상 창에서 할 일 표시를 켜면 아래 수첩 단추도 8~10세처럼 금빛 (사진첩 단추는 보통 색).
          BO.labStory.mount(print,photo,trip.helper,parts[trip.helper]?.who,photoName,()=>book.toggleAttribute('data-todo',true));
          const recalled=ownPhotos().filter(other=>other.scene!==photo.scene||other.xy.some((v,i)=>v!==photo.xy[i]));
          if(recalled.length){
            const more=el('details',{class:'rv-sources'},el('summary',{},'수첩의 다른 사진 '+recalled.length+'장 다시 보기'));
            more.append(el('div',{class:'rv-inspect'},recalled.map(shot=>photoCard(shot,shot.label+' · '+locationName(cellFor(shot.xy))))));
            content.append(more);
          }
          // 건네기 직후 같은 자리에 겹쳐 누른 탭은 무시한다.
          const book=button(bookLabel,event=>{
            if (event.detail>1 && performance.now()-handedAt<900) return;
            toBook=true;dialog.close();
          },'rv-primary');
          // 8~10세는 건넨 뒤 이 단추 하나만 금빛. 39판은 건넨 뒤 금빛이 없어 '사진 건넨 순간' 영상 창에서 맴돌다 막혔다.
          book.toggleAttribute('data-todo',app.state.tier==='t1');
          content.append(book);
          const album=albumButton(photo,app.state.roadTier||app.state.tier);
          if (album) content.append(album);
        }
        else {
          const give=button('최현 박사에게 사진 건네기',()=>{
            if (trip.delivered) return;
            trip.delivered=true; handedAt=performance.now(); if (tour) handed=tour.delivered(trip.photo); fx('found'); next(lab);
            // 8~10세: 건넨 그때 금빛 수첩 단추가 화면 안에 오게 한다 (연구실 그림 아래 화면 밖이었다).
            if (app.state.tier==='t1') content.querySelector('.rv-primary[data-todo]')?.scrollIntoView({block:'nearest'});
          },'rv-primary');
          // 8~10세는 칸을 찾은 뒤 건네기 단추 하나만 금빛.
          give.toggleAttribute('data-todo',app.state.tier==='t1');
          content.append(give);
        }
      }
    }
    dialog.addEventListener('close',()=>{
      delete trip.open; app.save(); originalNav.append(music.button); dialog.remove();
      if(toBook)finish();else back();
    },{once:true});
    trip.open=true; app.save();dialog.showModal();
    if(trip.arrived) lab(); else if(trip.fitted.length===3) camera(); else workshop();
    title.focus({preventScroll:true});
  }
  BO.returnVoyage={open,ownPhotos,print,photoTitle,albumButton,roadBook,labPhoto,pinnedIndex,pinPhoto};
})();
