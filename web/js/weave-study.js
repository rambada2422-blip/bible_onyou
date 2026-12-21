/* 출 36:8·11은 기존 두루마리에서 확인한다. 여기서 짜는 무늬는 탐험대 수첩에 붙이는 창작 띠다. */
(function(){
  'use strict';
  const {el,save}=BO.app2d;
  const colors=[
    ['청색','#164462','#3479a1','#93d7df'],
    ['자색','#572b57','#90568a','#e2a7ce'],
    ['홍색','#822f29','#c25944','#ffb077']
  ];
  const make=(name,fn,cls='')=>BO.app2d.tapAfterDrag(el('button',{type:'button',class:cls,on:{click:fn}},name));
  const isTone=t=>Number.isInteger(t)&&t>=0&&t<3;
  function valid(record,finished=false){
    return record&&isTone(record.tone)&&[3,4,5].includes(record.count)&&
      typeof record.steps==='string'&&/^[01]*$/.test(record.steps)&&
      (finished?record.steps.length===record.count:
        record.steps.length<record.count&&typeof record.reverse==='boolean'&&typeof record.loaded==='boolean'&&(!record.steps||record.loaded));
  }
  const finishedOf=s=>valid(s?.ribbon,true)?s.ribbon:null;
  const bands=tone=>[(tone+1)%3,tone,(tone+2)%3];
  const over=(item,i)=>item.reverse?item.count-1-i:i;
  function describe(item){
    return colors[item.tone][0]+'실 · '+Array.from(item.steps).map(s=>s==='1'?'위':'아래').join(' ');
  }
  function station(item,i){return 87+626*(over(item,i)+.5)/item.count;}
  // 위아래 두 줄은 미리 짜인 실, 가운데는 손이 남긴 실이다. 좌우 방향이 달라도 완성 띠의 순서는 같다.
  function paint(canvas,item,tip=null,plain=false){
    const g=canvas.getContext('2d'), count=item.count,cell=626/count;
    const done=item.steps.length===count;
    const threads=bands(item.tone);
    const path=(d,fill,stroke,line=1)=>{
      const p=new Path2D(d);
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke(p);}
    };
    // 고침 102 (12-19): iOS·iPadOS 16 전 사파리에는 canvas roundRect가 없다. 없으면 네모로 그린다 (river-map.js와 같은 방식).
    function rect(x,y,w,h,r,fill){
      g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);g.fillStyle=fill;g.fill();
    }
    function gradient(y,h,inks){
      const shade=g.createLinearGradient(0,y,0,y+h);
      inks.forEach((ink,i)=>shade.addColorStop(i/(inks.length-1),ink));return shade;
    }
    function line(x,y,X,Y,color,width=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    g.save();g.scale(canvas.width/800,canvas.height/380);
    g.lineJoin=g.lineCap='round';
    rect(0,0,800,380,0,'#183734');
    const thread=gradient(41,298,['#b4955e','#ffefb2','#ebd09a','#f8e3a9','#ae8558']);
    rect(46,42,708,302,4,thread);
    // 날실과 북이 지나간 자리. 어느 줄에 남겼는지는 색과 별개로 읽힌다.
    for(let x=49;x<754;x+=7){
      line(x,43,x,341,'#7a532e55',2);line(x+2,43,x+2,341,'#fff4cb97',2);
    }
    for(let y=43;y<344;y+=6)line(48,y,753,y,y%12>6?'#7d57353a':'#fff4d94d',1.5);
    for(const [j,y] of [[0,77],[2,302]]){
      const band=colors[threads[j]];
      for(let i=0;i<5;i++){
        const v=y+i*6-12;
        line(46,v,753,v,band[1],5);line(46,v-1,753,v-1,band[3],1);
        for(let x=55+(i%2)*10;x<747;x+=20)line(x,v,x+6,v,band[2],5);
      }
    }
    for(const x of [30,748]){
      rect(x+6,18,34,355,10,'#291c1c66');rect(x,12,32,355,12,'#a06439');
      line(x+6,20,x+6,358,'#f5cd82',4);line(x+29,20,x+29,355,'#70462a',4);
    }
    for(const y of [12,329]){
      rect(9,y+7,782,40,15,'#3d282676');
      rect(7,y,782,40,15,gradient(y,40,['#7e4220','#d89750','#91512b','#623518']));
      line(30,y+12,762,y+12,'#ffcd7d80',2.2);
      for(const x of [45,760]){
        rect(x-10,y+10,20,20,10,'#513321');rect(x-9,y+9,19,19,10,'#ffdd85');
        line(x-4,y+23,x+4,y+15,'#895024',3);
      }
    }
    for(let i=0;i<count;i++){
      const x=station(item,i);
      rect(x-14,104,28,173,12,'#83542e48');
      for(let n=-8;n<=8;n+=4)line(x+n,105,x+n,271,n%8?'#fff3cb':'#c3a679',4);
      for(const y of [141,240]){
        rect(x-14,y-13,28,28,14,'#fff1be');
        rect(x-12,y-14,24,24,12,'#644734');
      }
      if(item.loaded&&i===item.steps.length&&!plain){
        rect(x-cell*.40,105,cell*.80,169,18,'#ffc64d33');
        g.strokeStyle='#20594f';g.lineWidth=4;g.setLineDash([10,7]);g.stroke();g.setLineDash([]);
        for(const y of [141,240]){
          g.beginPath();g.arc(x,y,24,0,Math.PI*2);
          g.strokeStyle='#1b564c';g.lineWidth=6;g.stroke();
        }
      }
    }
    if(item.loaded||done){
      const strand=new Path2D(),from=item.reverse?732:68;
      const ink=colors[item.tone];
      let prev=from,py=190;
      strand.moveTo(from,py);
      for(let i=0;i<item.steps.length;i++){
        const x=station(item,i),y=item.steps[i]==='1'?141:240;
        strand.bezierCurveTo(prev+(x-prev)*.34,py,x+(prev-x)*.27,y,x,y);
        prev=x;py=y;
      }
      const hold=tip&&!done?tip:{x:done?800-from:station(item,item.steps.length),y:190};
      strand.quadraticCurveTo((prev+hold.x)/2,py,hold.x,hold.y);
      g.save();g.translate(1,6);g.strokeStyle='#50332259';g.lineWidth=18;g.stroke(strand);g.restore();
      for(const [w,tint] of [[20,ink[1]],[15,ink[2]],[5,ink[3]]]){
        g.strokeStyle=tint;g.lineWidth=w;g.stroke(strand);
      }
      g.setLineDash([1,10]);g.strokeStyle='#fff0be85';g.lineWidth=13;g.stroke(strand);g.setLineDash([]);
      for(let i=0;i<item.steps.length;i++){
        const x=station(item,i),y=item.steps[i]==='1'?141:240;
        line(x-1,y-13,x+1,y+11,'#984e3194',9);
        line(x-2,y-13,x,y+11,'#fff0bc',7);
      }
      if(!done&&!plain){
        g.save();g.translate(hold.x,hold.y);
        if(tip&&!matchMedia('(prefers-reduced-motion: reduce)').matches)g.rotate((hold.y-190)*.002);
        path('M-53 0Q-27 -33 34 -19L56 0L36 18Q-25 38 -53 0Z','#8a4b23','#4b321a',3);
        rect(-28,-17,56,35,15,ink[2]);
        for(let x=-17;x<20;x+=6)line(x,-13,x+5,14,ink[3],2.8);
        g.restore();
      }
    }
    g.restore();
  }
  function sample(item){
    const image=el('canvas',{class:'loom-sample',width:400,height:190,'aria-hidden':'true'});
    paint(image,item,null,true);return image;
  }
  function record(item,open){
    const stamp=make('',open,'loom-stamp');
    stamp.append(sample(item),el('span',{},colors[item.tone][0]+' 띠'+(item.found?' · 찾음':'')));
    stamp.setAttribute('aria-label','내 수첩 띠 · '+describe(item));
    stamp.setAttribute('aria-haspopup','dialog');
    stamp.setAttribute('aria-description',item.found?'다시 열어 보기':'같은 무늬 찾기');
    return stamp;
  }
  function markStop(node,saved){
    if(!saved)return;
    const item=finishedOf(saved);
    const n=saved.knots===7?3:[3,5].includes(saved.knots)?2:1;
    const notes=[];
    if(saved.observed)notes.push(n===3?'고리 세 곳 완료':(saved.allHooks?'세 곳 완료 · 다시 ':'고리 ')+n+'/3');
    if(item)notes.push(colors[item.tone][0]+' 띠'+(item.found?' 찾음':''));
    if(!notes.length)return;
    node.textContent='성막 천 살펴보기';
    const mark=el('span',{class:'loom-progress'},notes.join(' · '));
    if(item)mark.prepend(sample(item));
    node.append(mark);node.setAttribute('aria-description',notes.join(' · '));
  }
  function mount({parent,saved,read,toneSound}){
    const age=Math.max(0,['t1','t2','t3'].indexOf(BO.app2d.state.tier));
    const trigger=make('',()=>open(),'loom-open');
    trigger.setAttribute('aria-haspopup','dialog');
    function badge(){
      const old=finishedOf(saved);
      trigger.replaceChildren(el('span',{},'선택 · '+(valid(saved.ribbonDraft)?'수첩 띠 계속 엮기':
        old?(old.found?'내 띠 다시 보기':'내 수첩 띠 찾기'):'내 수첩 띠 짜기')));
      if(old)trigger.prepend(sample(old));
    }
    badge();parent.querySelector('.ts-page').append(trigger);
    function open(resume=false){
      if(parent.querySelector('.loom-dialog[open]'))return;
      let item=finishedOf(saved),draft=valid(saved.ribbonDraft)?saved.ribbonDraft:null;
      const name=el('h2',{id:'loom-title',tabindex:'-1'});
      const close=make('천 기록으로',()=>dialog.close(),'loom-close');
      const head=el('header',{},el('div',{},el('small',{},'탐험대 이야기 · 내 수첩'),name),close);
      const area=el('div',{class:'loom-body'});
      const dialog=el('dialog',{class:'loom-dialog','aria-labelledby':'loom-title'},head,area);
      const source=el('div',{class:'loom-source'});
      const fabric=make('실 · 출 36:8',()=>read('36:8',fabric));
      const loop=make('고리 · 출 36:11',()=>read('36:11',loop));
      const text=el('p',{class:'loom-credit'},'성막 천의 색실과 그룹 무늬는 8절에서 읽어요. 여기서 짜는 무늬는 우리 수첩 표시예요.');
      source.append(text,el('div',{},fabric,loop));
      const describeState=el('p',{class:'loom-note',role:'status'});
      function show(page,title,main,tools){
        saved.ribbonPage=page;name.textContent=title;
        area.replaceChildren(main,el('div',{class:'loom-side'},tools,source));
        save();
        if(dialog.open){dialog.scrollTop=0;name.focus({preventScroll:true});}
      }
      function makeBand(){
        if(!draft){
          draft={tone:item?(item.tone+1)%3:age,count:3+age,steps:'',loaded:false,reverse:false};
          saved.ribbonDraft=draft;
        }
        const loom=el('canvas',{class:'loom-art',width:800,height:380,role:'group','aria-label':'수첩 띠 짜기'});
        const cap=el('figcaption',{});
        const frame=el('figure',{class:'loom-frame'},loom,cap);
        const options=el('div',{class:'loom-colors',role:'group','aria-label':'실 고르기'});
        const [upper,goal,lower]=bands(draft.tone);
        const question=goal===0?'가장자리 고리와 같은 색실을 찾아요.':
          age===2?'고리에 쓴 색과 '+colors[goal===2?1:2][0]+'을 빼면 어떤 색실이 남을까요?':
          '위아래 두 줄에 없는 색실을 8절에서 찾아요.';
        const cards=colors.map(([label,dark,base,light],color)=>{
          const b=make(label+'실',()=>{
            if(color!==goal){
              describeState.textContent=(color===upper?'위':'아래')+'에 이미 있는 실이에요. '+(goal===0?'11절의 ‘고’가 고리예요. 색을 찾아봐요.':'8절의 세 색을 비교해요.');
              b.classList.add('loom-used');toneSound('tap');return;
            }
            draft.loaded=true;save();toneSound('found');update();
            loom.focus({preventScroll:true});loom.scrollIntoView({block:'nearest',inline:'nearest'});
          });
          const thread=el('span',{'aria-hidden':'true'});
          thread.style.setProperty('--thread',base);thread.style.setProperty('--dark',dark);thread.style.setProperty('--light',light);
          b.prepend(thread);return b;
        });
        options.append(cards[1],cards[0],cards[2]);
        const up=make('위로 통과',()=>!gesture&&add('1'));
        const down=make('아래로 통과',()=>!gesture&&add('0'));
        const undo=make('한 칸 풀기',()=>{
          if(gesture||!draft.steps)return;
          draft.steps=draft.steps.slice(0,-1);save();update();
          if(!draft.steps&&document.activeElement!==loom)up.focus({preventScroll:true});
        });
        const reverse=make('방향 바꾸기',()=>{if(gesture)return;draft.reverse=!draft.reverse;save();update();});
        const steer=el('div',{class:'loom-route'},up,down,undo,reverse);
        const tools=el('div',{class:'loom-tools'},describeState,options,steer);
        let gesture=null;
        function update(tip){
          const pending=draft.count-draft.steps.length;
          const direction=draft.reverse?'왼쪽':'오른쪽';
          loom.tabIndex=draft.loaded?0:-1;
          loom.classList.toggle('loom-ready',!!draft.loaded);
          loom.setAttribute('aria-label',draft.loaded?
            '수첩 띠 · '+direction+'으로 한 칸씩, 위나 아래 방향키로 통과 · '+pending+'칸 남음':
            '위쪽 '+colors[upper][0]+'실 · 아래쪽 '+colors[lower][0]+'실');
          cap.textContent=draft.loaded?colors[goal][0]+'실 · '+(draft.reverse?'←':'→')+' '+direction+'으로 '+draft.steps.length+'/'+draft.count+'칸':
            '위 '+colors[upper][0]+'실 · 아래 '+colors[lower][0]+'실';
          options.hidden=!!draft.loaded;steer.hidden=!draft.loaded;
          undo.hidden=!draft.steps;reverse.hidden=!!draft.steps;
          if(!tip)describeState.textContent=draft.loaded?
            '원하는 구멍을 따라 '+direction+'으로 그어 봐요. 위아래로 길을 바꿔도 돼요.':question;
          paint(loom,draft,tip);
        }
        function finish(){
          if(!draft||draft.steps.length!==draft.count)return;
          item={tone:draft.tone,count:draft.count,steps:draft.reverse?Array.from(draft.steps).reverse().join(''):draft.steps};
          saved.ribbon=item;delete saved.ribbonDraft;draft=null;
          toneSound('found');kept();
        }
        function add(bit){
          if(!draft?.loaded||draft.steps.length===draft.count)return;
          // 손을 놓아야 끝 칸을 확정한다. 누르는 중 창을 닫으면 직전 칸부터 이어간다.
          if(draft.steps.length===draft.count-1)draft={...draft};
          draft.steps+=bit;toneSound('tap');
          if(draft.steps.length<draft.count)save();
          else if(!gesture){finish();return;}
          update();
        }
        function trace(e){
          if(!gesture||gesture.id!==e.pointerId||!draft)return;
          const r=loom.getBoundingClientRect();
          const x=Math.round(800*(e.clientX-r.left)/r.width),y=Math.round(380*(e.clientY-r.top)/r.height);
          const progress=draft.reverse?800-x:x;
          if(x<0||x>800||y<44||y>342)return;
          if(Math.abs(y-190)>16){
            // 빠르게 건너간 구멍도 손이 그린 선 위에서 차례로 통과시킨다.
            while(draft.steps.length<draft.count){
              const target=87+626*(draft.steps.length+.5)/draft.count;
              if(progress<target-24)break;
              const weight=gesture.last&&progress>gesture.last.x?Math.max(0,Math.min(1,(target-gesture.last.x)/(progress-gesture.last.x))):1;
              const h=gesture.last?gesture.last.y+(y-gesture.last.y)*weight:y;
              add(h<190?'1':'0');
            }
          }
          gesture.last={x:progress,y};
          update({x,y});
        }
        loom.addEventListener('pointerdown',e=>{
          if(!draft?.loaded||!e.isPrimary||e.button!==0||gesture)return;
          const r=loom.getBoundingClientRect();
          const reverse=draft.steps?draft.reverse:e.clientX>r.left+r.width/2;
          const stationX=station({...draft,reverse},draft.steps.length);
          if(Math.abs((e.clientX-r.left)*800/r.width-stationX)>626/draft.count*.75){
            describeState.textContent='초록색으로 표시된 칸에서 시작해요.';return;
          }
          draft.reverse=reverse;
          gesture={id:e.pointerId};loom.setPointerCapture(e.pointerId);trace(e);
        });
        loom.addEventListener('pointermove',trace);
        loom.addEventListener('pointerup',trace);
        loom.addEventListener('lostpointercapture',e=>{
          if(gesture?.id!==e.pointerId)return;
          gesture=null;
          if(!dialog.open)return;
          if(draft.steps.length===draft.count)finish();
          else{update();save();}
        });
        loom.addEventListener('keydown',e=>{
          if(gesture||!draft||!draft.loaded)return;
          if(e.key==='ArrowUp'||e.key==='ArrowDown'){
            e.preventDefault();if(!e.repeat)add(e.key==='ArrowUp'?'1':'0');
          }else if(e.key==='Backspace'){
            e.preventDefault();if(draft.steps)undo.click();
          }
        });
        update();show('make','내 수첩 띠 짜기',frame,tools);
      }
      function kept(){
        const main=el('figure',{class:'loom-frame'},sample(item),el('figcaption',{},describe(item)));
        const done=make('띠를 수첩에 꽂고 돌아가기',()=>dialog.close(),'loom-main');
        const next=make(draft?'짜던 띠 이어 하기':'다른 실로 새로 짜기',()=>makeBand());
        const again=make('내 띠 다시 찾기',()=>remember());
        describeState.textContent=item.found?'내 띠를 찾았어요. 수첩과 구름 기록에 같은 무늬가 남아요.':
          '수첩에 남겼어요. 다음에 다른 띠들 사이에서 찾을 수 있나요?';
        show('kept',item.found?'다시 찾은 내 띠':'내가 짠 수첩 띠',main,
          el('div',{class:'loom-tools'},describeState,done,item.found?[again,next]:null));
      }
      function remember(){
        const options=el('div',{class:'loom-list',role:'group','aria-label':'내가 짠 띠 찾기'});
        const flip=i=>item.steps.slice(0,i)+(item.steps[i]==='1'?'0':'1')+item.steps.slice(i+1);
        const other={...item,steps:flip(item.count-1)};
        const first=age?{...item,steps:flip(0)}:{...item,tone:(item.tone+1)%3};
        const choices=age?[other,first]:[{...item,steps:flip(1)},first];
        const slot=(item.steps.indexOf('1')+item.tone+1)%(choices.length+1);
        choices.splice(slot,0,item);
        const compare=el('details',{class:'loom-look'},el('summary',{},'내 수첩 띠 꺼내 보기'),sample(item),el('span',{},describe(item)));
        describeState.textContent='색과 위아래로 지나간 길을 함께 살펴봐요.';
        choices.forEach((choice,i)=>{
          const b=make('',()=>{
            if(choice===item){item.found=true;toneSound('found');kept();return;}
            const at=Array.from(choice.steps).findIndex((v,n)=>v!==item.steps[n])+1;
            describeState.textContent=choice.tone!==item.tone?'실 색이 달라요. 수첩에서 색을 다시 봐요.':
              '왼쪽에서 '+at+'번째 길이 달라요. 수첩과 비교해요.';
            b.classList.add('loom-used');toneSound('tap');
          });
          b.setAttribute('aria-label',(i+1)+'번 띠 · '+describe(choice));
          b.append(sample(choice),el('span',{},(i+1)+'번 · '+colors[choice.tone][0]+'실'));
          options.append(b);
        });
        show('remember','내 수첩 띠 찾기',options,el('div',{class:'loom-tools'},describeState,compare));
      }
      parent.append(dialog);
      dialog.addEventListener('close',()=>{
        delete saved.ribbonPage;save();badge();dialog.remove();
        if(trigger.isConnected){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest',inline:'nearest'});}
      },{once:true});
      // 전에 완성한 띠와 새로 짜던 띠가 함께 있으면 선택한 쪽을 펼친다.
      if(!item||draft&&(!resume||saved.ribbonPage==='make'))makeBand();
      else if(resume?saved.ribbonPage==='remember':!item.found)remember();
      else kept();
      dialog.showModal();name.focus({preventScroll:true});
      return saved.reading==='36:11'?loop:fabric;
    }
    return ()=>['remember','make','kept'].includes(saved.ribbonPage)?open(true):null;
  }
  BO.weaveStudy={mount,markStop,record,finishedOf};
})();
