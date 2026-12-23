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

  // 손잡이의 위치에 맞춰 펼친 면과 둥글게 말린 단면을 따로 그린다.
  // 두 원화는 읽기만 한다. 탐험대가 가져온 돗자리는 그림 앞의 별도 작업판에 있다.
  function weave() {
    const fabric=el('canvas',{width:490,height:150});
    const g=fabric.getContext('2d');
    if (!g) return fabric;
    const bands=['#b0462c','#e39845','#fee2a0','#215858','#fbce71','#903b2a','#23545a','#e7a751'];
    for(let x=0;x<490;x+=2) {
      g.fillStyle=bands[Math.floor(x/9)%bands.length];g.fillRect(x,0,2,150);
      g.fillStyle=x%4?'#521e1535':'#ffefb760';g.fillRect(x,0,1,150);
    }
    for(const y of [7,132]){
      g.fillStyle='#263f43';g.fillRect(0,y,490,11);
      g.fillStyle='#fde3a2';
      for(let x=2;x<490;x+=11){
        g.beginPath();g.moveTo(x,y+5);g.lineTo(x+5,y+1);g.lineTo(x+10,y+5);g.lineTo(x+5,y+9);g.fill();
      }
    }
    for(let y=2;y<150;y+=4){
      g.fillStyle='#f5e49c4a';g.fillRect(0,y,490,1);
      g.fillStyle='#2e1a114f';g.fillRect(0,y+1,490,1);
    }
    return fabric;
  }
  function drawRoll(mat,fabric,progress) {
    const g=mat.getContext('2d');
    if(!g)return;
    const x=135+490*progress,r=Math.sqrt(100+1056*progress);
    g.clearRect(0,0,820,520);
    g.save();g.transform(1,0,-.35,.8,64,345);
    g.fillStyle='#60321455';g.fillRect(x-r+6,10,640-x+r,154);
    if(x<625)g.drawImage(fabric,x-135,0,625-x,150,x,0,625-x,150);
    for(let i=0;i<150;i+=6){
      g.fillStyle=i%12?'#a45423':'#6d4432';g.fillRect(625,i,11+i%7,3);
    }
    // 원통이 구를 때 직물과 단면이 함께 돌아가고 감긴 길이에 따라 반지름이 커진다.
    g.shadowColor='#592d24a8';g.shadowBlur=12;g.shadowOffsetX=7;
    g.fillStyle='#965534';g.fillRect(x-r,-r*.64,r*2,150);g.shadowColor='transparent';
    for(let j=-Math.floor(r);j<=r;j++){
      const source=Math.floor((x-135+r*Math.asin(j/r)+490)%490);
      g.drawImage(fabric,source,0,1,150,x+j,-r*.64,1.5,150);
    }
    const lit=g.createLinearGradient(x-r,0,x+r,0);
    lit.addColorStop(0,'#3a100fcc');lit.addColorStop(.33,'#fff3c782');lit.addColorStop(.57,'#fff7a509');lit.addColorStop(1,'#4c1e14dd');
    g.fillStyle=lit;g.fillRect(x-r,-r*.64,2*r,150);
    g.translate(x,150-r*.64);g.scale(1,.66);
    g.fillStyle='#f0ba67';g.strokeStyle='#62341e';g.lineWidth=3;
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.stroke();
    g.beginPath();
    for(let t=0;t<r;t+=.2){
      const a=t-2*(r-10);g.lineTo(t*Math.cos(a),t*Math.sin(a));
    }
    g.stroke();g.restore();
  }

  function expeditionMat(saved,left,right,fx,young,firstChoice) {
    const packing=el('details',{class:'tent-packing'});
    const progress=el('b',{}),summary=el('summary',{},'선택 · 돗자리 말고 펴기',progress);
    const picture=el('canvas',{width:820,height:520,role:'img'}),mat=el('canvas',{width:820,height:520,'aria-hidden':'true'});
    const fabric=weave(),g=picture.getContext('2d');
    const action=(label,fn,cls='xt-action')=>el('button',{type:'button',class:cls,on:{click:fn}},label);
    const watch=action('사람들',inspect,'tent-look');
    const range=el('input',{class:'tent-roll',type:'range',min:0,max:100,step:1,'aria-label':'돗자리 끝 움직이기'});
    const scene=el('div',{class:'tent-cloth'},picture,mat,watch,range);
    const prompt=el('p',{class:'tent-instruction'});
    const message=el('p',{class:'tent-caption',role:'status'});
    const keep=action('돗자리 펴 두기',()=>pack(false)),go=action('돗자리 말아 메기',()=>pack(true));
    const retry=action('한 번 더',()=>{saved.cases=0;app.save();prepare();keep.focus({preventScroll:true});});
    const album=el('div',{class:'tent-album'}),seen=el('p',{class:'tent-found'});
    // 관찰한 사진을 고른 뒤 아래 두 시점 단추로 짝을 찾는다. 표식과 원정 기록은 건드리지 않는다.
    let looking='',returnTo='';
    const detail=el('canvas',{width:290,height:130,'aria-hidden':'true'});
    const feedback=el('p',{role:'status'});
    const back=action('그림 고르기',()=>{
      returnTo=looking;looking='';match.hidden=true;packing.open=true;
    });
    const match=el('div',{class:'tent-match'},detail,feedback,back);
    match.hidden=true;
    function choose(key,crop){
      looking=key;packing.open=false;match.hidden=false;
      detail.getContext('2d')?.drawImage(crop,0,0);
      feedback.textContent=(key==='camp'?'장막 곁 사람들':'줄지어 걷는 사람들')+' · 어느 때인가요?';
      firstChoice.focus({preventScroll:true});
      match.scrollIntoView({block:'center'});
    }
    function check(key){
      if(!looking)return;
      if(key!==looking){
        feedback.textContent=looking==='camp'?'사람들이 장막 곁에 있어요. 다시 살펴봐요.':'사람들이 길을 따라가요. 다시 살펴봐요.';
        return;
      }
      if(!saved.pairs||typeof saved.pairs!=='object'||Array.isArray(saved.pairs))saved.pairs={};
      if(!saved.pairs[key]){saved.pairs[key]=true;app.save();fx('found');}
      feedback.textContent=key==='camp'?'머문 때 · 장막 곁 그림과 맞아요.':'떠난 때 · 길 위의 그림과 맞아요.';
      found();
    }
    const controls=el('div',{class:'tent-stops'},keep,go,retry);
    packing.append(summary,el('div',{class:'tent-activity'},prompt,scene,controls,message,album));
    const block=el('div',{class:'tent-observe'},packing,seen);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let count,animation=0,origin=0,shown=0;
    const clues=['휴 · 길을 따라 사람들이 줄지어 걷고 있어요.','최온 · 장막 옆에 사람들이 모여 있어요.'];
    function found(){
      const notes=saved.people||{};
      seen.hidden=!notes.camp&&!notes.road;
      const labelFor=(key,title)=>notes[key]?title+(saved.pairs?.[key]?' ✓':''):'';
      seen.textContent='살핀 그림 · '+[labelFor('camp','장막 곁'),labelFor('road','길 위')].filter(Boolean).join(' · ');
      album.replaceChildren();
      for(const key of ['camp','road']){
        if(!notes[key])continue;
        const camp=key==='camp',crop=el('canvas',{width:290,height:130,'aria-hidden':'true'});
        crop.getContext('2d')?.drawImage(camp?left:right,camp?139:389,camp?126:168,290,130,0,0,290,130);
        const label=camp?'장막 곁':'길 위';
        const card=action('',()=>choose(key,crop),'tent-sample');
        card.dataset.sample=key;
        card.append(crop,el('span',{},label+(saved.pairs?.[key]?' · 짝 찾음 ✓':' · 짝 찾기')));
        album.append(card);
      }
    }
    function inspect(){
      const key=count===0?'road':'camp';
      if(!saved.people||typeof saved.people!=='object'||Array.isArray(saved.people))saved.people={};
      if(!saved.people[key]){
        saved.people[key]=true;app.save();fx('found');
      }
      watch.setAttribute('aria-pressed','true');
      message.textContent=clues[count===0?0:1];
      found();
    }
    function position(value){
      shown=value;range.value=String(Math.round(value*100));
      range.setAttribute('aria-valuetext',value===1?'말아 멘 돗자리':value===0?'펼친 돗자리':'말린 부분 '+range.value+'%');
      drawRoll(mat,fabric,value);
    }
    function roll(end){
      cancelAnimationFrame(animation);
      const start=shown;
      if(start===end||reduced.matches||!packing.open){position(end);return;}
      let from;
      function step(now){
        if(!mat.isConnected)return;
        from??=now;
        const u=packing.open?Math.min(1,(now-from)/740):1;
        position(start+(end-start)*(u*u*(3-2*u)));
        if(u<1)animation=requestAnimationFrame(step);
      }
      animation=requestAnimationFrame(step);
    }
    function prepare(animate=false){
      count=[1,2].includes(saved.cases)?saved.cases:0;
      const road=count===0,photo=road?right:left;
      if(g){
        g.drawImage(photo,0,0);
        const sand=g.createLinearGradient(0,305,0,520);
        sand.addColorStop(0,'#b67b43');sand.addColorStop(.18,'#edbf77');sand.addColorStop(1,'#da9b58');
        g.fillStyle=sand;g.beginPath();g.moveTo(0,298);g.bezierCurveTo(320,309,454,352,820,264);
        g.lineTo(820,520);g.lineTo(0,520);g.fill();
        for(let i=0;i<390;i++){
          const x=(i*197)%820,y=335+184*(.5+.5*Math.sin(i*3.7));
          g.fillStyle=i%2?'#73463253':'#fae2ac8f';g.fillRect(x,y,2+i%7,1+i%3);
        }
      }
      picture.setAttribute('aria-label',road?'성막 위 높이 떠오른 구름과 길 위의 행렬':'성막에 낮게 머무는 구름과 장막 곁의 사람들');
      watch.classList.toggle('road',road);
      watch.setAttribute('aria-pressed',String(!!saved.people?.[road?'road':'camp']));
      progress.textContent=' · '+count+'/2';
      keep.hidden=go.hidden=range.hidden=count===2;retry.hidden=count!==2;
      message.textContent=[
        young?'오른쪽으로 말아요. 왼쪽으로 펴요. 지금은 떠날 때일까요?':'오른쪽으로 밀면 말리고 왼쪽으로 밀면 펼쳐져요.',
        '돗자리를 말았어요. 이번에도 사람들이 걷고 있나요?',
        '돗자리를 폈어요. 두 그림에서 사람들이 어디에 있었는지 다시 볼까요?'
      ][count];
      prompt.textContent=count===2?'『탐험대 이야기』 두 그림을 살폈어요.':young?'『탐험대 이야기』 사람들을 보고 돗자리 끝을 밀거나 아래에서 골라요.':'『탐험대 이야기』 그림 속 사람들을 살핀 뒤 돗자리 끝을 밀어 보세요.';
      origin=count===1?1:0;
      if(animate)roll(origin);
      else {cancelAnimationFrame(animation);position(origin);}
      found();
    }
    function pack(leaving){
      if(keep.hidden)return;
      if(leaving!==(count===0)){
        message.textContent=count===0?'구름이 성막에서 멀어졌어요. 길 위의 사람들을 찾아보세요.':'성막에 머무는 구름이 보여요. 장막 곁을 살펴보세요.';
        fx('tap');roll(origin);return;
      }
      saved.cases=count+1;app.save();fx('found');prepare(true);
      (count===2?retry:range).focus({preventScroll:true});
    }
    let cancelled=false;
    range.addEventListener('pointerdown',()=>{cancelled=false;cancelAnimationFrame(animation);});
    range.addEventListener('keydown',e=>{
      cancelled=false;
      if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
        e.preventDefault();if(!e.repeat)pack(['ArrowRight','End'].includes(e.key));
      }
    });
    range.addEventListener('input',()=>{
      cancelAnimationFrame(animation);position(Number(range.value)/100);
    });
    range.addEventListener('change',()=>{
      if(cancelled)return;
      const edge=young ? .68 : .82;
      if(shown>=edge||shown<=1-edge)pack(shown>=edge);
      else {message.textContent='조금 더 끝까지 밀어 보세요.';roll(origin);}
    });
    range.addEventListener('pointercancel',()=>{cancelled=true;roll(origin);});
    packing.addEventListener('toggle',()=>{
      if(packing.open){
        if(returnTo){
          const card=album.querySelector('[data-sample="'+returnTo+'"]');
          card?.focus({preventScroll:true});album.scrollIntoView({block:'center'});returnTo='';
        }else summary.scrollIntoView({block:'start'});
      }
      else {cancelAnimationFrame(animation);position(origin);}
    });
    prepare();
    return {block,match,check};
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
    // 원정과 길 잇기 모두 산과 구름 사이의 두 장면을 수첩의 같은 기록으로 연다.
    // 돌아와도 기존의 표식과 조립 조건만 적용한다.
    const stops=[
      {key:'tabletNotes',label:'두 돌판 살펴보기',open:BO.tabletStudy.open},
      {key:'curtainNotes',label:'성막 천 살펴보기',open:BO.curtainStudy.open}
    ];
    const options=el('div',{class:'tent-stops'});
    const detours=el('section',{class:'tent-detours'},el('p',{},'선택 · 수첩 속 두 장면도 살펴봐요.'),options);
    for(const stop of stops){
      stop.button=select(stop.label,()=>study(stop),'xt-action');
      stop.button.setAttribute('aria-label',stop.label);
      stop.button.setAttribute('aria-haspopup','dialog');
      options.append(stop.button);
    }
    listVisits();
    function listVisits(){
      for(const stop of stops){
        const n=app.state.exodusTrail[stop.key];
        const complete=stop.key==='tabletNotes'?n?.marks?.length===3:n?.observed;
        stop.button.textContent=stop.label+(complete?' ✓':'');
        stop.button.setAttribute('aria-description',complete?'관찰을 마쳤어요.':'');
        if(stop.key==='curtainNotes')BO.curtainStudy.markStop?.(stop.button,n);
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
    const still=select('머문 때',()=>{miss('camp');set(0);packing.check('camp');showTodo();},'xt-action');
    const move=select('떠난 때',()=>{miss('road');set(100);packing.check('road');showTodo();},'xt-action');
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
        back(){
          set(split);showStamps();
          // 회전 후 모달이 닫힐 때 브라우저가 이미 초점을 되돌렸어도 실제 위치는 화면 밖일 수 있다.
          voyage.focus({preventScroll:true});voyage.scrollIntoView({block:'nearest',inline:'nearest'});
        }, finish:leave(finish)});
    }
    const packing=expeditionMat(saved,left,right,fx,young,still);
    function showStamps() {
      campPrint.hidden=!saved.campMark; roadPrint.hidden=!saved.roadMark;
      voyage.hidden=!saved.campMark || !saved.roadMark;
      voyage.textContent=saved.trip?.arrived?voyageAgain:voyageReady;
      stamps.hidden=!saved.campMark && !saved.roadMark;
      tourMarks();cue();
    }
    // 8~10세는 지금 할 일 하나만 금빛이다 (tabernacle-observe.css). 아이 흉내 33판은 금빛 머리의 '선택 · 돗자리 말고 펴기'와
    // 선택 장면부터 열었고, 꼭 찍을 두 표식의 ＋는 어두운 단추라 성막에 들어온 지 4분이 지나도 찍지 않았다.
    // 보이는 ＋를 아직 안 찍었으면 ＋, 아니면 안 찍은 때의 단추 ('머문 때'·'떠난 때'), 두 표식 뒤에는 타임머신 준비 단추.
    // 연구실에 다녀온 뒤에는 표시를 거둔다 (원래 색).
    // 고침 87 (12-18, 아이 흉내 99판): 11세 이상은 처음에는 원래 색이고, 구름 관찰경의 '지도에서 두 때 찾기'로 지도에 오거나
    // 지금 보이는 때의 단추를 그 때의 ＋를 찍기 전에 누르면 (그림이 그대로라 헛누름) 8~10세와 같은 표시를 켠다. 99판 (14~19세)은 성막에 들어온 뒤
    // 약 8분 동안 선택 장면 (두 돌판 약 6분)과 '머문 때'·'떠난 때'만 오가고 꼭 찍을 두 표식 중 하나만 찍은 채 멈췄다.
    let page=null, aware=false;
    function miss(key) {
      // 돗자리 짝 찾기의 답으로 누른 것은 세지 않는다 (그 창이 열려 있을 때).
      if (young || aware || saved.trip?.arrived || !packing.match.hidden) return;
      if (key==='camp' ? split<=20 && !saved.campMark : split>=80 && !saved.roadMark) aware=true;
    }
    function toMap() {
      aware=true; cue();
      const target={pin:mapPin,camp:still,road:move,voyage}[page?.dataset.todo]||picture;
      target.focus({preventScroll:true}); target.scrollIntoView({block:'center'});
    }
    function cue() {
      if (!page || !young && !aware) return;
      const camp=split<=20, road=split>=80;
      const todo=saved.trip?.arrived ? '' : camp&&!saved.campMark || road&&!saved.roadMark ? 'pin'
        : !saved.campMark ? 'camp' : !saved.roadMark ? 'road' : 'voyage';
      if (todo) page.dataset.todo=todo; else delete page.dataset.todo;
      mapPin.toggleAttribute('data-todo',todo==='pin');
      still.toggleAttribute('data-todo',todo==='camp');
      move.toggleAttribute('data-todo',todo==='road');
      voyage.toggleAttribute('data-todo',todo==='voyage');
    }
    // 고침 115 (12-19, 아이 흉내 148판 여섯째 8~10세 가로 844×340 원정 성막): 가로 화면에서는 지도 (844×340에서 높이 약 378px)와
    // 밀대·때 단추가 한 화면에 다 들지 않는다. 머문 진영 ＋를 찍은 그때 금빛 '떠난 때'가 보이는 칸 위 밖이었고, '떠난 때'를 누르거나
    // 밀대를 끝까지 밀면 찍을 ＋가 금빛이 되지만 칸 위 밖 (844×340에서 −211~−167px, 칸 52~340)이라 봇은 보이는 도장 사진
    // '머문 진영 · 출 40:37'을 눌러 말씀 두루마리 창만 7분 동안 열었다. 지금 할 일 (금빛 표시: ＋·'머문 때'·'떠난 때')이 보이는
    // 칸 밖이면 보이게 올린다 (8~10세, 11세 이상은 고침 87의 표시가 켜진 뒤). ＋는 지도가 함께 보이게 가운데로 올린다.
    // 돗자리 짝 찾기의 답으로 누른 때 단추 (그 창이 열려 있을 때)는 그 창을 그대로 둔다. 타임머신 단추는 stamp()가 따로 올린다.
    function showTodo() {
      if (!page?.isConnected) return;
      const target={pin:mapPin,camp:still,road:move}[page.dataset.todo];
      if (!target || target.hidden || !packing.match.hidden) return;
      const box=target.closest('.xt-scroll')?.getBoundingClientRect()||{top:0,bottom:innerHeight}, r=target.getBoundingClientRect();
      if (r.top<Math.max(box.top,0) || r.bottom>Math.min(box.bottom,innerHeight)) target.scrollIntoView({block:target===mapPin?'center':'nearest',inline:'nearest'});
    }
    // 밀대를 손가락으로 누른 자리로 옮기면 손을 뗀 뒤 브라우저의 click이 같은 자리로 온다. 그 사이에 화면을 밀면 click이 밀려온
    // 지도나 ＋에 떨어질 수 있으므로 (고침 112·113과 같은 까닭) 그 click이 지나간 뒤에 민다 (click이 없으면 0.45초 뒤).
    function afterTap(fn){
      let done=false,timer=0;
      const go=()=>{if(done)return;done=true;clearTimeout(timer);removeEventListener('click',late,true);requestAnimationFrame(fn);};
      const late=()=>setTimeout(go,0);
      addEventListener('click',late,true);timer=setTimeout(go,450);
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
      showTodo(); // 고침 115: 한 표식을 찍은 그때 다음 할 일 (다른 때의 단추)이 도장 사진 위 화면 밖이면 보이게
      // 8~10세: 두 표식을 다 찍은 그때 금빛 타임머신 준비 단추가 보이게 한다. 아이 흉내 34판은 두 번째 ＋를 찍은 뒤
      // 그 단추가 도장 사진 아래 화면 밖이라 보이는 도장 사진(말씀 두루마리)과 구름 관찰경으로 갔다. 도장 사진은 그대로 보인다.
      // 고침 87: 모든 나이에 같다 (11세 이상도 그 단추가 화면 아래 밖이었다).
      if (saved.campMark && saved.roadMark && !saved.trip?.arrived) voyage.scrollIntoView({block:'nearest'});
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
      cue();
    }
    slider.addEventListener('input',()=>set(Number(slider.value)));
    slider.addEventListener('change',()=>afterTap(showTodo)); // 고침 115: 밀대에서 손을 뗀 뒤 찍을 ＋가 화면 밖이면 보이게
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
      el('div',{class:'xt-scroll'},page=el('article',{class:'tent-page'},
        el('header',{class:'xt-head'},el('p',{},'『탐험대 이야기』 · 성막의 마지막 장'),heading),
        el('p',{class:'tent-context'},'구름이 성막을 덮고 여호와의 영광이 가득했다.'),
        packing.block,BO.cloudLift.entry(saved,fx,toMap),detours,el('p',{class:'tent-lead'},'최온 · 그림을 옆으로 밀어 봐. 사람들이 언제 길을 떠났을까?'),
        el('figure',{}, picture,el('figcaption',{},'탐험대가 그린 위치 그림 · 가운데 큰 장막은 성막이에요. ＋를 눌러 표식을 찍어요.')),
        slider,packing.match,el('div',{class:'tent-stops'},still,move),caption,stamps,tourLine,
        el('div',{class:'tent-links'},voyage,seal,select(bookLabel,leave(finish),tour?'xt-action':'xt-primary')))));
    for (const type of ['pointerdown','keydown','click']) screen.addEventListener(type,score.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,effects.stop,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)effects.stop();},{signal:listeners.signal});
    app.show(screen);showStamps();set(split);heading.focus({preventScroll:true});
    const detour=stops.find(st=>st.key===saved.detour);
    if(detour)study(detour);
    else if ((saved.trip?.open || tour?.auto) && saved.campMark && saved.roadMark) startVoyage();
    else if (Object.hasOwn(verses,saved.reading)) read(saved.reading,saved.seal);
  }
  BO.tabernacleRecord = {open, drawMap};
})();
