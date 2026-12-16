/* 나일강 항해 수첩. 물길과 수집 기록은 기존 성경 탐험 저장에 함께 남는다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const {directions, sail, start, trace, expandGlides, hint} = BO.nileRoutes;
  const last = list => list[list.length - 1];
  // 지도의 놀이와 구분해, 왕궁 본편에서 이미 읽을 수 있는 기록을 순서대로 펼친다.
  const riverPages = [
    {title:'백성의 부르짖음', beat:0}, {title:'모세와 아론의 부탁', beat:1},
    {title:'바로의 대답', beat:2}, {title:'강가에서 물을 찾는 사람들', beat:5}
  ];

  const lockPages = [
    {title:'강에서 온 경고', beat:0}, {title:'바로의 약속', beat:2}, {title:'개구리가 죽은 뒤', beat:5}
  ];

  function markCourse(target) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('course', target);
      history.replaceState(null, '', url);
    } catch (_) { /* 로컬 파일은 현재 화면만 전환한다. */ }
  }
  function open(leave, selected) {
    const requested = new URLSearchParams(location.search).get('course');
    const course = selected || (['locks', 'river', 'rapids'].includes(requested) ? requested : app.state.nileCourse);
    if (course === 'rapids') {
      app.nileRapids.open(() => {
        const target = app.state.nileCourse === 'locks' ? 'locks' : 'river';
        markCourse(target);
        open(leave, target);
      });
      return;
    }
    const isLockCourse = course === 'locks';
    const routes = isLockCourse ? BO.nileRoutes.locks : BO.nileRoutes.routes;
    const pages = isLockCourse ? lockPages : riverPages;
    const storageKey = isLockCourse ? 'nileLocks' : 'nile';
    const old = app.state[storageKey] || {};
    const legacy = old.movement !== 'step';
    const positive = n => Number.isSafeInteger(n) && n > 0;
    const records = routes.map((route, i) => {
      const r = old.records?.[i];
      if (!r) return null;
      const glideBest = legacy ? r.best : r.glideBest;
      const best = !legacy && positive(r.best) ? r.best : null;
      if (!best && !positive(glideBest)) return null;
      const record = {best, flower:r.flower === true};
      if (positive(glideBest)) record.glideBest = glideBest;
      return record;
    });
    let unlocked = records.findIndex(record => !record);
    if (unlocked < 0) unlocked = routes.length - 1;
    let index = Number.isInteger(old.index) && old.index >= 0 && old.index <= unlocked ? old.index : 0;
    let moves = Array.isArray(old.moves) ? old.moves : [];
    let route = routes[index];
    if (legacy) moves = expandGlides(route, moves);
    let path = trace(route, moves);
    moves = moves.slice(0, path.length - 1);
    let moving = 0, sound = old.sound === true && window.OnyouCampaign?.sound() !== false, context;
    function heading() { return last(moves.filter(action => action !== 'turn')) || 'up'; }
    let direction = heading(), pointer, animation = 0, firstFocus = true;
    const events = new AbortController();
    function save() {
      app.state.nileCourse = isLockCourse ? 'locks' : 'river';
      app.state[storageKey] = {movement:'step', index, moves, records, sound};
      if (surveyed.some(Boolean)) app.state[storageKey].surveyed = surveyed.slice();
      if (pin > 0) app.state[storageKey].pin = pin;
      if (voyages.some(Boolean)) app.state[storageKey].voyages = voyages;
      if(charts.some(c=>c.quick||c.side))app.state[storageKey].charts=charts;
      app.save();
    }
    function button(label, css, action) {
      return el('button', {type:'button', class:css, on:{click:action}}, label);
    }
    function depart() {
      clearTimeout(pressTimer); endPulse(); stopMotion(); events.abort(); observer.disconnect();
      if (context) context.close().catch(() => {});
      if (journal.open) journal.close();
    }
    function switchCourse() {
      const target = isLockCourse ? 'river' : 'locks';
      if (requested) markCourse(target);
      depart();
      open(leave, target);
    }
    const back = button('왕궁 이야기', 'river-nav-link', () => { depart(); leave(); });
    const journalButton = button('항해 일지', 'river-nav-link', openJournal);
    const soundButton = button('', 'river-tool', () => {
      sound = !sound; window.OnyouCampaign?.enter(null,{sound}); save(); updateSound();
      if (sound) tone(440);
    });
    window.addEventListener('onyou-soundchange',event=>{
      if(!event.detail){sound=false;updateSound();context?.suspend().catch(()=>{});}
    },{signal:events.signal});
    function updateSound() {
      soundButton.textContent = sound ? '소리 켬' : '소리 끔';
      soundButton.setAttribute('aria-pressed', String(sound));
    }
    function tone(frequency, delay = 0) {
      if (!sound) return;
      try {
        context ||= new (window.AudioContext || window.webkitAudioContext)();
        if (context.state === 'suspended') context.resume().catch(() => {});
        const osc = context.createOscillator(), gain = context.createGain();
        const t = context.currentTime + delay;
        osc.type = 'sine'; osc.frequency.setValueAtTime(frequency, t);
        gain.gain.setValueAtTime(.001, t); gain.gain.exponentialRampToValueAtTime(.07, t + .018);
        gain.gain.exponentialRampToValueAtTime(.001, t + .23);
        osc.connect(gain); gain.connect(context.destination);
        osc.start(t); osc.stop(t + .25);
      } catch (_) { /* 음향 장치 없이도 항해할 수 있다. */ }
    }

    const surveyed=routes.map((r,i)=>old.surveyed?.[i]===true);
    const landmarks=[
      {x:0,y:3,label:'갈대 방향',message:'온우 · 갈대가 왼쪽으로 기울었어. 아래 갈대까지 갔다가 돌아와도 돼.'},
      {x:2,y:3,label:'얕은 모래톱',message:'최온 · 얕은 물 너머 점 두 개를 봐. 바로 위쪽은 모래야. 물을 따라 옆으로 돌아가자.'},
      {x:5,y:3,label:'휴의 사진기',message:'휴 · 사진기 아래에 갈대가 보여. 사진과 지도에 같은 자리를 남기자.'},
      {x:3,y:2,label:'등불 든 사람',message:'온우 · 손을 흔들고 있어! 등불 위의 나루까지 가서 일지를 전하자.'}
    ];
    const notes=['기울어진 갈대','얕은 굽이','갈대 사진','나루의 등불'];
    const locks=['금빛 문 하나','서로 엇갈리는 두 문','두 바퀴를 잇는 길'];
    // 먼 곳은 길잡이로 살펴볼 수 있다. 일지의 실제 항로는 그 자리에 가서 관찰해야 생긴다.
    const closeActions=['갈대 결 살피기','물 깊이 재기','휴의 셔터 누르기','등불에 손 흔들기'];
    const greetings=['온우 · 잎맥이 휘어진 쪽을 그렸어.','최온 · 얕은 곳에 노 끝이 닿았어.',
      '휴 · 물에 비친 갈대가 사진에 담겼어!','온우 · 등불이 우리를 향해 두 번 반짝였어.'];
    const gateTasks=['바퀴를 돌려 금빛 문을 지나 봐요.','두 색 문을 모두 지나 봐요. 바퀴를 돌려야 해요.',
      '서로 다른 바퀴 두 개를 돌리고 푸른 문을 지나 봐요.'];
    const letter={up:'u',left:'l',right:'r',down:'d',turn:'t'};
    const command={u:'up',l:'left',r:'right',d:'down',t:'turn'};
    function byLandmark(i,pos){
      const m=landmarks[i];
      return !!pos&&Math.abs(pos.x-m.x)+Math.abs(pos.y-m.y)<=1;
    }
    function gateProgress(i,steps,line){
      const wheels=new Set();
      let gold=false,blue=false;
      for(let k=0;k<steps.length;k++){
        const p=line[k+1],tile=routes[i].rows[p.y][p.x];
        if(steps[k]==='turn')wheels.add(p.x+','+p.y);
        if(tile==='A')gold=true;
        if(tile==='B')blue=true;
      }
      const done=i===0?wheels.size>0&&gold:i===1?wheels.size>0&&gold&&blue:wheels.size===2&&blue;
      const count=i===2?'바퀴 '+wheels.size+'/2 · ':'';
      return {done,text:count+(i===2?'':gold?'금빛 ✓ ':'금빛 ○ ')+(i===0?'':blue?'푸른빛 ✓':'푸른빛 ○')};
    }
    let pin=!legacy&&!isLockCourse&&Number.isInteger(old.pin)&&old.pin>0&&
      !path[old.pin]?.arrived&&byLandmark(index,path[old.pin])?old.pin:0;
    const voyages=routes.map((r,i)=>{
      const saved=old.voyages?.[i];
      if(legacy||!records[i]||typeof saved?.course!=='string'||!/^[ulrdt]{1,1024}$/.test(saved.course))return null;
      const steps=Array.from(saved.course,x=>command[x]),line=trace(r,steps);
      if(line.length!==steps.length+1||!last(line).arrived)return null;
      if(isLockCourse?!gateProgress(i,steps,line).done:
          !(Number.isInteger(saved.pin)&&saved.pin>0&&saved.pin<steps.length&&byLandmark(i,line[saved.pin])))return null;
      return {course:saved.course,pin:isLockCourse?0:saved.pin,short:saved.short===true};
    });
    // 필수 나루와 갈대 표시는 그대로 둔다. 물 위의 푸른 테를 따라 실제로 저은 때만 샛길을 남긴다.
    const branches=[
      {name:'떠가는 잎', cells:[[3,2],[3,1],[2,1]], hint:'모래 오른쪽의 잎에서 위로, 다시 왼쪽으로 가요.',
        cues:['잎이 떠올라요. 위로 한 칸 저어요.','잎이 꺾였어요. 왼쪽으로 한 칸!'],
        scene:'온우 · 잎이 모래를 돌아가네.'},
      {name:'수심 막대', cells:[[4,3],[5,3],[5,2]], hint:'오른쪽 막대에서 물빛이 짙어지는 쪽으로 가요.',
        cues:['오른쪽 물빛과 견줘 봐요.','한 눈금 잠겼어요. 위쪽으로!'],
        scene:'최온 · 깊은 곳은 두 눈금이 잠겨.'},
      {name:'연못 사진', cells:[[2,5],[3,5],[4,5]], hint:'아래 사진 틀에서 오른쪽으로 두 칸을 훑어요.',
        cues:['왼쪽 한 컷! 오른쪽으로 가요.','사진이 이어져요. 한 칸 더!'],
        scene:'휴 · 세 칸에 갈대가 비쳐!'},
      {name:'등불 신호', cells:[[5,2],[6,2],[6,1],[5,1]], hint:'먼 등불에서 불빛을 따라 나루 쪽으로 돌아와요.',
        cues:['불이 켜진 오른쪽으로 가요.','답이 왔어요. 위로 한 칸!','돌아오는 불빛 따라 왼쪽!'],
        scene:'온우 · 두 불빛 사이가 나루야.'}
    ];
    const atCell=(p,c)=>p&&c[0]===p.x&&c[1]===p.y;
    function progress(i,line,n){
      const cells=branches[i].cells;
      for(let k=Math.min(cells.length,n+1);k>0;k--){
        if(cells.slice(0,k).every((c,j)=>atCell(line[n-k+1+j],c)))return k;
      }
      return 0;
    }
    function firstPass(i,line){
      const size=branches[i].cells.length;
      for(let n=size-1;n<line.length;n++)if(progress(i,line,n)===size)return n;
      return 0;
    }
    let passed=isLockCourse?0:firstPass(index,path);
    const sideStep=()=>passed?branches[index].cells.length:progress(index,path,moves.length);
    function branchMap(i,step){
      const cells=branches[i].cells.map(([x,y])=>({x,y}));
      return {kind:i,cells,step};
    }
    // 각 판마다 가장 빨랐던 길과 샛길을 한 개씩만 둔다. 화면에 그릴 수 없는 옛 수치 기록은 추측하지 않는다.
    const onMap=(route,course)=>trace(route,Array.from(course,k=>command[k]));
    function readChart(i,key){
      const item=old.charts?.[i]?.[key];
      if(legacy||!records[i]||!item||typeof item.course!=='string'||!/^[ulrd]{1,1024}$/.test(item.course))return null;
      const line=onMap(routes[i],item.course);
      if(!last(line).arrived||line.length!==item.course.length+1||!positive(item.steps)||item.steps<item.course.length)return null;
      if(item.steps!==item.course.length&&(item.steps<=1024||(item.steps-item.course.length)%2))return null;
      if(key==='quick')return records[i].best===item.steps?{course:item.course,steps:item.steps}:null;
      const at=item.at;
      if(item.steps<records[i].best||!positive(at)||at>=line.length-1||progress(i,line,at)!==branches[i].cells.length)return null;
      return {course:item.course,steps:item.steps,at};
    }
    const charts=isLockCourse?[]:routes.map((r,i)=>({
      quick:readChart(i,'quick'),side:readChart(i,'side')
    }));
    function chartArrival(){
      const pair=charts[index];
      const {course,at}=recordedCourse(passed);
      if(course.length>1024)return;
      if(records[index].best===moves.length&&(!pair.quick||pair.quick.steps>moves.length))pair.quick={course,steps:moves.length};
      if(passed&&(!pair.side||pair.side.steps>moves.length))pair.side={course,steps:moves.length,at};
    }
    let earlier=null,earlierSide=null;
    function loadComparison(){
      if(isLockCourse)return;
      const {quick,side}=charts[index];
      earlier=quick?onMap(route,quick.course):null;
      earlierSide=side?onMap(route,side.course):null;
    }
    const picture=()=>el('canvas',{class:'river-view',width:512,height:128,'aria-hidden':'true'});
    function branchReview(i,pair,observation){
      const {quick,side}=pair,r=routes[i],b=branches[i];
      const sample=side||quick,compare=side&&quick&&side.course!==quick.course;
      const line=onMap(r,sample.course),other=compare?onMap(r,quick.course):null;
      const stage=el('canvas',{role:'img',width:r.rows[0].length*64,height:r.rows.length*64});
      const dial=el('input',{type:'range',min:'0',max:sample.course.length,step:'1','aria-label':r.name+(side?' 샛길 지도':' 최단 길 지도')});
      const caption=el('p',{}),view=picture();
      const count=sample.steps===sample.course.length&&(!compare||quick.steps===quick.course.length)?'':' · 반복 구간 생략';
      const heading=side?(b.name+' '+side.steps+'수'+(compare?' · 최단 '+quick.steps+'수':'')):'가장 짧은 길 '+quick.steps+'수';
      dial.value=String(side?.at??sample.course.length);
      function draw(){
        const n=Number(dial.value),p=line[n],ctx=stage.getContext('2d');
        const step=side&&n>=side.at?b.cells.length:progress(i,line,n);
        if(side)BO.drawNileStudy(view,i,step);
        const cursor=other&&Math.min(n,other.length-1);
        ctx.setTransform(64,0,0,64,0,0);
        BO.drawNileBoard(ctx,{rows:r.rows,boat:p,reed:r.reed,dock:r.dock,found:p.found,
          direction:command[sample.course[n-1]]||'up',trail:line.slice(0,n+1),
          marker:{...landmarks[i],type:i+1,scanned:observation&&n>=observation.pin},branch:branchMap(i,step),
          previous:other,pace:other?{...other[cursor],direction:command[quick.course[cursor-1]]||'up'}:null});
        const act=n===0?'출항':p.arrived?'나루 도착':n===side?.at?b.scene:n===observation?.pin?greetings[i]:
          step&&step<b.cells.length?b.cues[step-1]:directions[command[sample.course[n-1]]].arrow+' 한 칸';
        const text=n+' / '+sample.course.length+'수 · '+act;
        caption.textContent=text;dial.setAttribute('aria-valuetext',text);
        stage.setAttribute('aria-label',text+' · 배 '+(p.y+1)+'행 '+(p.x+1)+'열');
      }
      dial.addEventListener('input',draw);draw();
      const title=el('strong',{},'『탐험대 이야기』',el('br',{}),heading+count);
      const note=compare?'옅은 배는 가장 짧은 길을 가요. 한 수씩 함께 움직여 봐요.':
        side?'막대를 조금씩 되감아 그때 본 그림도 다시 보세요.':b.hint;
      const marks=observation?' 관찰 '+observation.pin+'수 · 샛길 '+side.at+'수':'';
      const box=el('section',{class:'river-branch-review'},title,el('p',{},note+marks),stage,dial,caption);
      if(side)box.append(view);
      return box;
    }

    // 긴 항로는 같은 칸·수문 상태로 돌아온 반복 구간만 줄인다. 처음 한 관찰과 통과는 보존한다.
    function recordedCourse(branchEnd=0){
      if(moves.length<=1024){
        const route={course:moves.map(k=>letter[k]).join(''),pin};
        if(branchEnd)route.at=branchEnd;
        return route;
      }
      const kept=new Set(),seen=new Map(),trail=[],keys=[];
      let mark=0,at=0;
      for(let n=0;n<path.length;n++){
        const p=path[n],tile=route.rows[p.y][p.x],key=[p.x,p.y,p.gateOpen,p.found].join(',');
        const token=n===pin?'pin':'AB'.includes(tile)?tile:moves[n-1]==='turn'?'T'+p.x+','+p.y:'';
        if(token&&!kept.has(token)){kept.add(token);seen.clear();}
        if(branchEnd&&n>branchEnd-branches[index].cells.length&&n<=branchEnd)seen.clear();
        if(seen.has(key)){
          const until=seen.get(key);
          while(trail.length>until){trail.pop();seen.delete(keys.pop());}
        }else{
          if(n)trail.push(letter[moves[n-1]]);
          keys.push(key);seen.set(key,trail.length);
        }
        if(n===pin)mark=trail.length;
        if(branchEnd&&n===branchEnd)at=trail.length;
      }
      const record={course:trail.join(''),pin:mark,short:true};
      if(branchEnd)record.at=at;
      return record;
    }
    const nearPoint=()=>!isLockCourse&&moves.length>0&&!last(path).arrived&&byLandmark(index,last(path));
    function replay(i,record){
      const r=routes[i],steps=Array.from(record.course,x=>command[x]),line=trace(r,steps);
      const stage=el('canvas',{class:'river-track',role:'img',width:r.rows[0].length*64,height:r.rows.length*64});
      const label=el('p',{class:'river-track-caption'});
      const dial=el('input',{type:'range',min:'0',max:steps.length,step:'1','aria-label':r.name+' 항로 되짚기'});
      dial.value=String(record.pin||steps.indexOf('turn')+1);
      function scene(){
        const n=Number(dial.value),p=line[n],key=steps[n-1],ctx=stage.getContext('2d');
        const direction=last(steps.slice(0,n).filter(a=>a!=='turn'))||'up';
        ctx.setTransform(64,0,0,64,0,0);
        BO.drawNileBoard(ctx,{rows:r.rows,boat:p,reed:r.reed,dock:r.dock,found:p.found,direction,
          gateOpen:p.gateOpen,trail:line.slice(0,n+1),gates:r.gates,
          marker:isLockCourse?null:{...landmarks[i],type:i+1,scanned:n>=record.pin}});
        const act=n===0?'출항':n===record.pin?greetings[i]:key==='turn'?'바퀴 돌림':p.arrived?'나루 도착':directions[key].label+(key==='right'||key==='left'?'으로':'로')+' 한 칸';
        const words=n+' / '+steps.length+'수 · '+act+(isLockCourse?' · '+(p.gateOpen?'금빛 문 열림':r.paired?'푸른 문 열림':'금빛 문 닫힘'):'');
        label.textContent=words;
        dial.setAttribute('aria-valuetext',words);
        stage.setAttribute('aria-label',words+' · 배 '+(p.y+1)+'행 '+(p.x+1)+'열');
      }
      dial.addEventListener('input',scene);scene();
      return el('section',{class:'river-replay'},el('strong',{},record.short?'내가 저어 온 길 · 반복 구간 생략':'내가 저어 온 길'),stage,dial,label);
    }
    const signal = button('', 'river-scan', inspect);
    signal.setAttribute('aria-keyshortcuts','V');
    const logPoint=()=>isLockCourse?locks[index]:notes[index];
    let preview=false,pulse=null,rippleFrame=0,stroke=0,pressTimer=0,held=false;
    function endPulse(){
      cancelAnimationFrame(rippleFrame);pulse=null;
    }
    function ripple(point,blocked=false){
      endPulse();
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start=performance.now();
      function tick(t){
        const part=Math.min(1,(t-start)/600);
        pulse=part>=1?null:{...point,t:part,blocked};
        if(!moving)paint();
        if(!reduced&&pulse)rippleFrame=requestAnimationFrame(tick);
      }
      tick(start);
    }
    function nameSignal(){
      signal.textContent=isLockCourse?preview?'지금 수문 보기':'돌린 뒤 미리 보기'
        :nearPoint()&&!pin?closeActions[index]:landmarks[index].label+(surveyed[index]?' 다시 보기':' 찾기');
      signal.setAttribute('aria-pressed',String(isLockCourse?preview:surveyed[index]));
      signal.hidden=last(path).arrived;
    }
    function inspect(){
      if(last(path).arrived||journal.open)return;
      const p=last(path);
      if(isLockCourse){
        preview=!preview;
        if(preview)surveyed[index]=true;
        const next=p.gateOpen?'금빛 문이 닫혀요.':'금빛 문이 열려요.';
        const blue=route.paired?(p.gateOpen?' 푸른 문이 열려요.':' 푸른 문이 닫혀요.'):'';
        status.textContent=preview?'돌리면 '+next+blue+' ✓ 열림 · ㅡ 닫힘':'지금 문으로 돌아왔어요. '+gateTasks[index];
        if(preview)signalGates();
      }else{
        const m=landmarks[index];
        surveyed[index]=true;
        if(nearPoint()&&!pin){
          pin=moves.length;
          status.textContent=greetings[index]+' 나루에 닿으면 이 길이 남아요.';
          tone(523,.11);
        }else status.textContent=m.message+(pin?'':' 배를 한 칸 옆까지 가져가요.');
        ripple(m);
      }
      describe();paint();save();tone(392);
    }
    function touchBoard(x,y){
      const p=last(path),tile=route.rows[y]?.[x];
      if(p.arrived||!tile)return;
      const dir=Object.keys(directions).find(k=>p.x+directions[k].x===x&&p.y+directions[k].y===y);
      const point=!isLockCourse&&landmarks[index];
      if(point&&point.x===x&&point.y===y&&(!surveyed[index]||nearPoint()&&!pin))return inspect();
      if(isLockCourse&&'AB'.includes(tile)&&!dir)return inspect();
      if(dir)return move(dir);
      if(x===p.x&&y===p.y){
        if(tile==='T')return move('turn');
        ripple(p);
        status.textContent='지금 배가 있는 자리예요. 닿아 있는 물 한 칸을 짚어 봐요.';
        return;
      }
      if(point&&point.x===x&&point.y===y)return inspect();
      if(!isLockCourse&&branches[index].cells.some(c=>atCell({x,y},c))){
        ripple({x,y});goal.textContent='샛길 · '+branches[index].hint;
        status.textContent='푸른 테에서 화살표를 따라가요. 나루로 바로 가도 돼요.';return;
      }
      ripple({x,y},tile==='#');
      status.textContent=tile==='#'?'모래라 배가 지나갈 수 없어요.':
        tile==='D'?'노란 깃발이 있는 나루예요. 옆 칸부터 한 칸씩 가요.':
        tile==='L'?'갈대가 여기 있어요. 배로 지나면 일지에 남아요.':
        tile==='T'?'구리 바퀴가 있어요. 배가 닿으면 돌릴 수 있어요.':
        '한 번에 한 칸씩 갈 수 있어요. 배 바로 옆의 물을 짚어 봐요.';
    }

    const routeNo = el('p', {class:'river-kicker'});
    const name = el('h1', {tabindex:'-1', class:'river-name'});
    const status = el('p', {class:'river-status', role:'status', 'aria-live':'polite'});
    const counter = el('span'), reedLabel = el('span');
    const canvas = el('canvas', {class:'river-canvas', role:'img'});
    const board = el('div', {class:'river-map'}, canvas);
    const highlights = el('div', {class:'river-gate-highlights', 'aria-hidden':'true'});
    board.append(highlights);
    function signalGates() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      highlights.replaceChildren(...route.gates.map(gate => {
        const ring = el('i', {class:'river-gate-ring'});
        ring.style.left = ((gate.x + .5) * 100 / route.rows[0].length) + '%';
        ring.style.top = ((gate.y + .5) * 100 / route.rows.length) + '%';
        ring.addEventListener('animationend', () => ring.remove(), {once:true});
        return ring;
      }));
    }
    const directionsBar = el('div', {class:'river-pad', role:'group', 'aria-label':'노 젓기'});
    const keys = {};
    for (const [key, info] of Object.entries(directions)) {
      keys[key] = button(info.arrow, 'river-key key-' + key, () => move(key));
      keys[key].setAttribute('aria-label', info.label + ' 방향으로 노 젓기');
      directionsBar.append(keys[key]);
    }
    const wheel = button('바퀴 돌리기', 'river-wheel', () => move('turn'));
    wheel.setAttribute('aria-keyshortcuts', 'G');
    wheel.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||wheel.disabled)return;
      clearTimeout(pressTimer);held=false;
      pressTimer=setTimeout(()=>{held=true;if(!preview)inspect();},380);
    });
    for(const event of ['pointerup','pointerleave','pointercancel'])wheel.addEventListener(event,()=>{
      clearTimeout(pressTimer);
      // 터치에서 pointerleave는 합성 click보다 먼저 온다. 다음 누르기까지 홀드를 기억한다.
      if(event==='pointercancel')held=false;
    });
    wheel.addEventListener('click',e=>{
      if(held&&e.detail>0){held=false;e.stopImmediatePropagation();}
    },true);
    const gateState = el('span', {class:'river-gate-state'});
    const gatePanel = el('div', {class:'river-gate-panel', hidden:true}, gateState, wheel);
    const undo = button('한 수 되돌리기', 'river-tool', undoMove);
    const assist = button('물길 힌트', 'river-tool', () => {
      const dir = hint(route, last(path));
      if (!dir) return;
      if (dir === 'turn') {
        wheel.classList.add('river-hinted');
        status.textContent = '지금 이 자리에서 바퀴를 한번 돌려 보세요.';
      } else {
        keys[dir].classList.add('river-hinted');
        status.textContent = '나루로 가려면 ' + directions[dir].label + ' 방향으로 저어 봐요.';
      }
    });
    const tools = el('div', {class:'river-tools'}, undo, assist, soundButton);
    const goal = el('p', {class:'river-goal'}, '배 옆의 물을 짚어 노란 깃발까지 가요. 한 번에 한 칸씩 움직여요.');
    const controls = el('div', {class:'river-controls'}, gatePanel, directionsBar,
      el('p', {class:'river-input-note'}, '옆 칸 짚기 · 밀기 · 방향키'));
    const view=picture();
    const result = el('section', {class:'river-result', hidden:true});
    const journal = el('dialog', {class:'river-journal', 'aria-label':'항해 일지'});
    const storyNote = el('p', {class:'river-story-note'}, '『탐험대 이야기』 탐험대 수첩 속 물길 놀이예요. 수문과 바퀴는 성경에 나오지 않아요.');
    const screen = el('main', {class:isLockCourse ? 'river-screen river-locks' : 'river-screen river-channels'},
      el('nav', {class:'river-nav'}, back, button('급류 도전', 'river-nav-link courier-launch', () => {
        save(); depart(); markCourse('rapids'); open(leave, 'rapids');
      }), journalButton), storyNote,
      el('div', {class:'river-layout'},
        el('div', {class:'river-chart'}, routeNo, name, board,
          el('div', {class:'river-stats'}, counter, signal, reedLabel)),
        el('section', {class:'river-cockpit'}, goal, controls, result, status, tools)),
      journal);
    app.show(screen);
    screen.parentElement.classList.add('river-app');

    function openJournal(revealIndex) {
      if (journal.open) return;
      const list = el('ol', {class:'river-log-list'});
      routes.forEach((r, i) => {
        const rec = records[i];
        const item = el('li', {}, el('strong', {}, r.name), el('span', {}, rec
          ? (rec.best ? '가장 짧은 항해 ' + rec.best : '이전 항해 ' + rec.glideBest) + '수 · ' + (rec.flower ? '갈대 기록' : '갈대 미발견')
          : i === index ? '항해 중' : '미탐험'));
        if (rec) {
          const page = pages[i], beat = BO.palaceChapters[isLockCourse ? 1 : 0].beats[page.beat];
          const detail = el('details', {class:'river-entry'},
            el('summary', {}, page.title), el('p', {}, beat.words), app.refChip(beat.ref, true));
          if(surveyed[i])detail.append(el('p',{class:'river-find'},'『탐험대 이야기』 '+(isLockCourse?locks[i]+' · 문이 어떻게 바뀔지 미리 봤어요.':landmarks[i].message)));
          const pair=charts[i],record=voyages[i];
          // 같은 길을 두 번 그리지 않는다. 샛길과 관찰이 겹치면 한 막대에 두 위치를 남긴다.
          const same=record&&record.course===pair?.side?.course;
          if(pair&&(pair.side||pair.quick&&pair.quick.course!==record?.course)){
            detail.append(branchReview(i,pair,same?record:null));
          }
          if(record&&!same)detail.append(replay(i,record));
          if(!record)detail.append(el('p',{class:'river-find'},(isLockCourse?'항로':'관찰 표시')+'를 남기려면 '+(isLockCourse?gateTasks[i]:landmarks[i].label+' 옆에서 관찰하고 나루에 닿아요.')));
          detail.open = revealIndex === i;
          item.append(detail);
        }
        if (rec && last(path).arrived && i !== index) {
          item.append(button('다시 항해', 'river-tool', () => { journal.close(); begin(i); }));
        }
        list.append(item);
      });
      journal.replaceChildren(el('h2', {}, isLockCourse ? '수문 항해 일지' : '항해 일지'),
        el('p', {}, '오래전, 모세의 어머니가 아기를 갈대 상자에 담아 강가 갈대 사이에 두었어요. ', app.refChip('출 2:3', true)),
        button(isLockCourse ? '첫 네 물길로' : '수문 탐험으로', 'river-course-link', switchCourse), list, button('물길로 돌아가기', 'river-primary', () => journal.close()));
      journal.showModal();
      const opened=journal.querySelector('details[open]');
      if(opened){
        opened.querySelector('summary').focus({preventScroll:true});
        opened.scrollIntoView({block:'start'});
      }
    }
    journal.addEventListener('close', () => journalButton.focus({preventScroll:true}));
    function stopMotion() {
      endPulse();stroke=0;
      if (animation) cancelAnimationFrame(animation);
      animation = 0; moving = 0;
    }
    function paint(pos = last(path), found = pos.found) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!(w && h)) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(w * dpr), height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(width / route.rows[0].length, 0, 0, height / route.rows.length, 0, 0);
      const stage=isLockCourse?0:sideStep();
      BO.drawNileBoard(ctx, {rows:route.rows, boat:pos, reed:route.reed, dock:route.dock, direction, found, gateOpen:last(path).gateOpen,
        pulse,stroke,preview,gates:route.gates,trail:surveyed[index]||passed?path.slice(-12):null,
        branch:isLockCourse?null:branchMap(index,stage),previous:stage&&earlierSide?earlierSide:earlier,
        marker:isLockCourse?null:{...landmarks[index],type:index+1,scanned:!!pin}});
    }
    const observer = new ResizeObserver(() => { if (!moving) paint(); });
    observer.observe(canvas);
    function describe() {
      const p = last(path);
      const coord = point => (point.y + 1) + '행 ' + (point.x + 1) + '열';
      let mapLabel = '배 ' + coord(p) + ', 나루 ' + coord(route.dock) + ', 갈대 ' + coord(route.reed);
      if (isLockCourse) {
        const atWheel = route.rows[p.y][p.x] === 'T';
        const gold = p.gateOpen ? '황금 수문 열림' : '황금 수문 닫힘';
        const blue = route.paired ? (p.gateOpen ? ' · 푸른 수문 닫힘' : ' · 푸른 수문 열림') : '';
        gatePanel.hidden = false;
        gateState.textContent = gold + blue;
        wheel.disabled = !atWheel || p.arrived;
        wheel.classList.remove('river-hinted');
        const gates = route.gates.map(g => (g.type === 'A' ? '황금 수문 ' : '푸른 수문 ') + coord(g));
        mapLabel += ', 바퀴 ' + route.wheels.map(coord).join(', ') + ', ' + gates.join(', ') + ', ' + gold + blue;
      }
      if(!isLockCourse){
        const b=branches[index],[x,y]=b.cells[0],stage=sideStep();
        if(stage&&(!passed||passed===moves.length)){
          if(!view.isConnected)goal.after(view);
          BO.drawNileStudy(view,index,stage);
        }else view.remove();
        mapLabel+=', '+landmarks[index].label+' '+coord(landmarks[index])+
          ', 선택 샛길 '+b.name+' 시작 '+coord({x,y})+' · '+b.hint;
      }
      canvas.setAttribute('aria-label', mapLabel);
      if(!p.arrived){
        if(isLockCourse&&(surveyed[index]||moves.includes('turn'))){
          const progress=gateProgress(index,moves,path);
          goal.textContent=progress.done?'항로 완성! 이제 나루에 닿으면 일지에 남아요.':
            '선택 · '+gateTasks[index]+' '+progress.text;
        }else if(isLockCourse)goal.textContent=route.paired
          ?'한 칸씩 나루까지! 미리 보기를 누르면 선택 도전이 보여요.'
          :'한 칸씩 바퀴까지 가서 돌려요. 금빛 문을 지나면 항로도 남아요.';
        else{
          const b=branches[index],stage=sideStep();
          goal.textContent=passed&&passed===moves.length?b.scene:
            !passed&&stage?b.cues[stage-1]:
            nearPoint()&&!pin?'지금 ‘'+closeActions[index]+'’를 눌러 나만의 항로를 남겨요.':
            passed?b.name+' ✓ 노란 깃발에 닿으면 일지에 남아요.':
            pin?'관찰 표시 ✓ 노란 깃발로 가거나 푸른 테를 따라가요.':
            earlier?'점선은 지난 최단 길이에요. 푸른 테는 선택 샛길이에요.':
            '배 옆을 짚어 노란 깃발까지! 푸른 테는 선택 샛길이에요.';
        }
      }
      nameSignal();
      counter.textContent = (isLockCourse ? '항해  ' : '노 젓기  ') + moves.length + '수';
      reedLabel.textContent = p.found ? '갈대 발견' : '갈대 미발견';
      reedLabel.classList.toggle('reed-found', p.found);
      for (const [dir, key] of Object.entries(keys)) {
        key.setAttribute('aria-disabled', String(!sail(route, p, dir)));
        key.classList.remove('river-hinted');
      }
      undo.disabled = moves.length === 0;
      assist.disabled = p.arrived;
    }
    function showStage() {
      highlights.replaceChildren();preview=false;
      routeNo.textContent = (isLockCourse ? '수문 탐험' : '나일강 물길') + '  ·  ' +
        String(index + 1).padStart(2, '0') + ' / ' + String(routes.length).padStart(2, '0');
      name.textContent = route.name;
      board.style.setProperty('--river-cols', route.rows[0].length);
      board.style.setProperty('--river-rows', route.rows.length);
      const atDock = last(path).arrived;
      loadComparison();
      goal.hidden = controls.hidden = atDock;
      result.hidden = !atDock;
      if (atDock) {
        const next = index < routes.length - 1
          ? button('다음 물길', 'river-primary', () => begin(index + 1))
          : button('완성한 항해 일지', 'river-primary', openJournal);
        result.replaceChildren(el('h2', {}, '나루에 도착했어요!'),
          el('p', {}, last(path).found ? '이번 물길의 갈대를 일지에 그렸어요.' : '갈대를 지나는 또 다른 길도 있어요.'),
          next, button('이 물길 다시 타기', 'river-tool', () => begin(index)));
        result.append(button('발견한 기록 · ' + pages[index].title, 'river-discovery', () => openJournal(index)));
        const reached=isLockCourse?gateProgress(index,moves,path).done:!!pin;
        result.append(el('p',{class:'river-find'},reached&&voyages[index]?'일지에서 '+logPoint()+' 항로를 되짚어 보세요.':
          '다른 도전 · '+(isLockCourse?gateTasks[index]:landmarks[index].label+' 옆에서 관찰하고 와요.')));
        if(!isLockCourse){
          const pair=charts[index],b=branches[index];
          const summary=passed?b.name+' ✓ '+moves.length+'수'+(records[index].best?' · 최단 '+records[index].best+'수':''):
            pair.side?b.name+' '+pair.side.steps+'수 · 이번 '+moves.length+'수':'선택 샛길 · '+b.hint;
          result.querySelector('p').after(el('p',{class:'river-branch-result'},summary));
          if(passed){
            const strip=picture();
            BO.drawNileStudy(strip,index,b.cells.length);
            result.querySelector('.river-discovery').before(strip);
          }
        }
        if (index === routes.length - 1) {
          result.append(button(isLockCourse ? '첫 네 물길로' : '수문 탐험으로', 'river-course-link', switchCourse));
        }
        if (!firstFocus) next.focus({preventScroll:true});
      }
      status.textContent=atDock?'':isLockCourse?'갈대를 지나 나루에 닿으면 일지에 갈대 그림이 남아요.':
        passed?'샛길을 이었어요. 이제 나루에 닿으면 일지에 남아요.':
        '갈대를 지나면 일지에 남아요. '+branches[index].hint;
      describe(); paint(); updateSound();
      if (firstFocus) name.focus({preventScroll:true});
      firstFocus = false;
    }
    function begin(i) {
      stopMotion(); route = routes[i]; index = i;
      path = [start(route)]; moves = []; direction = 'up';pin=0;passed=0;
      save(); showStage(); name.focus({preventScroll:true});
    }
    function undoMove() {
      if (!moves.length) return;
      stopMotion(); const action = moves.pop(); path.pop(); direction = heading();
      if(pin>moves.length)pin=0;
      if(passed>moves.length)passed=0;
      save(); showStage(); status.textContent = action === 'turn' ? '바퀴를 돌리기 전으로 돌아왔어요.' : '노를 젓기 전 자리예요.';
    }
    function move(dir) {
      if (journal.open || last(path).arrived) return;
      const before = last(path), next = sail(route, before, dir);
      preview=false;nameSignal();endPulse();
      if(!next){
        if(dir==='turn')return;
        direction=dir;
        const x=before.x+directions[dir].x,y=before.y+directions[dir].y;
        const gate='AB'.includes(route.rows[y]?.[x]||'?');
        status.textContent=gate?'닫힌 수문이에요. 구리 바퀴에 가서 돌려 봐요.':'그쪽은 막혔어요. 다른 방향으로 저어 봐요.';
        ripple(before,true);tone(147);return;
      }
      // 연속 입력은 직전 한 칸을 마친 위치에서 받는다. 자동으로 움직일 입력을 쌓지 않는다.
      if (moving) stopMotion();
      const wasFollowing=!isLockCourse&&!passed&&sideStep()>0;
      moves.push(dir); path.push(next);
      if(!isLockCourse&&!passed&&sideStep()===branches[index].cells.length)passed=moves.length;
      if (dir === 'turn') {
        save(); describe(); paint(); signalGates(); tone(330); tone(440, .08);
        status.textContent = '문이 움직였어요. 열린 물길로 한 칸씩 가 보세요.';
        return;
      }
      direction = dir;
      if (next.arrived) {
        const prior = records[index];
        records[index] = {...prior, best:Math.min(prior?.best ?? Infinity, moves.length), flower:next.found || !!prior?.flower};
        if(isLockCourse?gateProgress(index,moves,path).done:pin>0)voyages[index]=recordedCourse();
        if(!isLockCourse)chartArrival();
      }
      moving = 1; save(); tone(247); describe();
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 105;
      const started = performance.now();
      function frame(time) {
        const part = duration ? Math.min(1, Math.max(0, (time - started) / duration)) : 1;
        const t = part * (2 - part);
        const pos = {x:before.x + (next.x - before.x) * t, y:before.y + (next.y - before.y) * t};
        stroke=part;paint(pos, before.found || (next.found && part === 1));
        if (part < 1) { animation = requestAnimationFrame(frame); return; }
        animation = 0; moving = 0;stroke=0;
        describe();
        if (next.arrived) { tone(392); tone(523, .13); showStage(); }
        else if(passed===moves.length){
          status.textContent=earlierSide?'금빛 점선은 지난번 샛길이에요.':'샛길을 이었어요! 나루에서 이 길을 다시 볼 수 있어요.';
          ripple({x:next.x,y:next.y});tone(523,.12);
        }else if(wasFollowing&&!sideStep()){
          goal.textContent='샛길을 벗어났어요. 푸른 테로 돌아가거나 나루로 가요.';
          status.textContent='한 수 되돌리면 아까 자리에서 이어 갈 수 있어요.';
        }else if (route.rows[next.y][next.x] === 'T') status.textContent = '바퀴에 닿았어요. 돌리거나 그대로 노를 저을 수 있어요.';
        else if (next.found && !before.found) { tone(523); status.textContent = nearPoint()&&!pin?'갈대를 발견했어요! 옆에 있는 것도 살펴볼까요?':'갈대를 발견했어요! 이제 나루로 가요.'; }
        else if(!isLockCourse&&sideStep()&&earlierSide)status.textContent='금빛 점선은 지난번 샛길을 따라가요.';
        else status.textContent = '배가 멈췄어요. 다음 방향을 골라 보세요.';
      }
      frame(started);
    }
    const keyMap = {ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', w:'up', s:'down', a:'left', d:'right'};
    window.addEventListener('keydown', event => {
      if (journal.open || event.altKey || event.ctrlKey || event.metaKey) return;
      if(event.key.toLowerCase()==='v' && !event.repeat){inspect();return;}
      if (isLockCourse && event.key.toLowerCase() === 'g') {
        if (!wheel.disabled && !event.repeat) move('turn');
        return;
      }
      if (!Object.hasOwn(keyMap, event.key)) return;
      event.preventDefault();
      if (!event.repeat) move(keyMap[event.key]);
    }, {signal:events.signal});
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = {x:e.clientX, y:e.clientY};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointercancel', () => { pointer = null; });
    canvas.addEventListener('pointerup', e => {
      if (!pointer || !e.isPrimary) return;
      const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
      pointer = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) {
        const rect = canvas.getBoundingClientRect();
        touchBoard(Math.floor((e.clientX-rect.left)*route.rows[0].length/rect.width),Math.floor((e.clientY-rect.top)*route.rows.length/rect.height));
        return;
      }
      move(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up');
    });
    if (isLockCourse || selected || app.state.nileCourse || (legacy && old.moves)) save();
    showStage();
  }
  app.nile = {open};
})();
