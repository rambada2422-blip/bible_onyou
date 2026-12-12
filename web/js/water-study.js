// 마라·엘림에서 실제 그림을 다시 관찰하는 선택 활동. 답사 통과나 수집 보상과 별도로 저장한다.
(function(){
  'use strict';
  const {el,pic,save,tapAfterDrag}=BO.app2d;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const valid=(n,a,b,fallback)=>Number.isInteger(n)&&n>=a&&n<=b?n:fallback;
  const choice=(label,run)=>el('button',{type:'button',on:{click:run}},label);
  const titles={marah:'파문 따라 그리기',elim:'그늘막 줄 맞추기'};

  function linkPhotos(row,slider){
    // 그림을 직접 고르면 키보드로 조정하는 확대 눈금도 같이 움직인다.
    row.addEventListener('click',e=>{
      const photo=e.target.closest('figure');
      if(!photo)return;
      slider.value=photo===row.firstElementChild?'0':'100';
      slider.dispatchEvent(new Event('input'));
      slider.dispatchEvent(new Event('change'));
    });
    row.classList.add('water-photos');
  }

  function page(s,id){
    const key=id+s.mode;
    const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
    if(!object(s.waterStudies))s.waterStudies={};
    if(!object(s.waterStudies[key]))s.waterStudies[key]={};
    return s.waterStudies[key];
  }

  function label(s,id){
    const book=page(s,id),total=id==='marah'?(s.mode===0?3:5):3;
    const n=valid(book.progress,0,total,0);
    return titles[id]+(book.done===true?' ✓':n?' '+n+'/'+total:'');
  }

  // 실제 사진의 나무를 감싼 맨 바깥 물결을 확대해서 그 선만 수첩에 덧그린다.
  function waves({board,guide,note,level,book,source,play,update,stamp}){
    const canvas=el('canvas',{width:776,height:488,role:'img','aria-label':'마라의 나중 사진 · 물결 속 나무'});
    board.append(canvas);
    const g=canvas.getContext('2d');
    // 새로 그릴 때 작은 물결을 확대한다. 옛 저장에는 큰 물결의 좌표를 유지한다.
    const inner=level>0&&book.inner===true;
    const turns=level===0?[.82,.5,.18]:inner?[.82,1.37,1.63,2.18,2.5]:[.82,.5,.18,-.37,-.63];
    const zoom=inner?84/48:1,ry=inner?10.5*zoom:18;
    const total=turns.length;
    const mirror=book.reverse===true;
    const angle=a=>Math.PI*(mirror?1-a:a);
    // wilderness-landscape.js의 그림 (800×396) 안에서 관찰한 중심과 반지름.
    function at(a){
      const x=84*Math.cos(a),y=ry*Math.sin(a),r=-.055;
      return [(97+x*Math.cos(r)-y*Math.sin(r))/194,(61+x*Math.sin(r)+y*Math.cos(r))/122];
    }
    const marks=turns.map(v=>at(angle(v)));
    if(level===2)marks.push([.29,.15],[.59,.86]);
    const progress=()=>valid(book.progress,0,total,0);
    const goal=()=>progress()===total;
    let hint=false;
    const dots=stamp?[]:marks.map(([x,y],i)=>{
      const real=i<total;
      const dot=choice('',e=>{if(!e.detail)check(i);});
      dot.className='water-dot';dot.style.left=x*100+'%';dot.style.top=y*100+'%';
      const name=real?(y>.5?'아래':'위')+' 물결':'사진 '+(y<.5?'위':'아래')+' 가장자리';
      dot.setAttribute('aria-label',name+' · '+(x<.4?'왼쪽':x>.6?'오른쪽':'가운데'));
      board.append(dot);return dot;
    });
    if(!stamp&&level){
      // 사물의 위치 순서로 움직인다. Tab 순서가 답안이 되지 않게 묶어 둔다.
      const order=dots.map((_,i)=>i).sort((a,b)=>marks[a][0]-marks[b][0]);
      board.setAttribute('role','group');
      board.setAttribute('aria-label','물결의 점 · 좌우 방향키로 이동하고 Enter로 이어요.');
      function select(i){dots.forEach((dot,j)=>dot.tabIndex=i===j?0:-1);}
      select(0);
      board.addEventListener('focusin',e=>{if(dots.includes(e.target))select(dots.indexOf(e.target));});
      board.addEventListener('keydown',e=>{
        const i=order.indexOf(dots.indexOf(e.target));
        if(i<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        const j=e.key==='Home'?0:e.key==='End'?order.length-1:(i+(e.key==='ArrowLeft'?-1:1)+order.length)%order.length;
        dots[order[j]].focus();
      });
    }
    function paint(){
      const n=progress();
      g.drawImage(source,322-97/zoom,262-61/zoom,194/zoom,122/zoom,0,0,776,488);
      if(n>=2){
        g.lineCap='round';
        for(const [width,color] of [[14,'#182f368c'],[7,'#fff3ab']]){
          g.beginPath();g.lineWidth=width;g.strokeStyle=color;
          g.ellipse(388,244,336,4*ry,-.055,angle(turns[0]),angle(turns[n-1]),mirror===inner);g.stroke();
        }
      }
      if(stamp)return;
      dots.forEach((b,i)=>{
        b.classList.toggle('marked',i<n);
        b.classList.toggle('target',i===n&&(hint||level===0||n<2));
        b.setAttribute('aria-pressed',String(i<n));
        b.textContent=i<n?'✓':level===0?String(i+1):i===n&&(hint||n<2)?'◎':'·';
        b.hidden=goal();
      });
      const side=mirror?'오른쪽':'왼쪽';
      guide.textContent=goal()?(inner?'내 그림 · 나무에 가까운 물결':'내 그림 · 나무를 감싼 물결'):level===0?
        '1부터 차례로 잇거나 점을 하나씩 눌러요.':
        (inner?'안쪽 물결을 키웠어요. ':'큰 물결을 따라가요. ')+side+' 아래부터 이어요. 짚거나 ← → 와 Enter로 골라요.';
      note.textContent=goal()?'나무 곁에 번진 파문을 수첩에 그렸어요.':n+' / '+total+' · '+
        (inner?(n<2?'위쪽으로 돌아가요.':n===2?'나무 위를 지나가요.':'아래쪽 물결로 돌아와요.'):
          !n?'손으로 그리거나 점을 눌러요.':n<3?'아래쪽 곡선을 따라가요.':'위쪽으로 돌아가요.');
    }
    if(stamp){paint();return canvas;}
    function check(i){
      const n=progress();
      if(goal()||i<n&&i>=0)return;
      if(i!==n){
        hint=true;paint();
        note.textContent=i===total?'물결은 나무를 감싸고 있어요. 더 가까운 점을 찾아요.':
          i===total+1?(inner?'나무에서 멀어졌어요. 안쪽 물결을 찾아요.':'여긴 모래톱이에요. 물 안쪽으로 돌아가요.'):'선이 끊겼어요. 금빛 점부터 이어 봐요.';
        play('tap');return;
      }
      hint=false;book.progress=n+1;paint();update(goal());
      play(goal()?'clear':'ripple');
    }
    function hit(e){
      const rect=board.getBoundingClientRect();
      let best=-1,d=24;
      marks.forEach(([x,y],i)=>{
        const dist=Math.hypot(e.clientX-rect.left-x*rect.width,e.clientY-rect.top-y*rect.height);
        if(dist<d){best=i;d=dist;}
      });
      return best;
    }
    let drag;
    board.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||goal())return;
      board.setPointerCapture(e.pointerId);drag={id:e.pointerId,last:hit(e)};
      if(drag.last>=0)check(drag.last);
    });
    board.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const i=hit(e);
      if(i>=0&&i!==drag.last){drag.last=i;check(i);}
    });
    board.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      const i=hit(e);
      if((i!==drag.last&&i>=0)||drag.last<0)check(i);
      drag=null;
    });
    board.addEventListener('lostpointercapture',()=>{drag=null;});
    paint();
  }

  // 엘림은 나무가 있는 원래 풍경 위에 탐험대의 천막과 그림자를 투영한다.
  function shade({board,guide,note,level,book,source,play,update,controls,crew,stamp}){
    const canvas=el('canvas',{width:800,height:500,role:'img','aria-label':'엘림의 샘 곁 · 세 친구의 그늘막'});
    const g=canvas.getContext('2d');
    board.append(canvas);
    const sunRight=book.reverse===true;
    const offset=(sunRight?-1:1)*[5,7,12][level];
    const xs=[30,50,70];
    // 14~19세가 방향을 바꾸어 다시 놀 때만 짧은 천을 쓴다. 예전 저장과 첫 답사는 원래 길이다.
    const short=level===2&&book.short===true;
    function cover(left,right){
      const rope=short?Math.max(0,(right-left-54)/2):0;
      return [left+rope,right-rope];
    }
    // 원래 풍경 중앙의 햇빛을 가리고, 그늘막 놀이에서 선택한 방향에 한 번만 그린다.
    const sky=source.getContext('2d');
    const veil=sky.createRadialGradient(465,97,17,465,97,72);
    veil.addColorStop(0,'#d2d9bb');veil.addColorStop(1,'#c9d5be00');
    sky.fillStyle=veil;sky.fillRect(392,24,146,146);
    const party=stamp?[]:crew.map(({id,name},i)=>{
      const friend=el('div',{class:'water-friend'},pic(id+'-full','',name),el('b',{}));
      friend.style.left=xs[i]+'%';board.append(friend);return friend;
    });
    const sides=level?[['왼쪽 줄',10,40,40],['오른쪽 줄',60,90,60]]:
      [['그늘막',30,70,sunRight?30:70]];
    const knobs=sides.map(([name,min,max,initial],i)=>{
      const value=valid(book['line'+i],min,max,initial);
      const knob=el('input',{type:'range',min,max,value,'aria-label':name+' 위치'});
      if(stamp)return knob;
      knob.addEventListener('input',()=>adjust(i,+knob.value));
      knob.addEventListener('change',settle);
      controls.append(el('label',{},name,knob));return knob;
    });
    function bounds(){
      const first=+knobs[0].value;
      return level?[first,+knobs[1].value]:[first-27,first+27];
    }
    function polygon(color,...points){
      g.fillStyle=color;g.beginPath();
      points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
      g.closePath();g.fill();
    }
    function line(x,y,u,v,color,width){
      g.strokeStyle=color;g.lineWidth=width;
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    function cloth(left,right){
      const [start,end]=cover(left,right);
      const x=start*8,y=end*8,shadow=offset*8;
      const posts=[left*8,right*8];
      const sun=sunRight?725:75;
      g.drawImage(source,0,0);
      const glow=g.createRadialGradient(sun,61,17,sun,61,120);
      glow.addColorStop(0,'#fff0c2d9');glow.addColorStop(1,'#ffe6ab00');
      g.fillStyle=glow;g.fillRect(sun-120,0,240,181);
      const soil=g.createLinearGradient(0,310,0,500);
      soil.addColorStop(0,'#e8c78900');soil.addColorStop(.38,'#e7c07c');soil.addColorStop(1,'#c79155');
      g.fillStyle=soil;g.fillRect(0,310,800,190);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        line(sun+Math.cos(a)*35,61+Math.sin(a)*35,sun+Math.cos(a)*47,61+Math.sin(a)*47,'#ad5818',4);
      }
      g.fillStyle='#ffcd55';g.beginPath();g.arc(sun,61,28,0,2*Math.PI);g.fill();
      polygon('#44365080',[x+shadow,383],[y+shadow,383],[y+shadow+8,466],[x+shadow-8,466]);
      for(const [i,a] of posts.entries()){
        const edge=i?y:x;
        line(a,159,a,432,'#804c28',9);line(a-2,159,a-2,432,'#d79a61',2);
        line(edge,186,edge+shadow,429,'#ffe3a0',3);
        const rope=i?a+22:a-22;
        line(a,153,rope,442,'#633a25',5);
        if(edge!==a){
          line(a,162,edge,162,'#623625',9);line(a,161,edge,161,'#ffe0a0',4);
        }
      }
      polygon('#603c20',[x-14,187],[x+30,115],[y-30,115],[y+14,187]);
      for(let i=0;i<13;i++){
        const edge=u=>x-14+(y-x+28)*u,top=u=>x+30+(y-x-60)*u;
        const a=i/13,b=(i+1)/13;
        const color=['#943e25','#f0ba74','#255a52','#f0ba74'][i%4];
        polygon(color,[edge(a),184],[top(a),116],[top(b)+1,116],[edge(b)+1,184]);
        polygon(color,[edge(a),183],[edge(b)+1,183],[edge(b),206],[edge((a+b)/2),214],[edge(a),206]);
      }
      for(const a of level?posts:[(x+y)/2]){
        g.beginPath();g.arc(a,168,24,0,2*Math.PI);g.fillStyle='#fff4ca';g.fill();
        g.strokeStyle='#563611';g.lineWidth=4;g.stroke();
        g.fillStyle='#663918';g.font='bold 32px sans-serif';g.textAlign='center';g.fillText('↔',a,178);
      }
    }
    if(stamp){cloth(...bounds());return canvas;}
    let previous=-1;
    function draw(){
      const [left,right]=bounds();cloth(left,right);
      const [start,end]=cover(left,right);
      const low=start+offset,high=end+offset;
      let count=0;
      party.forEach((friend,i)=>{
        const cool=low<=xs[i]-3&&high>=xs[i]+3;
        if(cool)count++;
        friend.classList.toggle('cool',cool);
        friend.lastElementChild.textContent=cool?'✓ 그늘':'볕';
      });
      guide.textContent=level===0?'그늘막을 짚거나 끌어 세 친구를 그늘에 들여요.':
        short?'짧은 천이에요. 두 줄을 짚거나 당겨 세 친구를 가려요.':
        '양쪽 줄을 짚거나 당겨 세 친구에게 그늘을 드리워요.';
      const direction=low>27?'왼쪽':'오른쪽';
      const free=short&&right-left>54;
      const help=free?'천은 다 폈어요. '+direction+'으로 그늘을 옮겨요.':
        level===0?'그늘막을 '+direction+'으로 밀어요.':level===1?
        direction+' 줄을 더 바깥으로 당겨요.':'해는 '+(sunRight?'오른쪽':'왼쪽')+'에 있어요. 발밑 그림자의 끝을 살펴봐요.';
      note.textContent='그늘 '+count+'/3 · '+(count===3?'세 친구가 함께 쉬어요.':help);
      if(count!==previous&&previous!==-1&&count!==3)play('leaves');
      previous=count;
      return count;
    }
    function adjust(i,value){
      const control=knobs[i];
      const n=clamp(Math.round(value),+control.min,+control.max);
      if(n===book['line'+i])return;
      control.value=String(n);book['line'+i]=n;
      book.progress=draw();
    }
    // 손이 가운데를 지나는 동안에는 그늘을 보여 주고, 줄을 놓은 자리에서만 기록한다.
    function settle(){
      const done=book.progress===3;
      if(done)play('clear');
      update(done);
    }
    let moving;
    function pointer(e){
      if(moving?.id!==e.pointerId)return;
      const rect=board.getBoundingClientRect();
      const dx=e.clientX-moving.x;
      if(Math.abs(dx)>4)moving.drag=true;
      if(moving.drag)adjust(moving.i,moving.value+dx*100/rect.width);
      else if(e.type==='pointerup')adjust(moving.i,(e.clientX-rect.left)*100/rect.width);
    }
    board.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      const r=board.getBoundingClientRect(),i=level&&e.clientX>r.left+r.width*.5?1:0;
      board.setPointerCapture(e.pointerId);
      moving={id:e.pointerId,i,x:e.clientX,value:+knobs[i].value};
    });
    board.addEventListener('pointermove',pointer);
    board.addEventListener('pointerup',pointer);
    board.addEventListener('lostpointercapture',e=>{
      if(moving?.id===e.pointerId){moving=null;settle();}
    });
    draw();
  }

  // 다시 그리는 중에도 완성했던 마지막 한 장은 다른 현장에서 꺼내 볼 수 있다.
  // 이미지 파일 대신 완성한 방향과 줄 위치만 저장해 원래 사진 위에 다시 그린다.
  function lastPicture(box,s,id){
    const previous=page(s,id);
    if(previous.done!==true||!previous.last)return;
    const source=el('canvas',{}),marah=id==='marah';
    BO.drawWilderness(source,id,true);
    const picture=(marah?waves:shade)({board:box,source,book:previous.last,level:s.mode,stamp:true});
    picture.setAttribute('aria-label',marah?'마라에 그린 파문':'엘림에서 맞춘 그늘막');
    box.append(marah?'수첩 · 내가 그린 마라의 물결':'수첩 · 내가 펼친 엘림의 그늘막');
  }

  function mount({box,s,id,crew,play,refresh,other}){
    const level=s.mode,book=page(s,id),marah=id==='marah';
    const credit=el('small',{class:'water-credit'},'『탐험대 이야기』 · '+(marah?'마라의 사진':'엘림의 물가'));
    const guide=el('p',{class:'water-guide'}),note=el('p',{class:'water-note',role:'status'});
    let board;
    const controls=el('div',{class:'water-lines'});
    const restart=choice(marah?'반대쪽부터 그리기':'햇빛 방향 바꾸기',()=>{
      book.reverse=!book.reverse;book.progress=0;delete book.line0;delete book.line1;
      if(marah&&level)book.inner=!book.inner;
      if(!marah&&level===2)book.short=true;
      save();refresh();render();
      (board.querySelector('button:not([hidden])')||controls.querySelector('input')).focus();
    });
    tapAfterDrag(restart);
    if(!box.classList.contains("water-study"))tapAfterDrag(box.previousElementSibling.querySelector("button"));
    const memory=el('small',{class:'water-memory'});
    const next=other&&choice(other.title,other.run);
    if(next)tapAfterDrag(next);
    const lens=!marah?tapAfterDrag(choice('셈그림 보기',()=>{
      BO.elimLens.open({box,book,level,play,leave(){
        mount({box,s,id,crew,play,refresh,other});
        box.querySelector('.el-open')?.focus({preventScroll:true});
      }});
    })):null;
    if(lens)lens.className='el-open';
    const footer=el('div',{class:'water-end'},restart,lens,next);
    function buttons(){
      restart.hidden=book.done!==true||marah&&book.progress!==(level===0?3:5);
      if(next)next.hidden=book.done!==true;
      if(lens){
        lens.hidden=book.done!==true;
        lens.textContent=book.reviewed?'셈그림 ✓':book.found?'셈그림 계속':'셈그림 보기';
      }
    }
    function update(done){
      if(done){
        book.done=true;
        book.last={reverse:book.reverse===true,inner:book.inner===true,short:book.short===true,progress:book.progress,line0:book.line0,line1:book.line1};
      }
      save();
      buttons();
      if(done&&marah)restart.focus({preventScroll:true});
      refresh();
    }
    function render(){
      // 뒤집기 전의 포인터 처리기가 새 그림의 줄이나 점을 건드리지 않도록 함께 교체한다.
      const scene=el('div',{class:'water-board '+(marah?'water-waves':'water-shade')});
      if(board)board.replaceWith(scene);else box.insertBefore(scene,controls);
      board=scene;controls.replaceChildren();
      const source=el('canvas',{});BO.drawWilderness(source,id,true);
      const context={board,guide,note,level,book,source,play,update,controls,crew};
      if(marah)waves(context);else shade(context);
      buttons();
    }
    lastPicture(memory,s,marah?'elim':'marah');
    box.classList.add('water-study');
    box.append(credit,guide,controls,note,memory,footer);
    render();
  }
  BO.waterStudy={linkPhotos,label,mount};
})();
