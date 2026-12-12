// 두 지도의 선택 관찰. 본문과 완주 조건은 road.js에서 관리한다.
window.RoadTraces = (() => {
  'use strict';
  const el=(type,cls,text)=>{
    const node=document.createElement(type);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  function panel(width,height){
    const c=el('canvas');
    c.width=width;c.height=height;
    return c;
  }
  const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
  const bankHit=(id,n)=>Number.isInteger(n)&&n<=100&&(id==='J'?Math.abs(n-50)<=18:n>=65);
  let spread;
  // 관찰경 그림에서 실제로 누른 부분을 오려 쓴다. 낮은 발판에서는 상자나 누이가 보이지 않는다.
  function bank(task,id,enter){
    const low=id==='J';
    if(!spread){
      spread=panel(540,156);
      makeRoadArt(spread).reedsPair(['J','S'],50);
    }
    const lens=panel(360,156),c=lens.getContext('2d');
    lens.className='rd-bank';lens.tabIndex=0;
    lens.setAttribute('role','slider');
    lens.setAttribute('aria-label',low?'발판에서 물결의 중심 찾기':'둑의 갈대 사이로 시야 넓히기');
    lens.setAttribute('aria-description','좌우 방향키로 옮긴 뒤 엔터로 기록해요. 아래 기록 단추로 바로 남길 수 있어요.');
    lens.setAttribute('aria-valuemin','0');lens.setAttribute('aria-valuemax','100');
    const tip=el('span','rd-bank-tip',low?'물결 한가운데를 짚어요.':'갈대를 오른쪽으로 걷어 봐요.');
    tip.setAttribute('role','status');
    task.replaceChildren(lens,tip);
    let pos=0,contact=null,above=false;
    const ring=(x,y,w,h,color,width)=>{
      c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    };
    function screen(){
      c.drawImage(spread,low?0:270,0,268,156,0,0,360,156);
      if(low){
        ring(186,110,50,18,'#fff0c5',3);
        ring(186,110,19,8,'#fff9e0',3);
        if(pos){
          ring(pos*3.6,above?43:110,14,12,'#1f3e4c',6);
          ring(pos*3.6,above?43:110,14,12,!above&&bankHit(id,pos)?'#fff6ad':'#e3f7f9',3);
        }
      }else{
        // 커튼처럼 덮이는 앞 갈대만 젖힌다. 둑·누이·상자는 제자리에 남는다.
        c.save();
        // 손잡이가 밝은 띠에 닿으면 마지막 갈대 두어 포기가 시야 밖으로 젖혀진다.
        c.translate(bankHit(id,pos)?392:pos*3.75,0);
        for(let k=0;k<20;k++){
          const x=k*19-8,t=14*Math.sin(k*.74);
          c.beginPath();c.moveTo(x-8,163);
          c.quadraticCurveTo(x+t,86,x+t*2-16,-15);
          c.quadraticCurveTo(x+t+29,84,x+20,163);
          c.fillStyle=['#57785c','#8d975b','#355c4e','#6b844c'][k%4];c.fill();
          c.beginPath();c.moveTo(x,159);c.quadraticCurveTo(x+t,57,x+t*2-16,-12);
          c.strokeStyle='#dfc975';c.lineWidth=1.6;c.stroke();
        }
        c.restore();
        const left=20+pos*2.95;
        c.fillStyle='#152c32df';c.fillRect(0,118,360,38);
        c.fillStyle='#d6f8ce75';c.fillRect(210,122,132,28);
        c.beginPath();c.moveTo(26,136);c.lineTo(330,136);c.lineTo(318,126);
        c.moveTo(330,136);c.lineTo(318,146);c.lineWidth=4;c.strokeStyle='#fff0ba';c.stroke();
        c.beginPath();c.arc(left,136,13,0,Math.PI*2);
        c.fillStyle='#e6ac51';c.fill();
        ring(left,136,13,13,'#ffefc0',3);
      }
      lens.setAttribute('aria-valuenow',String(pos));
      lens.setAttribute('aria-valuetext',above?'물결 위쪽':low?(bankHit(id,pos)?'물결의 중심':pos<50?'물결 왼쪽':'물결 오른쪽'):
        bankHit(id,pos)?'상자와 누이가 함께 보여요.':'시야 '+pos+'%');
    }
    function look(n,sky=false){
      pos=clamp(n);above=sky;screen();
      if(above){tip.textContent='물결은 아래쪽에 있어요.';return;}
      tip.textContent=bankHit(id,pos)?(low?'물결의 중심이에요.':'두 모습이 보여요.')+' 놓거나 엔터!':
        low?(pos<50?'물결이 더 오른쪽이에요.':'물결이 더 왼쪽이에요.'):
        pos<46?'오른쪽으로 더 밀어요.':'상자 곁 둑도 보여야 해요.';
    }
    function take(){
      if(above)return;
      if(bankHit(id,pos))enter(pos);
      else look(pos);
    }
    const point=e=>{
      const r=lens.getBoundingClientRect();
      look(100*(e.clientX-r.left)/r.width,low&&e.clientY-r.top<.29*r.height);
    };
    // 손을 떼면 관찰경 자리에 결과 창이 열린다. 같은 터치에서 생기는 마우스 클릭이
    // 새로 열린 '다음 현장으로'로 이어지지 않도록 관찰경의 한 손가락 입력에만 적용한다.
    lens.addEventListener('touchstart',e=>{
      if(e.touches.length===1&&e.cancelable)e.preventDefault();
    },{passive:false});
    lens.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      contact=e.pointerId;lens.setPointerCapture(e.pointerId);point(e);
    });
    lens.addEventListener('pointermove',e=>{if(e.pointerId===contact)point(e);});
    lens.addEventListener('pointerup',e=>{
      if(e.pointerId!==contact)return;
      contact=null;point(e);take();
    });
    lens.addEventListener('pointercancel',e=>{
      if(e.pointerId===contact){contact=null;look(0);}
    });
    lens.addEventListener('focus',()=>{
      if(lens.matches(':focus-visible'))tip.textContent=low?'← → 물결로 맞추고 엔터!':'→ 갈대를 걷고 엔터!';
    });
    lens.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const shift={Home:0,End:100,ArrowLeft:pos-10,ArrowRight:pos+10,ArrowUp:pos+10,ArrowDown:pos-10};
      if(!Object.hasOwn(shift,e.key)&&!['Enter',' '].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(Object.hasOwn(shift,e.key))look(shift[e.key]);
      else if(!e.repeat)take();
    });
    screen();
  }

  function annotate(canvas,order,ratio,marks){
    if(!marks)return '';
    const c=canvas.getContext('2d'),cut=Math.round(270+(50-ratio)*4.2);
    const found=[];
    c.save();
    for(const [i,id] of order.entries()){
      if(!bankHit(id,marks[id]))continue;
      const start=i?cut:0,width=i?540-cut:cut-2,scale=Math.max(1,width/268);
      if(width<136)continue;
      const offset=start+(width-268*scale)/2;
      c.save();c.beginPath();c.rect(start,0,width,156);c.clip();
      const mark=(x,y,w,h)=>{
        c.beginPath();c.ellipse(offset+x*scale,y,w*scale,h,0,0,Math.PI*2);
        c.lineWidth=5;c.strokeStyle='#11373dbb';c.stroke();
        c.lineWidth=2;c.strokeStyle='#fff0ae';c.stroke();
      };
      if(id==='J'){
        mark(2.68*marks.J,108+3*scale,16,10);
        found.push('물결 짚음');
      }else{
        mark(80,80+24*scale,30,16*scale);mark(213,40+35*(scale-1),21,24*scale);
        found.push('두 모습 찾음');
      }
      c.restore();
    }
    c.restore();
    return found.length?' · '+found.join(' / '):'';
  }

  // 안내는 한 번에 네 걸음. 실제로 밟은 만큼만 남기고, 벗어나면 자국을 찾은 자리부터 다시 시작한다.
  const places=['A','H','E'];
  const count=n=>Number.isInteger(n)&&n>0&&n<=4?n:0;
  const recorded=(s,k)=>count(s.guided?.[k]);
  const direction=(s,p)=>p.x>s.x?'e':p.x<s.x?'w':p.y>s.y?'s':'n';
  function follow(s,pathTo,sites){
    const target=s.guide?.target;
    if(!places.includes(target)||s.flags[target]||s.guide.off)return [];
    const n=count(s.guide.n);
    return pathTo(sites[target]).slice(0,4-n);
  }
  function walk(s,points,x,y){
    const guide=s.guide;
    if(!guide||!places.includes(guide.target))return;
    if(!points.length){delete s.guide;return;}
    if(points[0].x!==x||points[0].y!==y){
      guide.off=true;
      return;
    }
    const n=count(guide.n)+1;
    guide.n=n;
    const marks=s.guided||={};
    marks[guide.target]=Math.max(recorded(s,guide.target),n);
  }
  function trail(root,s,points,signs){
    const target=s.guide?.target;
    if(!places.includes(target))return;
    const n=count(s.guide.n),task=root.querySelector('#rd-task');
    if(s.guide.off){
      task.textContent='자국에서 벗어났어요. 되돌리거나 다시 살펴봐요.';
    }else if(points.length){
      const dir=direction(s,points[0]);
      const key=root.querySelector('[data-go="'+dir+'"]');
      key.classList.add('rd-guide-next');
      key.setAttribute('aria-description','다음 발자국');
      task.textContent=signs[target]+' · '+({n:'북쪽 ↗',w:'서쪽 ↖',e:'동쪽 ↘',s:'남쪽 ↙'})[dir]+' 자국을 밟아요. '+n+'/'+(n+points.length);
    }else if(n){
      task.textContent=signs[target]+' 발자국 '+n+'개를 밟았어요. '+root.querySelector('#rd-act').textContent+'!';
    }
  }
  // 한 걸음씩 이어진 안내가 많을수록 친구가 천천히 답한다. 두 응답의 간격은 서로 독립적이다.
  const words={fast:'빨랐어요',now:'맞았어요',slow:'늦었어요'};
  function drawing(canvas,beats,fraction,lit,lengths){
    const c=canvas.getContext('2d');
    c.setTransform(2,0,0,2,0,0);
    c.lineCap='round';
    const circle=(x,y,w,h,ink,angle=0)=>{
      c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fillStyle=ink;c.fill();
    };
    const bg=c.createLinearGradient(0,0,0,74);
    bg.addColorStop(0,'#1d555c');bg.addColorStop(1,'#0e3038');
    c.fillStyle=bg;c.fillRect(0,0,320,74);
    for(let i=0;i<26;i++)circle((i*107)%320,12+(i*23)%59,3+i%7,.6,'#a5ded35e',.03);
    c.fillStyle='#bf8c58';c.fillRect(0,44,320,30);
    c.beginPath();c.moveTo(0,36);c.bezierCurveTo(123,58,194,26,320,43);
    c.lineTo(320,74);c.lineTo(0,74);c.fillStyle='#e7c288';c.fill();
    for(let i=0;i<54;i++)circle((i*137)%320,49+i*71%25,1.4,.65,'#b78555a8');
    for(let i=0;i<3;i++){
      const x=42+i*118;
      const past=i<beats,active=i===beats&&lit;
      if(i){
        const steps=lengths[i-1]||3;
        for(let j=0;j<steps;j++){
          const touched=past||i===beats&&j<fraction*steps;
          const px=x-60+(j-(steps-1)/2)*16,py=52+(j%2?7:-3);
          circle(px,py,5,3,touched?'#493224':'#ba915f',-.15);
          circle(px+6,py-2,1.6,2,touched?'#493224':'#ba915f');
        }
      }
      if(active)circle(x,30,29,29,'#fbf2ba');
      circle(x,33,23,22,'#643e31');
      circle(x,29,23,22,'#a95d38');
      circle(x,28,20,19,past||active?'#ffdf96':'#7f8a73');
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4;
        circle(x+21*Math.cos(a),29+21*Math.sin(a),3.5,2,'#f4ce82',a);
      }
      c.fillStyle='#372b23';c.font='bold 20px sans-serif';c.textAlign='center';c.fillText(String(i+1),x,35);
      if(past)for(const dir of [-1,1])circle(x+dir*4,61,2.2,5,'#72503e',dir*.14);
    }
  }
  function drum(state,box,ops,tone,finish){
    const order=state.notes.filter(k=>k==='A'||k==='H');
    const lengths=[0,1].map(i=>recorded(state,order[i]));
    const interval=i=>760+lengths[i]*80;
    const meter=el('div','rd-drum'),art=panel(640,148);
    art.setAttribute('aria-hidden','true');
    const cue=el('span','rd-beat-cue','첫 박은 언제든 좋아요.');
    cue.setAttribute('role','status');
    const card=el('span','rd-beat-last',lengths.some(Boolean)?'밟은 자국이 많으면 천천히 와요.':'발자국이 차면 불이 켜져요.');
    meter.append(art,cue,card);box.insertBefore(meter,ops);
    const pad=el('button','rd-beat-pad','소고 치기');
    ops.append(pad);
    let beats=0,timers=[];
    const result=[];
    const reset=()=>{for(const t of timers)clearTimeout(t);timers=[];};
    function paint(phase,fraction,label){
      meter.dataset.phase=phase;
      drawing(art,beats,fraction,phase==='now',lengths);
      if(label)cue.textContent=label;
    }
    function waitForBeat(){
      reset();
      const n=beats-1,which=order[n]==='H'?'오른쪽':'왼쪽';
      const ms=interval(n);
      paint('wait',0,which+' 친구 · '+(lengths[n]?lengths[n]+'걸음':'답장')+' 기다려요.');
      const steps=lengths[n]||3;
      for(let i=1;i<steps;i++)timers.push(setTimeout(()=>paint('wait',i/steps),ms*i/steps));
      timers.push(setTimeout(()=>{
        paint('now',1,'지금 함께 쳐요!');
        tone(297,191,.17);
        timers.push(setTimeout(()=>paint('late',1,'불이 꺼졌어요. 계속 쳐도 돼요.'),415));
      },ms));
    }
    function visible(){
      reset();
      if(!document.hidden&&beats>0&&beats<3)waitForBeat();
    }
    pad.onclick=()=>{
      if(document.hidden||beats>=3)return;
      reset();
      if(beats){
        // 화면에 실제로 드러난 신호를 따른다. 긴 프레임에 화면과 시계가 따로 놀지 않게 한다.
        const timing=meter.dataset.phase==='wait'?'fast':meter.dataset.phase==='now'?'now':'slow';
        result.push(timing);
        card.textContent=(beats+1)+'박 · '+words[timing]+'.'+(timing==='fast'?' 불이 켜질 때까지 기다려요.':
          timing==='slow'?' 불이 꺼지기 전에 쳐요.':' 친구와 나란히 걸었어요.');
      }
      beats++;tone(128,45,.2);pad.textContent='둥 '+beats+'/3';
      if(beats===3){
        state.rhythm={checks:result,steps:lengths,goal:recorded(state,'E')};
        finish();
      }else waitForBeat();
    };
    art.onclick=()=>pad.click();
    drawing(art,0,0,false,lengths);
    document.addEventListener('visibilitychange',visible);
    return ()=>{reset();document.removeEventListener('visibilitychange',visible);};
  }
  function review(record){
    const checks=record?.checks;
    if(!Array.isArray(checks)||checks.length!==2||!checks.every(k=>Object.hasOwn(words,k)))return null;
    const summary=el('div','rd-echo');
    const steps=[0,1].map(i=>count(record.steps?.[i]));
    const total=checks.filter(k=>k==='now').length;
    summary.append(el('strong','', '『탐험대 이야기』 · 함께 친 박 '+total+'/2'),
      el('span','', '첫 박은 시작 · 둘째 '+words[checks[0]]+' · 셋째 '+words[checks[1]]));
    const goal=count(record.goal);
    if(goal||steps.some(Boolean))summary.append(
      el('span','', '한 번에 가장 길게 밟은 자국'),
      el('span','', '첫 친구 '+steps[0]+'개 → 둘째 '+steps[1]+'개'+(goal?' → 건너편 '+goal+'개':'')));
    return summary;
  }
  return {bank,annotate,follow,walk,trail,drum,review};
})();
