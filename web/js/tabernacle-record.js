/* 탐험대 수첩의 두 기록을 같은 위치에 포개 보는 그림 지도. 거리는 실제 축척이 아니다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  // KorRV 개역성경 공개 영역 · scrollmapper/bible_databases 59b18c5
  const verses = {
    "40:34": "그 후에 구름이 회막에 덮이고 여호와의 영광이 성막에 충만하매",
    "40:35": "모세가 회막에 들어갈 수 없었으니 이는 구름이 회막 위에 덮이고 여호와의 영광이 성막에 충만함이었으며",
    "40:36": "구름이 성막 위에서 떠오를 때에는 이스라엘 자손이 그 모든 행하는 길에 앞으로 발행하였고",
    "40:37": "구름이 떠오르지 않을 때에는 떠오르는 날까지 발행하지 아니하였으며",
    "40:38": "낮에는 여호와의 구름이 성막 위에 있고 밤에는 불이 그 구름 가운데 있음을 이스라엘의 온 족속이 그 모든 행하는 길에서 친히 보았더라"
};
  const width = 820, height = 390;

  function drawMap(canvas, lifted) {
    canvas.width = width; canvas.height = height;
    const g = canvas.getContext('2d');
    if (!g) return;
    function polygon(points, color) {
      g.beginPath();
      points.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
      g.closePath(); g.fillStyle = color; g.fill();
    }
    const paper = g.createLinearGradient(0,0,width,height);
    paper.addColorStop(0, lifted ? '#f8e0a6' : '#91aca8');
    paper.addColorStop(.66, lifted ? '#e8c385' : '#dbc799');
    paper.addColorStop(1,'#ad865d');
    g.fillStyle = paper; g.fillRect(0,0,width,height);
    g.save(); g.strokeStyle='#715343'; g.globalAlpha=.24; g.lineWidth=1.3;
    for (let line=0; line<28; line++) {
      g.beginPath();
      for (let x=-10; x<width+10; x+=6) {
        const y=39+line*12 + 19*Math.sin(x/85+line*.13)+42*Math.sin(x/215-line*.1)+ .00037*(x-420)*(x-420);
        if (x===-10) g.moveTo(x,y); else g.lineTo(x,y);
      }
      g.stroke();
    }
    g.restore();
    function trail(color, thickness, dash) {
      g.save(); g.strokeStyle=color; g.lineWidth=thickness; g.setLineDash(dash); g.lineCap='round'; g.beginPath();
      g.moveTo(204,395); g.bezierCurveTo(250,316,435,330,486,254);
      g.bezierCurveTo(552,164,666,207,845,47); g.stroke(); g.restore();
    }
    trail('#dcb788',23,[]); trail('#866c51',2,[5,9]);
    function tent(x,y,k,main) {
      g.save(); g.translate(x,y); g.scale(k,k);
      polygon([[-25,2],[6,-9],[36,1],[5,13]],'#8b735f');
      polygon([[-22,0],[-8,-20],[13,-25],[0,-4]],main?'#f7e1a3':'#f3d092');
      polygon([[0,-4],[13,-25],[27,-9],[24,2]],main?'#9e4942':'#986447');
      polygon([[-22,0],[0,-4],[24,2],[-2,7]],main?'#733e44':'#755646');
      g.strokeStyle=main?'#623f3a':'#866345';g.lineWidth=main?.8:1;
      g.beginPath();g.moveTo(-8,-20);g.lineTo(-28,5);g.moveTo(13,-25);g.lineTo(32,2);g.stroke();
      if (main) {
        for(let strip=1;strip<5;strip++) {
          const dx=strip*4.3;
          g.beginPath();g.moveTo(-8+dx,-20-strip);g.lineTo(-22+dx,-strip*.8);g.stroke();
        }
        polygon([[9,-2],[15,-16],[20,0]],'#4c3834');
        g.strokeStyle='#e1c287';g.beginPath();g.moveTo(15,-16);g.lineTo(15,0);g.stroke();
      }
      g.restore();
    }
    for (let row=0;row<4;row++) for (let col=0;col<5;col++) {
      const x=116+56*col+row*29, y=193+26*row-col*9;
      if (row===1 && col>=2 || lifted && (col+row)%3===0) continue;
      tent(x,y,.57,false);
    }
    tent(326,197,2.1,true);
    const cloaks=['#793f3d','#44645d','#ac5b39','#d3a15c','#485467'];
    function traveler(x,y,k,color,walking) {
      g.save();g.translate(x,y);g.scale(k,k);
      g.fillStyle='#a7845c';g.beginPath();g.ellipse(4,0,7,2,-.12,0,Math.PI*2);g.fill();
      g.strokeStyle='#514136';g.lineWidth=2;g.beginPath();
      g.moveTo(-1,-4);g.lineTo(walking?-4:-1,0);g.moveTo(1,-4);g.lineTo(walking?4:2,-.5);g.stroke();
      polygon([[-2,-13],[2,-13],[4,-4],[-4,-3]],color);
      g.fillStyle='#644939';g.beginPath();g.arc(0,-15,2.8,0,Math.PI*2);g.fill();
      polygon([[-3,-15],[-2,-18],[1,-19],[3,-16],[1,-16],[-1,-12]],'#e2c89d');
      g.restore();
    }
    if (lifted) {
      const line=[[363,328],[400,312],[433,292],[463,272],[490,243],[516,222],[547,206],[578,199],[611,185],[645,167],[680,146],[715,124],[748,106]];
      line.slice().reverse().forEach(([x,y],i)=>{
        const size=.62+i*.095;
        traveler(x+10,y-4,size*.88,cloaks[i%5],true);
        traveler(x-3,y+6,size,cloaks[(i+2)%5],true);
      });
    } else {
      [[206,234],[219,231],[226,237],[277,235],[285,237],[360,222],[373,219],[392,208],[382,216]].forEach(([x,y],i)=>traveler(x,y,1.05,cloaks[i%5],false));
    }
    g.save();
    const cx=lifted?386:318, cy=lifted?84:144;
    const shadow=g.createRadialGradient(330,181,2,330,181,lifted?44:90);
    shadow.addColorStop(0,'rgba(53,71,74,.27)');shadow.addColorStop(1,'rgba(53,71,74,0)');
    g.fillStyle=shadow;g.fillRect(234,92,194,188);
    for (const [dx,dy,rx,ry] of [[-51,4,43,14],[-23,-7,46,21],[8,-14,39,25],[40,-6,44,20],[65,5,34,13],[0,8,73,15]]) {
      const mist=g.createLinearGradient(0,cy+dy-ry,0,cy+dy+ry);
      mist.addColorStop(0,'#fff9de');mist.addColorStop(1,'#bac2b8');
      g.fillStyle=mist; g.beginPath(); g.ellipse(cx+dx,cy+dy,rx,ry,-.06,0,Math.PI*2); g.fill();
    }
    g.restore();
  }

  // tour: 후반 원정. 두 표식을 찍으면 성막 구간을 마치고, 귀환 준비가 귀환 구간이 된다.
  function open(saved, finish, home, bookLabel, tour) {
    const score=BO.sceneMusic.create({campaign:!!tour}), effects=BO.wildFeel.audio();
    const audible=app.state.wilderness?.sound!==false;
    const fx=key=>{if(audible&&score.button.dataset.muted!=='true'&&!document.hidden)effects.play(key);};
    score.button.hidden ||= !audible;
    score.setPaused(!audible);
    const listeners=new AbortController();
    let split = Number.isInteger(saved.split) ? Math.max(0,Math.min(100,saved.split)) : 0;
    const select = (label,handler,cls) => el('button',{type:'button',class:cls,on:{click:handler}},label);
    // 원정에서 산과 구름 사이의 두 장면도 수첩의 같은 기록으로 연다.
    // 돌아와도 기존의 표식과 조립 조건만 적용한다.
    const stops=[
      {key:'tabletNotes',label:'두 돌판 살펴보기',open:BO.tabletStudy.open},
      {key:'curtainNotes',label:'성막 천 살펴보기',open:BO.curtainStudy.open}
    ];
    const detours=tour?el('section',{class:'tent-detours'},el('p',{},'선택 · 구름을 보기 전, 수첩의 두 장면도 살펴봐요.')):null;
    if(detours){
      const options=el('div',{class:'tent-stops'});
      for(const stop of stops){
        stop.button=select(stop.label,()=>study(stop),'xt-action');
        stop.button.setAttribute('aria-label',stop.label);
        stop.button.setAttribute('aria-haspopup','dialog');
        options.append(stop.button);
      }
      detours.append(options);listVisits();
    }
    function listVisits(){
      for(const stop of stops){
        const n=app.state.exodusTrail[stop.key];
        const complete=stop.key==='tabletNotes'?n?.marks?.length===3:n?.observed;
        stop.button.textContent=stop.label+(complete?' ✓':'');
      }
    }
    function study(stop){
      const trail=app.state.exodusTrail;
      if(!trail[stop.key]||typeof trail[stop.key]!=='object')trail[stop.key]={};
      saved.detour=stop.key;app.save();
      effects.stop();score.setPaused(true);
      stop.open(trail[stop.key],()=>{
        delete saved.detour;app.save();listVisits();
        score.setPaused(!audible);stop.button.focus({preventScroll:true});
      },'구름 기록으로');
    }
    const heading=el('h1',{tabindex:'-1'},'구름이 떠오르면');
    const left=el('canvas',{'aria-hidden':'true'}), right=el('canvas',{'aria-hidden':'true'});
    drawMap(left,false); drawMap(right,true);
    const seam=el('i',{class:'tent-seam','aria-hidden':'true'},el('span',{},'‹ ›'));
    const mapPin=app.tapAfterDrag(select('',stamp,'tent-pin'));
    const picture=el('div',{class:'tent-map'},left,right,seam,mapPin);
    const slider=el('input',{type:'range',min:0,max:100,step:1,'aria-label':'두 기록을 겹쳐 보기'});
    const caption=el('p',{class:'tent-caption',role:'status'});
    const still=select('머문 때',()=>set(0),'xt-action'), move=select('떠난 때',()=>set(100),'xt-action');
    const seal=select('말씀 두루마리 열기',()=>read(split>=50?'40:36':'40:37','overview'),'xt-action');
    const stamps=el('div',{class:'tent-stamps','aria-label':'내 수첩에 찍은 표식'});
    function record(label,ref,source,x,y,key) {
      const button=select('',()=>read(ref,key),'tent-print');
      const crop=el('canvas',{width:260,height:126,'aria-hidden':'true'});
      crop.getContext('2d')?.drawImage(source,x,y,260,126,0,0,260,126);
      button.append(crop,el('span',{},label+' · 출 '+ref));
      stamps.append(button);
      return button;
    }
    const campPrint=record('머문 진영','40:37',left,165,118,'camp');
    const roadPrint=record('떠난 행렬','40:36',right,425,160,'road');
    // 8~10세 화면에서는 '귀환'을 '돌아가기'로 보여 준다 (대표 결정 2026-12-08).
    const young=app.state.tier==='t1';
    const voyageReady=young?'타임머신 타고 돌아갈 준비':'타임머신 귀환 준비', voyageAgain=young?'연구실 다시 가 보기':'귀환한 연구실 다시 열기';
    const voyage=select(voyageReady,startVoyage,'xt-primary');
    const tourLine=el('p',{class:'tent-caption',id:'road-tent-reward'});tourLine.hidden=true;
    let tentFirst;
    function tourMarks() {
      if (!tour) return;
      if (!saved.campMark || !saved.roadMark) { tour.note('tent','성막 위의 구름 · 머문 때와 떠오른 때에 표식 찍기'); return; }
      if (tentFirst===undefined) tentFirst=tour.tentDone();
      tourLine.hidden=false; tourLine.dataset.first=String(tentFirst);
      tourLine.textContent=(tentFirst?'여정 기록 한 장을 얻었어요. ':'')+tour.progress();
      if (!saved.trip?.delivered) tour.note('lab',voyageReady);
    }
    function startVoyage() {
      if (!saved.campMark || !saved.roadMark) return;
      if (!saved.trip || typeof saved.trip!=='object') saved.trip={};
      BO.returnVoyage.open({trip:saved.trip, maps:{camp:left,road:right}, host:screen, music:score,
        tour:tour&&{note:text=>tour.note('lab',text),delivered:tour.delivered,progress:tour.progress},
        bookLabel:tour?'수첩에 남은 사진 보기':bookLabel,
        fx,
        back(){set(split);showStamps();voyage.focus();}, finish:leave(finish)});
    }
    // 두 인장을 모은 뒤 자유롭게 해 보는 짐 꾸리기. 돌아갈 때 필요한 조건과는 별개다.
    const packing=el('details',{class:'tent-packing'});
    const snapshot=el('canvas',{width:540,height:220,role:'img'});
    const bag=el('span',{class:'tent-kit','aria-hidden':'true'});
    const response=el('p',{class:'tent-caption',role:'status'});
    const keep=select('돗자리 펴 두기',()=>pack(false),'xt-action');
    const go=select('돗자리 말아 메기',()=>pack(true),'xt-action');
    const retry=select('한 번 더',()=>{saved.cases=0;app.save();prepare();keep.focus();},'xt-action');
    const progress=el('b',{});
    packing.append(el('summary',{},'구름을 보고 짐 꾸리기 ',progress),
      el('p',{},'『탐험대 이야기』 우리도 구름을 살펴봐요. 돗자리를 어떻게 할까요?'),
      el('div',{class:'tent-kit-world'},snapshot,bag),response,el('div',{class:'tent-stops'},keep,go),retry);
    let departing;
    function prepare(){
      const count=[1,2].includes(saved.cases)?saved.cases:0;
      departing=count===0;
      const photo=departing?right:left;
      // 같은 시점의 윗부분을 비교해 행렬보다 구름을 보게 한다.
      snapshot.getContext('2d')?.drawImage(photo,40,0,540,220,0,0,540,220);
      snapshot.setAttribute('aria-label',departing?'성막 위 높이 떠오른 구름':'성막에 낮게 머무는 구름');
      bag.classList.toggle('packed',count===1);
      bag.classList.toggle('ready',count>0);
      progress.textContent=' · '+count+'/2';
      keep.hidden=go.hidden=count===2;retry.hidden=count!==2;
      response.textContent=['구름이 어디에 있나요?','길을 나설 준비를 했어요. 이번에는 어떨까요?','두 기록을 구별했어요. 돗자리를 펴고 쉬어 가요.'][count];
    }
    function pack(leaving){
      if(keep.hidden)return;
      if(leaving!==departing){
        response.textContent=departing?'구름이 성막에서 멀어졌어요. 떠날 때가 되었나요?':'성막에 머무는 구름이 보여요. 진영에 더 있으면 어떨까요?';
        bag.classList.add('tent-retry');fx('tap');return;
      }
      bag.classList.remove('tent-retry');
      saved.cases=departing?1:2;app.save();fx('found');prepare();
      (saved.cases===2?retry:keep).focus({preventScroll:true});
    }
    prepare();
    function showStamps() {
      campPrint.hidden=!saved.campMark; roadPrint.hidden=!saved.roadMark;
      voyage.hidden=!saved.campMark || !saved.roadMark;
      packing.hidden=voyage.hidden;
      voyage.textContent=saved.trip?.arrived?voyageAgain:voyageReady;
      stamps.hidden=!saved.campMark && !saved.roadMark;
      tourMarks();
    }
    function read(ref,key) {
      const trigger=key==='camp' && saved.campMark ? campPrint : key==='road' && saved.roadMark ? roadPrint : seal;
      trigger.focus({preventScroll:true});
      saved.reading=ref; saved.seal=key; app.save();
      effects.stop(); score.setPaused(true);
      app.openFieldScroll('40:34–38',verses,ref,()=>{
        delete saved.reading; delete saved.seal; app.save(); score.setPaused(!audible);
      },{title:'장막 위에 머문 구름',bookmark(verse){saved.reading=verse;app.save();}});
    }
    function stamp() {
      const key=split<=20?'campMark':split>=80?'roadMark':null;
      if (!key) return;
      if (!saved[key]) fx('found');
      saved[key]=true; set(split); showStamps(); app.save();
      (key==='campMark'?campPrint:roadPrint).focus();
    }
    const keys=['갈 길을 기다리는 진영','두 기록 비교','구름이 떠오른 뒤의 행렬'];
    let previous=-1;
    function set(value) {
      split=value; slider.value=String(value);
      if (saved.split!==value) { saved.split=value; app.save(); }
      picture.style.setProperty('--reveal',value+'%');
      const camp=value<=20;
      mapPin.hidden=!camp && value<80;
      mapPin.classList.toggle('road',!camp);
      const marked=camp ? saved.campMark : saved.roadMark;
      mapPin.textContent=marked ? '✓' : '＋';
      mapPin.setAttribute('aria-label',(camp ? '머문 진영' : '길 위의 행렬')+(marked ? ' 표식 확인' : '에 표식 찍기'));
      mapPin.setAttribute('aria-pressed',String(Boolean(marked)));
      const index=value===0?0:value===100?2:1;
      slider.setAttribute('aria-valuetext',keys[index]+' · '+value+'%');
      still.setAttribute('aria-pressed',String(value===0));move.setAttribute('aria-pressed',String(value===100));
      if(index!==previous) {
        caption.textContent=['구름이 성막에 머물 때 · 백성은 길을 떠나지 않았어요.','같은 자리의 두 기록 · 구름 아래의 성막과 길 위의 백성을 찾아보세요.','구름이 떠오른 때 · 백성이 길을 떠났어요.'][index];
        previous=index;
      }
      score.setCue(value<50?'wild-tents':'wild-road',.16);
    }
    slider.addEventListener('input',()=>set(Number(slider.value)));
    let pointer=null;
    function drag(e) {
      const box=picture.getBoundingClientRect();
      set(Math.round(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))*100));
    }
    picture.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0 || mapPin.contains(e.target)) return;
      pointer=e.pointerId;picture.setPointerCapture(pointer);drag(e);
    });
    picture.addEventListener('pointermove',e=>{if(e.pointerId===pointer)drag(e);});
    picture.addEventListener('lostpointercapture',()=>{pointer=null;});
    const leave=callback=>()=>{listeners.abort();effects.stop();score.close();callback();};
    const screen=el('main',{class:'screen xt-screen xt-weave tent-ending'},
      el('nav',{class:'xt-nav'},select(tour?'원정 화면':'탐험 입구',leave(home),'xt-link'),score.button),
      el('div',{class:'xt-scroll'},el('article',{class:'tent-page'},
        el('header',{class:'xt-head'},el('p',{},'『탐험대 이야기』 · 성막의 마지막 장'),heading),
        detours,el('p',{class:'tent-context'},'구름이 성막을 덮고 여호와의 영광이 가득했다.'),
        el('p',{class:'tent-lead'},'최온 · 그림을 옆으로 밀어 봐. 사람들이 언제 길을 떠났을까?'),
        el('figure',{}, picture,el('figcaption',{},'탐험대가 그린 위치 그림 · 가운데 큰 장막은 성막이에요. ＋를 눌러 표식을 찍어요.')),
        slider,el('div',{class:'tent-stops'},still,move),caption,stamps,tourLine,
        el('div',{class:'tent-links'},voyage,seal,select(bookLabel,leave(finish),tour?'xt-action':'xt-primary')),packing)));
    for (const type of ['pointerdown','keydown','click']) screen.addEventListener(type,score.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,effects.stop,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)effects.stop();},{signal:listeners.signal});
    app.show(screen);showStamps();set(split);heading.focus({preventScroll:true});
    const detour=tour&&stops.find(st=>st.key===saved.detour);
    if(detour)study(detour);
    else if ((saved.trip?.open || tour?.auto) && saved.campMark && saved.roadMark) startVoyage();
    else if (Object.hasOwn(verses,saved.reading)) read(saved.reading,saved.seal);
  }
  BO.tabernacleRecord = {open, drawMap};
})();
