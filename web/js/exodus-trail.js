/* 탐험대가 수첩 조각을 돌려 기록을 잇는 놀이. 판의 길은 실제 지리가 아니다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const friends = [['choeon', '최온'], ['hyu', '휴'], ['onwoo', '온우']];
  // 각 경로는 왼쪽에서 들어와 오른쪽으로 나간다. 배열의 값은 4열 판에서의 칸 번호다.
  const spreads = [
    {title:'홍해 건너편', range:'출 14–15장', theme:'sea', path:[4, 5, 1, 2, 6, 7], pins:[1, 3, 5],
      entries:[
        ['바다 앞에 갇히다', '출 14:5–14', '백성이 떠났다는 말을 듣고 바로와 그의 신하들이 마음이 변했다.'],
        ['바다 사이의 마른 길', '출 14:21–22', '양쪽에 물이 벽처럼 서 있는 사이로, 이스라엘 백성이 마른 바닥을 밟고 바다 한가운데를 지나갔다.'],
        ['소고를 든 미리암', '출 14:30–31, 15:20–21', '그날 하나님이 이스라엘을 애굽 사람의 손에서 구원하셨다. 미리암과 여인들이 바닷가에서 소고를 들고 춤춘다.']
      ]},
    {title:'광야의 샘', range:'출 15–17장', theme:'sand', path:[8, 4, 5, 9, 10, 6, 2, 3], pins:[1, 4, 7],
      entries:[
        ['엘림의 샘과 종려나무', '출 15:27', '샘가의 물결과 흔들리는 종려나무 잎 아래에 야영지가 보인다.'],
        ['아침에 거두는 만나', '출 16:13–18', '이슬이 걷힌 뒤 땅 위의 작은 것들을 사람들이 각자의 그릇에 담는다.'],
        ['바위에서 흐른 물', '출 17:5–6', '호렙의 바위에서 나온 물이 메마른 자갈 사이로 흘러간다.']
      ]},
    {title:'시내산의 기록', range:'출 20–32장', theme:'mount', path:[0, 4, 8, 9, 5, 6, 10, 11], pins:[2, 4, 7],
      entries:[
        ['십계명을 듣는 백성', '출 20:1–21'],
        ['시내산에서 맺은 언약', '출 24:3–8'],
        ['금송아지', '출 32:1–8']
      ]},
    {title:'성막의 마지막 장', range:'출 34–40장', theme:'weave', path:[8, 9, 5, 4, 0, 1, 2, 6, 10, 11], pins:[2, 6, 9],
      entries:[
        ['두 돌판을 들고 내려오는 모세', '출 34:28–30', '모세가 돌판 둘을 들고 산에서 내려온다.'],
        ['성막을 짓는 손길', '출 36:8–13'],
        ['장막 위에 머문 구름', '출 40:34–38', '성막 위에 구름이 머물고 주위에 이스라엘 진영이 보인다.']
      ]}
  ];
  // 출 24:3–8 · BO.wildScripture에 명시한 고정 KorRV 원문.
  const covenantVerses = {
    "24:3": "모세가 와서 여호와의 모든 말씀과 그 모든 율례를 백성에게 고하매 그들이 한 소리로 응답하여 가로되 여호와의 명하신 모든 말씀을 우리가 준행하리이다",
    "24:4": "모세가 여호와의 모든 말씀을 기록하고 이른 아침에 일어나 산 아래 단을 쌓고 이스라엘 십이 지파대로 열두 기둥을 세우고",
    "24:5": "이스라엘 자손의 청년들을 보내어 번제와 소로 화목제를 여호와께 드리게 하고",
    "24:6": "모세가 피를 취하여 반은 양푼에 담고 반은 단에 뿌리고",
    "24:7": "언약서를 가져 백성에게 낭독하여 들리매 그들이 가로되 여호와의 모든 말씀을 우리가 준행하리이다",
    "24:8": "모세가 그 피를 취하여 백성에게 뿌려 가로되 이는 여호와께서 이 모든 말씀에 대하여 너희와 세우신 언약의 피니라"
  };
  const covenant = spreads[2].entries[1];
  const studies = [
    {entry:spreads[3].entries[0], label:'두 돌판 그림 살펴보기', css:'ts-entry', notes:'tabletNotes', origin:'tabletOrigin', open:BO.tabletStudy.open},
    {entry:spreads[3].entries[1], label:'천 가장자리 살펴보기', css:'cs-entry', notes:'curtainNotes', origin:'curtainOrigin', open:BO.curtainStudy.open},
    {entry:spreads[1].entries[0], label:'엘림 물샘 다시 찾기', css:'elim-entry', notes:'elimNotes', origin:'elimOrigin', open:BO.elimStudy.open},
    {entry:spreads[1].entries[1], label:'만나 들판 다시 살피기', css:'manna-entry', notes:'mannaNotes', origin:'mannaOrigin', open:BO.mannaRecord.open},
    {entry:spreads[1].entries[2], label:'반석 물길 다시 찾기', css:'rock-entry', notes:'rockNotes', origin:'rockOrigin', open:BO.rockRecord.open},
    {entry:spreads[0].entries[0], label:'진영 앞뒤 살피기', css:'coast-entry', notes:'coastNotes', origin:'coastOrigin', open:BO.coastRecord.open},
    {entry:spreads[0].entries[1], label:'휴와 마른 길 살피기', css:'passage-entry', notes:'passageNotes', origin:'passageOrigin', open:BO.passageRecord.open},
    {entry:spreads[0].entries[2], label:'온우와 소고 두드리기', css:'miriam-entry', notes:'miriamNotes', origin:'miriamOrigin', open:BO.miriamRecord.open},
    {entry:spreads[2].entries[0], label:'온우와 같은 자리 비교하기', css:'sinai-entry', notes:'sinaiNotes', origin:'sinaiOrigin', open:BO.sinaiRecord.open},
    {entry:spreads[2].entries[2], label:'금송아지의 세 현장 살피기', css:'calf-entry', notes:'calfNotes', origin:'calfOrigin', open:BO.calfRecord.open}
  ];
  const guideNames=['발자국','물방울','두 기록','고리'];
  const guideHints=['건너편까지 두 발자국을 따라가 봐.','샘에서 나온 물방울을 따라가 봐.','두 기록이 같은 길로 이어지는지 봐.','맞닿은 두 고리에서 다음 끈을 살펴봐.'];
  const keyOf=entry=>spreads.flatMap(st=>st.entries).indexOf(entry);
  function badge(index){
    return el('span',{class:'xt-mark xt-mark-'+spreads[index].theme,'aria-hidden':'true'},el('i'),el('i'));
  }
  // 조각에는 실제로 살핀 기록만, 수첩 제목에는 얻은 기록의 작은 삽화를 보여 준다.
  function memory(entry,s,cover=false){
    const i=keyOf(entry);
    const wild=app.state.wilderness;
    const photo=(src,description)=>el('img',{class:'xt-memory',src,alt:'',title:description,'aria-hidden':'true',draggable:'false'});
    const sea=key=>photo(BO.redSeaImages?.[key]||'./assets/red-sea/'+key+'.webp',entry[0]);
    const thumbnail=(paint,region)=>{
      const source=el('canvas',{}),thumb=el('canvas',{class:'xt-memory',width:144,height:96,'aria-hidden':'true'});
      paint(source);
      const [x,y,w,h]=region||[(source.width-1.5*source.height)/2,0,source.height*1.5,source.height];
      thumb.getContext('2d')?.drawImage(source,x,y,w,h,0,0,144,96);
      return thumb;
    };
    if(i===0&&(cover||s.coastNotes?.marked||app.state.redSea?.seen))return sea('shore');
    // 행렬 정지 그림(crowd-21)은 왼쪽에만 물벽이 있어, 글이 '양쪽에 물이 벽처럼'(출 14:22)인 이 칸에는 두 물벽 그림을 쓴다.
    if(i===1&&(cover||app.state.redSeaPhotos||s.passageNotes?.seen||app.state.redSea?.looked))return sea('walls');
    if(i===2&&(cover||s.miriamNotes?.beat===3||app.state.redSea?.beat===3))return sea('drum');
    if(i===3||i===4){
      const id=i===3?'elim':'manna';
      if(cover||(i===3?s.elimNotes?.water:s.mannaNotes?.grainMarked)||wild?.sketches?.[id]?.done||
        wild?.earned?.[wild.stageIds?.indexOf(id)]){
        return thumbnail(canvas=>BO.drawWilderness(canvas,id,true));
      }
    }
    if(i===5&&(cover||wild?.earned?.[wild.stageIds?.indexOf('rock')]))return photo(BO.rephidimImages?.stream||'./assets/rephidim/stream.webp','답사한 물길');
    if(i===6){
      const witness=BO.returnVoyage.ownPhotos().find(p=>p.scene==='witness');
      const at=BO.sinaiField.point(s.sinaiNotes?.record,witness?.xy);
      if(at||cover){
        const image=BO.sinaiField.crop('witness',at||BO.sinaiField.views.witness.aim);
        image.classList.add('xt-memory');image.setAttribute('aria-hidden','true');return image;
      }
    }
    if(i===7&&(cover||s.covenantVerse))return el('span',{class:'xt-memory xt-scroll-cover','aria-hidden':'true'},app.icon('bookline'));
    if(i===8&&(cover||wild?.earned?.[wild.stageIds?.indexOf('calf')]))return photo(BO.calfImages?.rings||'./assets/calf/rings.webp','산 아래 기록'); // 출 32:1–8 칸이라 32:2–3 금고리 그림 (깨진 돌판은 32:19, 12-16 별도 검증)
    if(i===9&&(cover||s.tabletNotes?.marks?.length))return thumbnail(canvas=>BO.tabletArt.draw(canvas));
    if(i===10&&(cover||s.curtainNotes?.observed))return el('span',{class:'xt-memory xt-swatches','aria-hidden':'true'});
    if(i===11&&(cover||s.tentRecord?.campMark))return thumbnail(canvas=>BO.tabernacleRecord.drawMap(canvas,false),[179,75,261,174]);
    return null;
  }
  function markVisited(entry,s){
    s.lastOpened=keyOf(entry);
  }
  // 손을 놓기 전의 움직임은 미리 보기다. 세로 스크롤이나 긴 누름은 회전으로 세지 않는다.
  function rotateInput(node,index,turn,describe){
    let pointer,skip=false;
    function reset(){
      node.classList.remove('xt-left','xt-right');
      pointer=null;
    }
    node.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||node.disabled)return;
      skip=false;pointer={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp};
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener('pointermove',e=>{
      if(pointer?.id!==e.pointerId)return;
      const x=e.clientX-pointer.x;
      node.classList.toggle('xt-left',x<=-12);node.classList.toggle('xt-right',x>=12);
    });
    node.addEventListener('pointerup',e=>{
      if(pointer?.id!==e.pointerId)return;
      const x=e.clientX-pointer.x,y=e.clientY-pointer.y;
      skip=Math.hypot(x,y)>=12||e.timeStamp-pointer.time>=550;
      reset();
      if(!skip&&e.pointerType==='touch'){
        skip=true;turn(index,1);return;
      }
      if(!skip)return;
      if(Math.abs(x)>=12&&Math.abs(x)>Math.abs(y))turn(index,x>0?1:-1);
      else describe(index);
    });
    node.addEventListener('lostpointercapture',reset);
    node.addEventListener('contextmenu',e=>e.preventDefault());
    node.addEventListener('click',e=>{
      if(!skip||!e.detail)turn(index,1);
      skip=false;
    });
    node.addEventListener('keydown',e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();if(!e.repeat)turn(index,e.key==='ArrowLeft'?-1:1);
    });
  }
  function placeInput(choice,slot,apply){
    let start,ghost,over=false,skip=false;
    function clear(){
      slot.classList.remove('xt-open');ghost?.remove();ghost=null;start=null;over=false;
    }
    choice.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      skip=false;start={id:e.pointerId,x:e.clientX,y:e.clientY};
      choice.setPointerCapture(e.pointerId);
    });
    choice.addEventListener('pointermove',e=>{
      if(e.pointerId!==start?.id||(!ghost&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<9))return;
      if(!ghost){
        ghost=el('span',{class:'xt-float','aria-hidden':'true'},choice.textContent);
        choice.closest('.xt-screen').append(ghost);
      }
      ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
      const r=slot.getBoundingClientRect();
      over=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
      slot.classList.toggle('xt-open',over);
    });
    choice.addEventListener('pointerup',e=>{
      if(e.pointerId!==start?.id)return;
      const drop=over;skip=!!ghost;clear();if(drop)apply();
    });
    choice.addEventListener('lostpointercapture',clear);
    choice.addEventListener('click',e=>{if(skip&&e.detail)e.stopImmediatePropagation();skip=false;},true);
  }
  const sides = ['위', '오른쪽', '아래', '왼쪽'];
  const opposite = side => (side + 2) % 4;
  function direction(a, b) { return [-4, 1, 4, -1].indexOf(b - a); }
  function layout(spread, flipped) {
    const path = spread.path.map(cell => flipped ? (2 - Math.floor(cell / 4)) * 4 + cell % 4 : cell);
    return path.map((cell, i) => {
      const inlet = i ? direction(cell, path[i - 1]) : 3;
      const outlet = i + 1 < path.length ? direction(cell, path[i + 1]) : 1;
      const period = opposite(inlet) === outlet ? 2 : 4;
      return {cell, inlet, outlet, period};
    });
  }
  function newPage(spread, index, flipped) {
    const tiles = layout(spread, flipped);
    return {flipped, turns:0, found:0, rotation:tiles.map((tile, i) =>
      i === 0 && index === 0 && !flipped ? 0 : (i * 3 + index + (flipped ? 2 : 1)) % tile.period)};
  }
  function validPage(page, spread) {
    if (!page || typeof page.flipped !== 'boolean' || !Number.isSafeInteger(page.turns) || page.turns < 0 ||
        !Number.isInteger(page.found) || page.found < 0 || page.found > 3 || !Array.isArray(page.rotation)) return false;
    const tiles = layout(spread, page.flipped);
    return page.rotation.length === tiles.length && tiles.every((t, i) => Number.isInteger(page.rotation[i]) && page.rotation[i] >= 0 && page.rotation[i] < t.period);
  }
  function state() {
    let s = app.state.exodusTrail;
    if (!s || !Array.isArray(s.pages) || !Number.isInteger(s.index) || !spreads[s.index]) s = app.state.exodusTrail = {index:0, pages:[]};
    s.pages.length = spreads.length;
    spreads.forEach((spread, i) => {
      if (!validPage(s.pages[i], spread)) s.pages[i] = newPage(spread, i, false);
    });
    if (!Array.isArray(s.best)) s.best = [];
    return s;
  }
  function btn(text, action, cls) {
    // 밀어서 돌리거나 카드를 내려놓은 첫 탭도 놓치지 않는다.
    return app.tapAfterDrag(el('button',{type:'button',class:cls,on:{click:action}},text));
  }
  // 두 돌판 사진에서 열어도 수첩에 꽂은 책갈피를 그대로 사용한다.
  function covenantScroll(s,finish){
    const ref=Object.hasOwn(covenantVerses,s.covenantVerse)?s.covenantVerse:'24:3';
    s.covenantVisited=true;app.save();
    app.openFieldScroll('24:3–8',covenantVerses,ref,finish,{
      title:covenant[0],bookmark(verse){s.covenantVerse=verse;app.save();}
    });
    const dialog=document.querySelector('dialog.xt-bookmarked-scroll[open]');
    if(!dialog)return;
    dialog.classList.add('xt-covenant-open');
    dialog.querySelector('.xt-ribbon-tip').textContent='절 번호를 누르거나 글을 길게 눌러 책갈피를 꽂아요.';
    // 글을 위로 밀어 읽으면 책갈피가 바뀌지 않는다.
    for(const row of dialog.querySelectorAll('.wf-verse')){
      let start;
      row.addEventListener('pointerdown',e=>{
        if(e.isPrimary&&e.button===0&&!e.target.closest('button'))start={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId};
      });
      row.addEventListener('pointermove',e=>{
        if(e.pointerId===start?.id&&Math.hypot(start.x-e.clientX,start.y-e.clientY)>10)start=null;
      });
      row.addEventListener('pointercancel',()=>{start=null;});
      row.addEventListener('pointerup',e=>{
        if(e.pointerId===start?.id&&e.timeStamp-start.t>=420)row.querySelector('.xt-verse-ribbon').click();
        start=null;
      });
    }
  }
  function recordReference(entry, s, source, openEnding) {
    if (entry === spreads[3].entries[2]) {
      return el('div',{class:'ts-record-entry'},app.refChip(entry[1]),
        btn('머문 진영과 떠난 행렬 비교하기',()=>openEnding(source),'tent-entry'));
    }
    const study = studies.find(item => item.entry === entry);
    if (study) {
      const link=btn(study.label,()=>openStudy(study,s,source,link),study.css);
      link.setAttribute('aria-haspopup','dialog');
      const card=el('div',{class:'ts-record-entry'},app.refChip(entry[1]),link);
      if(study.notes==='calfNotes'){
        const note='시내산 본편과 따로 기록해요.';
        link.setAttribute('aria-description',note);
        card.append(el('span',{class:'xt-activity'},note));
      }
      return card;
    }
    if (entry !== covenant) return app.refChip(entry[1]);
    const seal = btn('', read, 'xt-covenant-seal');
    seal.append(app.icon('bookline'), el('span', {}, '출 24:3–8 두루마리 열기'));
    seal.setAttribute('aria-haspopup','dialog');
    function read() {
      markVisited(entry,s);
      seal.focus({preventScroll:true});
      s.covenantReading = source;
      app.save();
      covenantScroll(s,()=>{
        delete s.covenantReading;
        app.save();seal.closest('.xt-screen')?.dispatchEvent(new CustomEvent('xt-reprint'));
      });
    }
    return seal;
  }

  function openStudy(study, s, source, link) {
    if (!s[study.notes] || typeof s[study.notes] !== 'object') s[study.notes] = {};
    if (s[study.origin] !== source) delete s[study.notes].reading;
    for (const other of studies) delete s[other.origin];
    delete s.covenantReading;
    s[study.origin] = source;markVisited(study.entry,s);
    app.save();
    study.open(s[study.notes], () => {
      delete s[study.origin];
      if (link) {
        app.save();
        const detail = link.closest('details');
        if (detail) detail.open = true;
        // 고침 128 (12-22): 단추를 먼저 고르고 그림을 새로 붙인다. 띠 그림에서 들어온 때는 xt-reprint가 새 띠 그림을 고르므로, 뒤에 고르면 그 자리를 빼앗는다.
        link.focus({preventScroll:true});
        link.closest('.xt-screen')?.dispatchEvent(new CustomEvent('xt-reprint'));
        return;
      }
      if (s.book === undefined) s.book = true;
      app.save();
      app.openExodusTrail();
    }, link ? '기록으로 돌아가기' : '길 잇기 수첩');
  }
  function previewTablets() { openStudy(studies[0], state(), 'direct'); }
  function previewCurtains() { openStudy(studies[1], state(), 'direct'); }
  function previewElim() { openStudy(studies[2], state(), 'direct'); }
  function previewManna() { openStudy(studies[3], state(), 'direct'); }
  function previewRock() { openStudy(studies[4], state(), 'direct'); }
  function previewCoast() { openStudy(studies[5], state(), 'direct'); }
  function previewPassage() { openStudy(studies[6], state(), 'direct'); }
  function previewMiriam() { openStudy(studies[7], state(), 'direct'); }
  function previewSinai() { openStudy(studies[8], state(), 'direct'); }
  function previewCalf() { openStudy(studies[9], state(), 'direct'); }
  function resumeReading(s, source) {
    for (const study of studies) {
      if (s[study.origin] !== source) continue;
      const link = document.querySelector('.xt-screen .' + study.css);
      if (link) {
        link.closest('details').open = true;
        link.scrollIntoView({block:'nearest'});
        link.click();
        return;
      }
      delete s[study.origin];
      app.save();
    }
    if (s.covenantReading !== source) return;
    const seal = document.querySelector('.xt-screen .xt-covenant-seal');
    if (!seal) { delete s.covenantReading; app.save(); return; }
    const detail = seal.closest('details');
    if (detail) detail.open = true;
    seal.scrollIntoView({block:'nearest'});
    seal.click();
  }

  function previewCovenant(leave) {
    const s = state();
    function back() {
      // 처음 읽은 아이에게는 빈 일지를 열고, 놀이하던 아이는 저장된 화면으로 보낸다.
      if (s.book === undefined) s.book = true;
      delete s.covenantReading;
      app.save();
      app.openExodusTrail();
    }
    const compare=btn('두 돌판 사진 잇기 · 출 34장',()=>openStudy(studies[0],s,'preview',compare),'ts-entry');
    app.show(el('main',{class:'screen xt-screen xt-mount xt-covenant-preview'},
      el('nav',{class:'xt-nav'},btn('탐험 입구',leave,'xt-link'),btn('길 잇기 수첩',back,'xt-link')),
      el('div',{class:'xt-scroll'},el('article',{class:'xt-reading-card'},
        el('p',{},'시내산의 기록 · 말씀 미리보기'),el('h1',{},covenant[0]),
        el('p',{},'원문을 펼쳐 읽고, 다시 찾고 싶은 절에 책갈피를 꽂아요.'),
        recordReference(covenant,s,'preview'),compare))));
    resumeReading(s,'preview');
  }

  function open(leave, fromSea, fromWilderness, showMountainNotes, directEnding, tour) {
    const s = state();
    if (fromSea || fromWilderness || showMountainNotes) {
      delete s.endingOpen; delete s.endingOrigin;
      for (const study of studies) delete s[study.origin];
      delete s.covenantReading;
    }
    if (fromWilderness && !showMountainNotes && s.index < 2 && s.review === undefined) { s.index = 2; s.book = false; }
    if (fromSea && s.index === 0 && !s.book && s.review === undefined) s.index = 1;
    function ending(origin) {
      if (!s.tentRecord || typeof s.tentRecord !== 'object') s.tentRecord = {};
      if (!s.endingOpen || origin !== s.endingOrigin) delete s.tentRecord.reading;
      s.endingOpen = true;markVisited(spreads[3].entries[2],s);
      s.endingOrigin = origin;
      app.save();
      function clearEnding() {
        delete s.endingOpen; delete s.endingOrigin;
        delete s.tentRecord.reading; delete s.tentRecord.seal;
        app.save();
      }
      function finish() {
        clearEnding();
        if (location.hash === '#tabernacle') history.replaceState(null, '', '#exodus');
        if (!origin) { notebook(true); return; }
        if (origin === 'board') board(false);
        else if (origin === 'review') restore(false);
        else notebook(false);
        const link = document.querySelector('.xt-screen .tent-entry');
        if (link) {
          link.closest('details').open = true;
          link.focus();
        }
      }
      const label = origin ? '기록으로 돌아가기' : count() === 12 ? '완성한 수첩 열기' : '수첩 열기';
      if (tour) {
        // 후반 원정: 사진을 건넨 뒤에는 수첩에 남은 사진으로, 그 전에는 원정 화면으로 돌아간다.
        BO.tabernacleRecord.open(s.tentRecord, () => { clearEnding(); (s.tentRecord.trip?.delivered ? tour.end : leave)(); },
          () => { clearEnding(); leave(); }, '원정 화면으로', tour);
        return;
      }
      BO.tabernacleRecord.open(s.tentRecord, finish, () => { clearEnding(); leave(); }, label);
    }
    function recordedEntries(i) {
      const complete=cleared(i) || (i===0 && app.state.redSea?.finished===true);
      const fields=i===1?['elim','manna','rock']:i===2?['sinai',null,'calf']:[];
      return spreads[i].entries.filter((_,k)=>complete || k<s.pages[i].found ||
        (fields[k] && app.wilderness.hasRecord(fields[k])));
    }
    function recordCount(i) { return recordedEntries(i).length; }
    function count() { return spreads.reduce((n, _, i) => n + recordCount(i), 0); }
    function cleared(i) { return Number.isSafeInteger(s.best[i]) && s.best[i] >= 0; }
    function notebook(focus) {
      s.book = true; app.save();
      const heading = el('h1', {tabindex:'-1'}, count() === 12 ? '완성한 출애굽기 수첩' : '탐험대의 출애굽기 수첩');
      const list = el('div', {class:'xt-pages'});
      let mountainHeading,last;
      if (count() === 12) {
        if (s.restored) list.append(el('p', {class:'xt-restored'}, '열두 기록을 시간 순서로 복원했어요.'));
        // 아이 흉내 52판 (12-17): 복원하다가 위 '홍해 본편'으로 나가 '시내산 수첩으로' 돌아오면 하던 자리(s.review)가 남아 있어도
        // 단추가 '열두 기록 복원하기'라 누르면 처음부터 다시 꽂았다. 책갈피가 없으면 하던 자리에서 잇는다.
        const progress=[s.reviewBookmark,s.review].find(n=>Number.isInteger(n)&&n>0&&n<12)||0;
        list.append(btn(progress?'복원 이어 하기 · '+progress+' / 12':s.restored ? '열두 기록 다시 섞기' : '열두 기록 복원하기', () => {
          s.review = progress;delete s.reviewBookmark;restore(true);
        }, 'xt-primary'));
      }
      // 직접 찾아본 활동은 길 잇기에서 얻는 열두 장의 수를 바꾸지 않는다.
      function studyNote(key,action){
        if(key===9&&s.tabletNotes?.marks?.length){
          return '온우의 사진 · '+s.tabletNotes.marks.length+'/3　빈칸 · '+(s.tabletNotes.fields?.length||0)+'/3';
        }
        if(key===10){
          const c=s.curtainNotes,knots=c?.knots;
          const hooks=c?.observed?'금 갈고리 · '+(knots===7?'세 곳':knots===3?'가운데와 위':knots===5?'가운데와 아래':'가운데'):'';
          const band=BO.weaveStudy.finishedOf(c);
          if(!action)return hooks||band;
          if(!band)return hooks;
          return [hooks,BO.weaveStudy.record(band,()=>{
            c.ribbonPage=band.found?'kept':'remember';
            action.dataset.fromBand='true';
            action.click();
          })];
        }
        return '';
      }
      const visits=studies.slice(0,2).filter((study,i)=>studyNote(9+i)&&!recordedEntries(3).includes(study.entry));
      if(visits.length){
        const extra=el('details',{class:'xt-study-visit'},el('summary',{},'따로 해 본 활동 · 길 잇기 기록과 별개'));
        extra.open=true;
        for(const study of visits)extra.append(recordReference(study.entry,s,'book',ending));
        list.append(extra);
      }
      spreads.forEach((spread, i) => {
        const available = recordCount(i);
        const group = el('section', {class:'xt-entry'}, el('h2', {},badge(i),spread.title), el('small', {}, spread.range));
        group.dataset.section=i;
        if(i===2) { mountainHeading=group.querySelector('h2'); mountainHeading.tabIndex=-1; }
        for (const entry of recordedEntries(i)) {
          const detail=el('details',{},el('summary',{},entry[0]),recordReference(entry,s,'book',ending),entry[2]?el('p',{},entry[2]):null);
          detail.dataset.key=keyOf(entry);group.append(detail);
          if(keyOf(entry)===s.lastOpened)last=detail;
        }
        if (i === 3 && (cleared(i) || s.tentRecord)) group.append(btn('성막의 두 기록 다시 보기', () => ending(), 'xt-action'));
        if (i === 2) group.append(btn('시내산 본편 답사', app.openSinai, 'xt-action'));
        if (i === 1) group.append(btn('광야 본편 답사', app.openWilderness, 'xt-action'));
        if (available < 3) group.append(el('p', {}, '남은 기록 ' + (3 - available) + '장'));
        if (i === 0 || recordCount(i - 1) === 3) group.append(btn(cleared(i) ? '이 판 다시 맞추기' : '이 판 이어 맞추기', () => {
          if (cleared(i) && s.pages[i].rotation.every(n => n === 0)) s.pages[i] = newPage(spread, i, !s.pages[i].flipped);
          s.index = i; board(true);
        }, 'xt-action'));
        list.append(group);
      });
      app.show(el('main', {class:'screen xt-screen xt-book'}, el('nav', {class:'xt-nav'}, btn('탐험 입구', leave, 'xt-link'), btn('홍해 본편', app.openRedSea, 'xt-link'), btn('놀이판', () => board(true), 'xt-link')),
        el('div', {class:'xt-scroll'}, el('header', {class:'xt-head'}, el('p', {}, '『탐험대 이야기』'), heading, el('p', {}, '모은 기록 ' + count() + ' / 12')), list)));
      let shortcut;
      function updatePrints(){
        shortcut?.remove();
        for(const detail of list.querySelectorAll('details[data-key]')){
          const key=Number(detail.dataset.key),entry=spreads[Math.floor(key/3)].entries[key%3];
          const summary=detail.querySelector('summary');
          summary.querySelector('.xt-memory')?.remove();
          const photo=memory(entry,s,true);if(photo)summary.prepend(photo);
          if(key===s.lastOpened)last=detail;
        }
        for(const action of list.querySelectorAll('.ts-entry,.cs-entry')){
          const note=studyNote(action.classList.contains('ts-entry')?9:10,action);
          action.parentNode.querySelector('.xt-activity')?.remove();
          if(note)action.after(el('span',{class:'xt-activity'},note));
          if(action.dataset.fromBand){
            delete action.dataset.fromBand;
            action.parentNode.querySelector('.loom-stamp')?.focus();
          }
        }
        if(last){
          shortcut=btn('이어서 보기 · '+last.querySelector('summary').textContent,()=>{
            last.open=true;last.scrollIntoView({block:'nearest'});
            last.querySelector('button')?.click();
          },'xt-action xt-continue');
          list.prepend(shortcut);
        }
      }
      updatePrints();list.closest('.xt-screen').addEventListener('xt-reprint',updatePrints);
      if(showMountainNotes&&!focus)mountainHeading.focus();
      else if (focus) heading.focus({preventScroll:true});
    }
    function restore(focus) {
      if (!Number.isInteger(s.review) || s.review < 0 || s.review >= 12 || count() !== 12) {
        delete s.review; notebook(focus); return;
      }
      app.save();
      const index = Math.floor(s.review / 3), target = s.review % 3;
      const spread = spreads[index], entries = spread.entries;
      const heading = el('h1', {tabindex:'-1'}, spread.title);
      const feedback = el('p', {class:'xt-message', role:'status'}, '흩어진 기록을 일어난 순서대로 다시 꽂아 봐.');
      const remaining = el('div', {class:'xt-picks'});
      const slot=el('div',{class:'xt-slot'},badge(index),el('span',{},(target+1)+'번째 자리 · 카드를 짚거나 여기로 끌어요.'));
      const steps=el('div',{class:'xt-progress','aria-label':'기록 복원 진행 상황'},spreads.map((spread,i)=>
        el('span',{class:i<index?'xt-set':i===index?'xt-current':''},badge(i),Math.max(0,Math.min(3,s.review-i*3))+'/3')));
      const placed = el('ol', {class:'xt-placed', 'aria-label':'복원한 순서'}, entries.slice(0, target).map(entry => el('li', {}, entry[0])));
      const order = index % 2 ? [1,2,0] : [2,0,1];
      order.filter(i => i >= target).forEach(i => {
        const entry = entries[i];
        function place(){
          if (i !== target) {
            choice.classList.add('xt-defer');slot.classList.add('xt-retry');
            feedback.textContent = '온우 · 이 기록은 ' + entry[1] + '에 있어. 먼저 ' + entries[target][1] + '의 기록을 찾아봐.';
            return;
          }
          if (++s.review === 12) {
            delete s.review;delete s.reviewBookmark;s.restored = true; notebook(true);
          } else restore(true);
        }
        const choice=btn(entry[0],place,'xt-action');
        choice.setAttribute('aria-label',entry[0]);
        const photo=memory(entry,s);if(photo)choice.prepend(photo);
        placeInput(choice,slot,place);
        remaining.append(el('div', {}, choice, el('details', {}, el('summary', {}, '장절 보기'), recordReference(entry,s,'review',ending))));
      });
      app.show(el('main', {class:'screen xt-screen xt-' + spread.theme},
        el('nav', {class:'xt-nav'}, btn('탐험 입구', leave, 'xt-link'), btn('홍해 본편', app.openRedSea, 'xt-link'), btn('내 수첩', () => { s.reviewBookmark=s.review;delete s.review;notebook(true); }, 'xt-link')),
        el('div', {class:'xt-scroll'}, el('header', {class:'xt-head'}, el('p', {}, '『탐험대 이야기』 기록 복원 · ' + s.review + ' / 12'), heading), steps, placed, feedback, slot, remaining)));
      if (focus) heading.focus({preventScroll:true});
    }
    function board(focus) {
      s.book = false;
      const index = s.index, spread = spreads[index], page = s.pages[index], tiles = layout(spread, page.flipped);
      const heading = el('h1', {tabindex:'-1'}, spread.title);
      const cells = el('div', {class:'xt-grid', role:'group', 'aria-label':'돌려서 잇는 수첩 조각'});
      const landscape=[BO.redSeaImages?.walls||'./assets/red-sea/walls.webp',BO.rephidimImages?.stream||'./assets/rephidim/stream.webp',
        BO.sinaiField.source('witness'),null][index];
      if(landscape)cells.style.backgroundImage='linear-gradient(#14363848,#14363880),url("'+landscape+'")';
      const buttons = [], lines = [], signs=[], angles=page.rotation.slice();
      const small=app.state.tier==='t1';
      let hinted=false;
      // 그리기 모드에서는 아이가 내민 방향이 실제 다음 변과 맞을 때만 한 조각을 돌린다.
      // 첫 시도 때부터 누르기와 방향키도 쓸 수 있고, 이동 시간을 제한하지 않는다.
      let tracing=false,stroke=null,swallow=false;
      const tracingTip='빛나는 칸에서 다음 칸 쪽으로 밀어 봐. 끝 칸에서는 오른쪽 끝까지 밀어 봐.';
      const trace=btn('손으로 길 잇기',()=>{
        tracing=!tracing;trace.setAttribute('aria-pressed',String(tracing));
        trace.textContent=tracing?'한 칸씩 돌리기':'손으로 길 잇기';
        cells.classList.toggle('xt-draw',tracing);
        const n=page.rotation.findIndex(r=>r!==0);
        if(n>=0){
          signs[n].hidden=!tracing&&!hinted&&app.state.tier==='t3';
          buttons[n].classList.toggle('xt-hint',tracing);
        }
        message.textContent=tracing?tracingTip:'조각을 누르면 오른쪽, 왼쪽으로 밀면 반대로 돌아가.';
        cells.scrollIntoView({block:'nearest'});
      },'xt-action xt-trace');
      trace.setAttribute('aria-pressed','false');
      function nextTile(){
        return page.rotation.findIndex(r=>r!==0);
      }
      function traceMove(e){
        if(stroke?.id!==e.pointerId)return;
        const n=nextTile();if(n<0)return;
        const rect=buttons[n].getBoundingClientRect();
        const dx=(e.clientX-rect.x)/rect.width-.5,dy=(e.clientY-rect.y)/rect.height-.5;
        if(!stroke.entered){
          if(Math.max(Math.abs(dx),Math.abs(dy))<=.36)stroke.entered=true;
          return;
        }
        if(Math.hypot(stroke.x-e.clientX,stroke.y-e.clientY)<14||Math.max(Math.abs(dx),Math.abs(dy))<.36)return;
        const side=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0);
        if(side!==tiles[n].outlet){
          buttons[n].classList.add('xt-wrong');
          message.textContent='이쪽에는 다음 길이 없어요. 빛나는 칸의 다른 쪽으로 이어 봐요.';
          return;
        }
        buttons[n].classList.remove('xt-wrong');
        const delta=tiles[n].period-page.rotation[n];
        turn(n,delta===3?-1:delta);
        stroke.entered=false;stroke.x=e.clientX;stroke.y=e.clientY;
        const at=nextTile();
        if(at!==-1)buttons[at].classList.add('xt-hint');
      }
      cells.addEventListener('pointerdown',e=>{
        swallow=false;
        if(!tracing||!e.isPrimary||e.button!==0)return;
        const n=nextTile();if(n<0)return;
        swallow=true;e.stopPropagation();
        const on=buttons.indexOf(e.target.closest('.xt-cell'));
        if(on!==n&&!(n>0&&on===n-1)){
          message.textContent='빛나는 조각 안에서 시작해 봐.';return;
        }
        stroke={id:e.pointerId,x:e.clientX,y:e.clientY,entered:on===n};
        cells.setPointerCapture(e.pointerId);
      },true);
      cells.addEventListener('pointermove',traceMove);
      cells.addEventListener('pointerup',e=>{
        traceMove(e);stroke=null;
        cells.querySelector('.xt-wrong')?.classList.remove('xt-wrong');
      });
      cells.addEventListener('lostpointercapture',()=>{stroke=null;});
      cells.addEventListener('click',e=>{
        if(swallow&&e.detail)e.stopImmediatePropagation();swallow=false;
      },true);
      const undo=btn('한 수 되돌리기',()=>{
        const move=page.lastTurn;
        if(!validMove(move)||page.rotation.every(r=>!r))return;
        delete page.lastTurn;page.rotation[move.n]=move.before;angles[move.n]=move.before;
        update(move.n);buttons[move.n].focus({preventScroll:true});
        message.textContent='방금 돌린 조각을 되돌렸어요. 모은 기록은 그대로예요.';
      },'xt-action');
      function validMove(move){
        return Number.isInteger(move?.n)&&tiles[move.n]&&Number.isInteger(move.before)&&move.before>=0&&move.before<tiles[move.n].period;
      }
      function turn(n,delta){
        if(buttons[n].disabled)return;
        const before=page.rotation[n],period=tiles[n].period;
        page.lastTurn={n,before};page.rotation[n]=(before+delta+period)%period;
        angles[n]+=delta;page.turns++;update(n);
      }
      function describe(n){
        const t=tiles[n],r=page.rotation[n];
        message.textContent='휴 · 이 조각은 '+sides[(t.inlet+r)%4]+' · '+sides[(t.outlet+r)%4]+' 방향으로 이어져. 양옆으로 밀어 돌려 봐.';
      }
      const hints = btn('끊긴 조각 찾기', () => {
        const first = page.rotation.findIndex(n => n !== 0);
        if (first < 0) return;
        hinted=true;signs[first].hidden=false;buttons[first].focus();
        buttons[first].classList.add('xt-hint');
        message.textContent='휴 · '+guideHints[index]+' 빛나는 조각을 돌려 봐.';
      }, 'xt-action');
      const message = el('p', {class:'xt-message', role:'status', 'aria-live':'polite'});
      const stamps = el('div', {class:'xt-stamps'});
      const actions = el('div', {class:'xt-actions'});
      const left = tiles[0].cell, right = tiles[tiles.length - 1].cell;
      for (let cell = 0; cell < 12; cell++) {
        const n = tiles.findIndex(tile => tile.cell === cell);
        if (n < 0) { cells.append(el('span', {class:'xt-terrain', 'aria-hidden':'true'})); continue; }
        const tile = tiles[n], pin = spread.pins.indexOf(n);
        const node=el('button',{type:'button',class:'xt-cell','aria-keyshortcuts':'ArrowLeft ArrowRight'});
        rotateInput(node,n,turn,describe);
        const sign=badge(index);signs[n]=sign;node.append(sign);
        const drawn = el('span', {class:'xt-line', 'aria-hidden':'true'}, el('i', {class:'arm side-' + tile.inlet}), el('i', {class:'arm side-' + tile.outlet}));
        node.append(drawn, el('span', {class:'xt-pin', 'aria-hidden':'true'}, pin >= 0 ? String(pin + 1) : ''));
        if (cell === left || cell === right) node.append(el('span', {class:'xt-gate ' + (cell === left ? 'enter' : 'exit'), 'aria-hidden':'true'}, cell === left ? '시작' : '끝'));
        buttons[n] = node; lines[n] = drawn; cells.append(node);
      }
      const counter = el('span', {});
      function printPins(){
        spread.pins.forEach((n,i)=>{
          const pin=buttons[n].querySelector('.xt-pin');
          pin.querySelector('.xt-memory')?.remove();
          if(i<page.found){
            const image=memory(spread.entries[i],s);
            if(image)pin.append(image);
          }
        });
      }
      function update(turned) {
        let joined = page.rotation.findIndex(r => r !== 0);
        if (joined < 0) joined = tiles.length;
        const previous = page.found;
        const found = spread.pins.filter(i => i < joined).length;
        page.found = Math.max(previous, found);
        const finished = joined === tiles.length;
        if(finished){tracing=false;cells.classList.remove('xt-draw');}
        buttons.forEach((node, i) => {
          const r = page.rotation[i], t = tiles[i], pin = spread.pins.indexOf(i);
          lines[i].style.transform = 'rotate(' + angles[i] * 90 + 'deg)';
          node.classList.toggle('joined', i < joined);
          signs[i].hidden=i!==joined||(!tracing&&!hinted&&app.state.tier==='t3');
          node.classList.toggle('xt-hint',tracing&&i===joined);
          // 8~10세: 지금 돌릴 조각(발자국 표시가 있는 다음 조각) 하나만 금빛 테. 아이 흉내 32·40·41판은 원정을 마친 뒤 금빛
          // '출애굽기 수첩 열기'로 들어온 이 판에서 금빛이 없어 (다음 조각에는 작은 발자국 표시뿐) 모드 단추만 오갔다. 이으면 다음 조각으로, 다 이으면 거둔다.
          node.toggleAttribute('data-todo',small&&!finished&&i===joined);
          const inlet=sides[(t.inlet+r)%4], outlet=sides[(t.outlet+r)%4];
          node.setAttribute('aria-label', (Math.floor(t.cell / 4) + 1) + '행 ' + (t.cell % 4 + 1) + '열, ' +
            inlet + (inlet.endsWith('쪽') ? '과 ' : '와 ') + outlet + ' 연결' +
            (pin >= 0 ? ', 기록 ' + (pin + 1) : '') + (i < joined ? ', 이어짐' : '') +
            (!signs[i].hidden?', 다음 '+guideNames[index]:'')+', 돌리기');
          // 완성된 판은 기록을 읽거나 다음 판으로 간다.
          node.disabled = finished;
        });
        if (finished && (!cleared(index) || page.turns < s.best[index])) s.best[index] = page.turns;
        counter.textContent = '기록 ' + page.found + '/3 · ' + page.turns + '번 돌림';
        if (turned === undefined || previous !== page.found || finished) {
          printPins();stamps.replaceChildren();
          spread.entries.slice(0, page.found).forEach((entry, i) => {
            const detail = el('details', {}, el('summary', {}, String(i + 1) + ' · ' + entry[0]), recordReference(entry,s,'board',ending), entry[2] ? el('p', {}, entry[2]) : null);
            detail.open = i === page.found - 1;
            stamps.append(detail);
          });
        }
        message.textContent = finished ? '온우 · 세 기록이 이어졌어! 수첩에 붙여 둘게.' :
          page.found > previous ? '온우 · 새 기록을 찾았어! ' + spread.entries[page.found - 1][0] :
          turned === undefined ? '최온 · '+(small?guideNames[index]+(index===3?'를':'을')+' 따라가 봐. ':'')+'조각을 누르거나 양옆으로 밀어 길을 이어 봐.' :
          joined===0?'시작 선이 끊겼어요. 한 수 되돌리거나 첫 조각을 돌려요.':
          '시작에서 ' + joined + '칸 이어졌어요. 이어진 선은 금빛이에요.';
        actions.replaceChildren();
        if (finished) {
          const next = btn(index < spreads.length - 1 ? '다음 장 펼치기' : '성막의 두 기록 보기', () => {
            if (index === spreads.length - 1) ending();
            else { s.index++; board(true); }
          }, 'xt-primary');
          actions.append(next);
          if (turned !== undefined) { next.focus({preventScroll:true}); afterTap(() => reveal(next)); }
        } else {
          undo.disabled=!validMove(page.lastTurn);
          actions.append(hints,undo,trace);
        }
        app.save();
      }
      // 고침 112 (12-19, 가로 봇 148판 넷째): 가로로 낮은 화면 (844×390·844×340·568×320 등)에서는 판을 열면 첫 줄만 보여
      // 8~10세의 금빛 조각 (광야의 샘·성막의 마지막 장)이 화면 아래였고, 판을 다 이은 그때 금빛 '다음 장 펼치기'도 화면 아래였다
      // (봇은 보이는 첫 줄 조각만 돌리거나 위 메뉴로 빠졌다). 보이는 칸 아래로 잘릴 때만 그만큼 밀어 올린다. 세로 화면은 그대로.
      function reveal(node){
        const box=node.closest('.xt-scroll');if(!box)return;
        const v=box.getBoundingClientRect(),r=node.getBoundingClientRect(),bottom=Math.min(v.bottom,innerHeight);
        if(r.bottom>bottom)box.scrollTop+=Math.min(r.bottom-bottom+8,r.top-v.top-4);
      }
      // 손가락으로 누른 조각은 손을 뗄 때 돌고, 브라우저의 click은 그 뒤에 같은 자리로 온다. 그 사이에 화면을 밀면
      // click이 밀려온 '다음 장 펼치기'나 다른 조각에 떨어지므로, 그 click이 지나간 뒤에 민다 (click이 없으면 0.45초 뒤).
      function afterTap(fn){
        let done=false,timer=0;
        const go=()=>{if(done)return;done=true;clearTimeout(timer);removeEventListener('click',late,true);requestAnimationFrame(fn);};
        const late=()=>setTimeout(go,0);
        addEventListener('click',late,true);timer=setTimeout(go,450);
      }
      const crew = el('div', {class:'xt-crew', 'aria-label':'함께하는 탐험대'}, friends.map(f =>
        el('span', {}, app.pic(f[0] + '-avatar', '', ''), f[1])));
      app.show(el('main', {class:'screen xt-screen xt-' + spread.theme},
        el('nav', {class:'xt-nav'}, btn('탐험 입구', leave, 'xt-link'), btn('홍해 본편', app.openRedSea, 'xt-link'), btn('내 수첩', () => notebook(true), 'xt-link')),
        el('div', {class:'xt-scroll'}, el('header', {class:'xt-head'}, el('p', {}, '『탐험대 이야기』 길 잇기 · ' + (index + 1) + ' / ' + spreads.length), heading,
          el('div', {class:'xt-byline'}, el('span', {}, spread.range), crew)),
          el('section', {class:'xt-play'}, el('div', {class:'xt-boardlabel'}, el('strong', {}, '수첩 조각 맞추기'), counter), cells, message, actions, stamps))));
      update();cells.closest('.xt-screen').addEventListener('xt-reprint',printPins);
      if(index===2)actions.parentElement.append(btn('시내산 본편 답사',app.openSinai,'xt-action'));
      if (focus) heading.focus({preventScroll:true});
      reveal(actions.querySelector('.xt-primary')||cells);
    }
    if (directEnding || s.endingOpen) ending(directEnding ? undefined : s.endingOrigin);
    else if (showMountainNotes) notebook(false);
    else if (s.review !== undefined) { restore(false); resumeReading(s,'review'); }
    else if (s.book) { notebook(false); resumeReading(s,'book'); }
    else { board(false); resumeReading(s,'board'); }
  }
  app.exodusTrail = {open, readCovenant:finish=>covenantScroll(state(),finish), previewCovenant, previewTablets, previewCurtains, previewElim, previewManna, previewRock, previewCoast, previewPassage, previewMiriam, previewSinai, previewCalf};
})();
