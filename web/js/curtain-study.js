/* 출 36:8–13. 아이가 옮기는 것은 탐험대 수첩의 오른쪽 확대 기록이다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses=/* 공개 영역 KorRV · BO.wildScripture.revision */ {
    "36:8": "일하는 사람 중에 마음이 지혜로운 모든 사람이 열 폭 앙장으로 성막을 지었으니 곧 가늘게 꼰 베실과 청색 자색 홍색실로 그룹들을 무늬 놓아 짜서 지은 것이라",
    "36:9": "매폭의 장은 이십팔 규빗, 광은 사 규빗으로 각 폭의 장단을 같게 하여",
    "36:10": "그 다섯 폭을 서로 연하며 또 그 다섯 폭을 서로 연하고",
    "36:11": "연락할 말폭 가에 청색 고를 만들며 다른 연락할 말폭 가에도 고를 만들되",
    "36:12": "그 연락할 한 폭에 고 오십을 달고 다른 연락할 한 폭의 가에도 고 오십을 달아 그 고들이 서로 대하게 하고",
    "36:13": "금 갈고리 오십을 만들어 그 갈고리로 두 앙장을 연하여 한 막을 이루었더라"
};
  const width=960, height=420, travel=66;
  const views={
    spread:{ref:'36:10',cue:'wild-tents',caption:'폭 수를 표시한 그림 · 다섯 폭씩 두 묶음',actor:'choeon',name:'최온 · 단서 찾기'},
    edge:{ref:'36:12',cue:'wild-manna-measure',caption:'가장자리 확대 · 마주 보는 청색 고리',actor:'hyu',name:'휴 · 관측기 정렬'},
    joined:{ref:'36:13',cue:'wild-tents',caption:'연결 자리 확대 · 청색 고리에 걸린 금 갈고리',actor:'onwoo',name:'온우 · 말씀 대조'}
  };
  function textile(g,x,y,w,h,threads) {
    const gradient=g.createLinearGradient(x,0,x+w,0);
    for(const [at,color] of [[0,'#9e7e57'],[.09,'#ead4a4'],[.27,'#d4b888'],[.5,'#f4e1af'],[.68,'#cbb085'],[.84,'#edd5a5'],[1,'#b99a70']])gradient.addColorStop(at,color);
    g.fillStyle=gradient;g.fillRect(x,y,w,h);
    for(let i=0;i<w;i+=3) {
      g.fillStyle=i%4===0?'#fff5d43e':'#68492F26';g.fillRect(x+i,y,1,h);
    }
    for(let j=0;j<h;j+=4){
      g.fillStyle=j%3===0?'#7656323d':'#fff7d145';g.fillRect(x,y+j,w,1.4);
    }
    if(!threads)return;
    // 교차하는 가는 실과 작은 보풀을 확대할 때만 보이게 한다.
    for(let j=0;j<h;j+=8){
      for(let i=(j%16===0?0:5);i<w;i+=11){
        g.fillStyle=(i+j)%3===0?'#fff4cf6b':'#77573640';g.fillRect(x+i,y+j,4,1.7);
      }
    }
  }
  function cord(g,path,colors,thickness) {
    g.lineCap='round';g.lineJoin='round';
    for(let i=0;i<colors.length;i++){
      g.lineWidth=thickness/(1+i*1.8);g.strokeStyle=colors[i];g.stroke(path);
    }
  }
  const blue=['#233e53','#367d9a','#a0d1cb'],gold=['#795121','#dda847','#fff1b1'];
  function edgeSheet(left) {
    const c=el('canvas',{width,height:height+2*travel});const g=c.getContext('2d');
    const border=402, end=471;
    if(!left){g.translate(width,0);g.scale(-1,1);}
    g.fillStyle='#152827';g.fillRect(0,0,border+6,c.height);
    textile(g,0,0,border,c.height,true);
    for(const [x,w,color] of [[border-42,6,'#40697c'],[border-30,5,'#88607d'],[border-21,5,'#ae6553'],[border-9,2,'#fff0c4']]){
      g.fillStyle=color;g.fillRect(x,0,w,c.height);
    }
    const stitch=new Path2D();
    for(let y=0;y<c.height;y+=11){stitch.moveTo(border-2,y);stitch.lineTo(border-7,y+4);}
    g.strokeStyle='#766243';g.lineWidth=2;g.stroke(stitch);
    for(const cy of [68,210,352]){
      const y=cy+travel;
      const loop=new Path2D();
      loop.moveTo(border-9,y-21);loop.bezierCurveTo(border+18,y-23,end-3,y-19,end,y-2);
      loop.bezierCurveTo(end+3,y+17,border+24,y+20,border-9,y+23);
      g.save();g.shadowColor='#1a2529b0';g.shadowBlur=5;g.shadowOffsetY=4;cord(g,loop,blue,12);g.restore();
      g.setLineDash([2,6]);g.strokeStyle='#a6d4cc';g.lineWidth=2.5;g.stroke(loop);g.setLineDash([]);
    }
    return c;
  }
  function clasp(g,y) {
    const hook=new Path2D();
    hook.moveTo(455,y-13);hook.bezierCurveTo(446,y-15,449,y+10,460,y+11);
    hook.bezierCurveTo(472,y+14,490,y-11,502,y-10);hook.bezierCurveTo(515,y-9,514,y+11,506,y+13);
    g.save();g.shadowColor='#211d16';g.shadowBlur=3;g.shadowOffsetY=3;cord(g,hook,gold,9);g.restore();
  }
  function drawSpread(g,observed) {
    const top=39, bottom=height-41, span=bottom-top;
    for(let i=0;i<10;i++){
      const x=31+i*87+(i>=5?27:0);
      g.fillStyle='#152f32';g.fillRect(x+2,top+4,86,span);
      textile(g,x,top,86,span,false);
      // 실제 치수 대신 열 폭의 솔기와 실 색을 알아볼 수 있는 수첩 그림.
      for (const y of [top+12,bottom-24]) {
        for (const [dy,ink] of [[0,'#385674'],[4,'#86566e'],[8,'#a55c4d']]) {
          g.fillStyle=ink;g.fillRect(x,y+dy,86,3);
        }
      }
      g.fillStyle='#7b654e';g.fillRect(x+83,top,2,span);
      g.fillStyle='#fff5cb';g.fillRect(x+2,top,1,span);
      g.strokeStyle='#967854';g.setLineDash([4,5]);g.beginPath();
      g.moveTo(x+79,top+1);g.lineTo(x+79,bottom);g.stroke();g.setLineDash([]);
    }
    // 다섯 폭씩 잇고 서로 맞댄 끝의 고 쉰 개, 그 자리를 이은 금 갈고리 쉰 개.
    const left=465,right=493;
    for(let k=0;k<50;k++){
      const y=top+(k+.5)*span/50;
      g.strokeStyle='#366486';g.lineWidth=1.8;
      g.beginPath();g.moveTo(left,y-1.6);g.bezierCurveTo(left+17,y-2,left+17,y+2,left,y+1.6);
      g.moveTo(right,y-1.6);g.bezierCurveTo(right-17,y-2,right-17,y+2,right,y+1.6);g.stroke();
      if(observed){g.strokeStyle='#f4c66c';g.lineWidth=2.4;g.beginPath();g.moveTo(left+10,y+1);g.lineTo(right-10,y-1);g.stroke();}
    }
  }
  function button(label,click,cls) {return el('button',{type:'button',class:cls,on:{click}},label);}
  function open(saved,leave,returnLabel) {
    const score=BO.sceneMusic.create(), sound=BO.wildFeel.audio();
    let offset=Number.isInteger(saved.offset)?Math.max(-travel,Math.min(travel,saved.offset)):-54;
    let view=Object.hasOwn(views,saved.view)?saved.view:'spread';
    if(view==='joined'&&!saved.observed)view='edge';
    let drag=null;
    const art=el('canvas',{width,height,'aria-hidden':'true'}), g=art.getContext('2d');
    const sheets=[edgeSheet(true),edgeSheet(false)];
    const frame=el('div',{class:'cs-frame',role:'group',tabindex:'0','aria-label':'확대 기록 · 오른쪽 천 그림을 위아래로 밀기'},art);
    const zoom=el('button',{type:'button',class:'cs-zoom','aria-label':'고리 있는 가장자리 확대',on:{click:()=>setView('edge',true)}});
    frame.append(zoom);
    const caption=el('figcaption',{}),status=el('p',{role:'status'}),actor=el('span',{class:'cs-actor'}),role=el('strong',{});
    const up=button('위로',()=>shift(-12),'cs-step'), down=button('아래로',()=>shift(12),'cs-step');
    const slider=el('input',{type:'range',min:-travel,max:travel,step:1,'aria-label':'오른쪽 확대 기록 높이'});
    const tool=el('div',{class:'cs-tools'},up,slider,down);
    let rig;
    const hook=button('금 갈고리',revealConnection,'cs-hook');
    const loop=el('i',{class:'cs-loop','aria-hidden':'true'});
    frame.append(hook,loop);
    // 처음에는 가운데 한 쌍을 잇는다. 원하면 나머지 두 곳도 골라 직접 걸어 볼 수 있다.
    let trying=view==='joined'&&saved.practice===true;
    let knots=[1,3,5,7].includes(saved.knots)?saved.knots:1;
    if(knots===7){trying=false;saved.allHooks=true;}
    const free=button('',()=>{
      trying=true;if(knots===7)knots=1;saved.practice=true;saved.knots=knots;
      app.save();describe();paint();ends.find(node=>!node.hidden)?.focus({preventScroll:true});
      frame.scrollIntoView({block:'nearest'});
    },'cs-primary');
    const ends=['위','아래'].map((where,i)=>{
      const target=button('＋',()=>fasten(i),'cs-fastener');
      target.setAttribute('aria-label',where+' 고리 걸기');
      target.style.top=(i?352:68)/height*100+'%';frame.append(target);return target;
    });
    function fasten(i){
      if(!trying||view!=='joined')return;
      const bit=i?4:2;
      if(knots&bit)return;
      knots|=bit;saved.knots=knots;
      if(knots===7){trying=false;saved.allHooks=true;delete saved.practice;}
      app.save();paint();describe();spark(i?352:68);
      const target=trying?ends[1-i]:whole;
      target.focus({preventScroll:true});
    }
    function spark(y,key='found'){
      if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false&&!document.hidden)sound.play(key);
      if(matchMedia('(prefers-reduced-motion: reduce)').matches||!frame.animate)return;
      const ring=el('i',{class:'cs-spark','aria-hidden':'true'});frame.append(ring);
      ring.style.top=y/height*100+'%';
      const pulse=ring.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:1},
        {transform:'translate(-50%,-50%) scale(1.7)',opacity:0}],{duration:580,easing:'ease-out'});
      pulse.onfinish=pulse.oncancel=()=>ring.remove();
    }
    hook.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      e.stopPropagation();hook.setPointerCapture(e.pointerId);
      rig={x:e.clientX,y:e.clientY,id:e.pointerId};
    });
    function hover(e){
      const r=frame.getBoundingClientRect();
      const x=e.clientX-r.left,y=e.clientY-r.top;
      hook.style.transform='translate('+(e.clientX-rig.x)+'px,'+(e.clientY-rig.y)+'px)';
      const dy=trying?(y<r.height/2?68:352)/height:.5;
      const over=Math.hypot(x-r.width*.5,y-r.height*dy)<Math.max(25,r.width*.06);
      const corner=dy<.5?0:1;
      loop.classList.toggle('cs-lit',!trying&&over);
      ends.forEach((node,i)=>node.classList.toggle('cs-lit',trying&&over&&i===corner));
      return over?(trying?corner:2):-1;
    }
    hook.addEventListener('pointermove',e=>{if(rig?.id===e.pointerId)hover(e);});
    hook.addEventListener('pointerup',e=>{
      if(rig?.id!==e.pointerId||Math.hypot(e.clientX-rig.x,e.clientY-rig.y)<7)return;
      rig.moved=true;
      const target=hover(e);
      if(target===2)revealConnection();
      else if(target>=0&&!ends[target].hidden)fasten(target);
      else status.textContent=trying?'아직 비어 있는 고리를 찾아봐요.':'두 고리가 마주 보는 가운데에 놓아 봐요.';
    });
    hook.addEventListener('lostpointercapture',()=>{hook.style.transform='';loop.classList.remove('cs-lit');ends.forEach(b=>b.classList.remove('cs-lit'));});
    hook.addEventListener('click',e=>{if(rig?.moved&&e.detail)e.stopImmediatePropagation();rig=null;},true);
    function revealConnection() {
      if(trying){status.textContent='그림에서 ＋가 보이는 고리를 짚어요.';return;}
      if(view!=='edge'||offset!==0)return;
      saved.observed=true;saved.knots=knots;

      setView('joined',true);
      spark(210,'shutter');
    }
    const flip=app.tapAfterDrag(button('연결된 자리 펼치기',revealConnection,'cs-primary'));
    const revisit=button('고리 다시 살피기',()=>setView('edge',true),'cs-step');
    const whole=button('전체 그림',()=>setView('spread',true),'cs-step');
    const seal=button('',()=>read(views[view].ref),'cs-step');
    // 고리를 끈 직후 이어지는 짧은 탭도 한 번만 받는다.
    [free,up,down,revisit,whole,seal,...ends].forEach(app.tapAfterDrag);
    // 서로 다른 높이와 세로 배율로 찍은 수첩 사진이다. 원래 천, 금 갈고리 수와 말씀 인장은 건드리지 않는다.
    const tier=app.state.tier;
    const age=['t1','t2','t3'].indexOf(tier);
    const pairs=saved.pair && typeof saved.pair==='object' && !Array.isArray(saved.pair)?saved.pair:{};
    const examples=age===1?[[0,-2],[2,0],[1,1],[-1,-1]]:[[1,1],[-2,2],[2,-1],[-1,-2]];
    const validPair=p=>p?.age===age && [p.rise,p.space].every(n=>Number.isInteger(n)&&Math.abs(n)<=2) &&
      Number.isInteger(p.round) && examples[p.round]!==undefined;
    const inPlace=p=>p.rise===0 && p.space===0;
    const align=app.tapAfterDrag(button('',openPair,'cs-align cs-step'));
    align.setAttribute('aria-haspopup','dialog');
    function labelPair(){
      align.hidden=age<1||view!=='joined'||trying;
      align.textContent=!validPair(pairs[tier])?'선택 · 두 끝까지 맞추기':
        inPlace(pairs[tier])?'두 끝 대조 ✓ · 다시 보기':
        (pairs[tier].kept?'대조 ✓ · ':'')+'두 끝 대조 계속하기';
    }
    function openPair(){
      if(align.hidden || dialog.querySelector('.cs-pair'))return;
      const fresh=round=>({age,round,rise:examples[round][0],space:examples[round][1],kept:round!==0});
      saved.pair=pairs;
      let pair=pairs[tier]=validPair(pairs[tier])?pairs[tier]:fresh(0);
      let aid=typeof pair.aid==='boolean'?pair.aid:age===1, grip=null;
      const again=app.tapAfterDrag(button('다른 기록',()=>{
        const round=(pair.round+1)%examples.length;
        pair=pairs[tier]={...fresh(round),kept:true};
        aid=age===1;update();picture.focus({preventScroll:true});
      },'cs-primary'));
      again.setAttribute('aria-label','다른 기록 대조하기');
      const help=app.tapAfterDrag(button('방향 보기',()=>{aid=!aid;pair.aid=aid;update();},'cs-step'));
      const source=app.tapAfterDrag(button('말씀 펼치기 · 출 36:12',()=>read('36:12',source),'cs-step'));
      const heading=el('h2',{id:'cs-pair-title'},'두 끝까지 맞추기');
      const close=app.tapAfterDrag(button('천 기록으로',()=>page.close(),'cs-step'));
      const picture=el('canvas',{class:'cs-pair-photo',width:820,height:464,role:'group',tabindex:0,
        'aria-label':'오른쪽 기록 조절. 위아래 방향키로 높이, 좌우 방향키로 간격을 맞춰요.'});
      const g=picture.getContext('2d');
      const how=el('figcaption',{});
      const status=el('p',{role:'status'});
      const adjust=(name,key,step)=>app.tapAfterDrag(button(name,()=>change(key,pair[key]+step),'cs-step'));
      const controls=el('div',{class:'cs-pair-pad'},
        adjust('전체 위로','rise',-1),adjust('전체 아래로','rise',1),
        adjust('간격 좁게','space',-1),adjust('간격 넓게','space',1));
      const page=el('dialog',{class:'cs-pair','aria-labelledby':'cs-pair-title'},
        el('header',{},el('div',{},el('small',{},'『탐험대 이야기』 · 두 확대 기록'),heading),score.button,close),
        el('figure',{},picture,how),
        el('section',{},status,controls),
        el('footer',{},help,again,source));
      const names=['위','가운데','아래'];
      const rows=[-1,0,1];
      const delta=i=>pair.rise+i*pair.space;
      const level=i=>232+i*142;
      const right=i=>level(i)+delta(i)*14;
      function paintPair(){
        g.fillStyle='#233e41';g.fillRect(0,0,820,464);
        g.drawImage(sheets[0],-70,232-210-travel);
        g.save();
        g.translate(-70,232+pair.rise*14);
        g.scale(1,1+pair.space*14/142);
        const top=-210-travel, sheet=sheets[1];
        // 줄여 본 사진의 위아래 여백에는 고리가 없는 직물 가장자리만 연장한다.
        g.drawImage(sheet,0,0,width,24,0,top-54,width,54);
        g.drawImage(sheet,0,sheet.height-24,width,24,0,top+sheet.height,width,54);
        g.drawImage(sheet,0,top);
        g.restore();
        for(const i of rows){
          const y=level(i),other=right(i),matched=!delta(i);
          const accent=matched?'#90ffcb':'#ffd783';
          g.lineWidth=4;g.strokeStyle=accent;
          g.beginPath();g.moveTo(396,y);g.lineTo(424,other);g.stroke();
          // 고리 끝과 나란한 수평 눈금은 색을 구별하지 않아도 읽을 수 있다.
          g.setLineDash([8,7]);g.strokeStyle='#493524a8';g.lineWidth=3;
          g.beginPath();g.moveTo(111,y);g.lineTo(319,y);g.moveTo(501,other);g.lineTo(652,other);g.stroke();
          g.setLineDash([]);
          function tag(x,v,w,label,lit){
            g.fillStyle=lit?'#26534f':'#493528';
            // 고침 102 (12-19): iOS·iPadOS 16 전 사파리에는 canvas roundRect가 없다. 없으면 네모로 그린다 (river-map.js와 같은 방식).
            g.beginPath();if(g.roundRect)g.roundRect(x,v-29,w,58,14);else g.rect(x,v-29,w,58);g.fill();
            g.textAlign='center';g.textBaseline='middle';g.fillStyle=lit?'#cdffdf':'#fff0cb';
            g.font='700 27px sans-serif';g.fillText(label,x+w/2,v+1);
          }
          tag(8,y,118,names[i+1]+(matched?' ✓':''),matched);
          tag(645,other,160,inPlace(pair)?'맞음':i===0?'↕ 높이':'↕ 간격',matched);
        }
      }
      function update(){
        const done=inPlace(pair);
        const count=rows.filter(i=>!delta(i)).length;
        const lines=rows.map((i,j)=>names[j]+(delta(i)<0?' 높음':delta(i)>0?' 낮음':' ✓')).join(' · ');
        const action=pair.rise?'전체를 '+(pair.rise>0?'위로':'아래로')+' '+Math.abs(pair.rise)+'칸 옮겨요.':
          '간격을 '+Math.abs(pair.space)+'칸 '+(pair.space>0?'좁혀요.':'넓혀요.');
        how.textContent=done&&!grip?'두 줄의 세 곳 모두 마주 보게 됐어요. 12절도 살펴봐요.':
          '오른쪽 사진에서 가운데를 밀면 높이, 양끝을 밀면 간격이 바뀌어요.';
        status.textContent=done?(grip?'지금 손을 떼어 확인해요.':'두 끝 대조 완료 · 3/3'):
          aid?count+'/3 · '+action:'오른쪽 사진 · '+count+'/3\n'+lines;
        picture.setAttribute('aria-description',done?'세 고리 대조 완료':rows.map((i,j)=>
          names[j]+(delta(i)===0?' 맞음':delta(i)<0?' 고리가 더 높음':' 고리가 더 낮음')).join('. '));
        for(const control of controls.children)control.disabled=done&&!grip;
        help.hidden=done&&!grip;
        again.hidden=!help.hidden;
        help.textContent=aid?'방향 숨기기':'방향 보기';
        help.setAttribute('aria-pressed',String(aid));
        if(done&&!grip)pair.kept=true;
        paintPair();labelPair();
        if(!grip)app.save();
      }
      function finishPair(){
        if(!inPlace(pair))return;
        if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false&&!document.hidden)sound.play('found');
        again.focus({preventScroll:true});
      }
      function change(key,n){
        if(inPlace(pair)||grip)return;
        if(Math.abs(n)>2){status.textContent='끝에 닿았어요. 반대쪽으로 바꿔 봐요.';return;}
        pair[key]=n;update();finishPair();
      }
      picture.addEventListener('keydown',e=>{
        const keys={ArrowUp:['rise',-1],ArrowDown:['rise',1],ArrowLeft:['space',-1],ArrowRight:['space',1]};
        const input=keys[e.key];
        if(!input || e.altKey || e.metaKey || e.ctrlKey)return;
        e.preventDefault();change(input[0],pair[input[0]]+input[1]);
      });
      picture.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||inPlace(pair))return;
        const rect=picture.getBoundingClientRect();
        if(e.clientX<rect.left+rect.width*.47){status.textContent='오른쪽 사진을 잡아 위아래로 밀어요.';return;}
        const y=(e.clientY-rect.top)*464/rect.height;
        const i=rows.reduce((best,next)=>Math.abs(right(next)-y)<Math.abs(right(best)-y)?next:best);
        const key=i===0?'rise':'space';
        grip={id:e.pointerId,key,start:pair[key],y:e.clientY,direction:i||1};
        picture.setPointerCapture(e.pointerId);
      });
      picture.addEventListener('pointermove',e=>{
        if(e.pointerId!==grip?.id)return;
        const step=Math.max(9,picture.getBoundingClientRect().height*14/464);
        const value=grip.start+Math.round((e.clientY-grip.y)*grip.direction/step);
        // 한 번에 멀리 밀어도 처음 맞닿은 눈금에 걸린다.
        pair[grip.key]=grip.start*value<0?0:Math.max(-2,Math.min(2,value));
        update();
      });
      function release(e){
        if(e.pointerId!==grip?.id)return;
        if(e.type!=='pointerup')pair[grip.key]=grip.start;
        grip=null;update();finishPair();
      }
      for(const type of ['pointerup','pointercancel','lostpointercapture'])picture.addEventListener(type,release);
      // 이어서 연 두 대화상자가 같은 Escape에 한꺼번에 닫히지 않게 한다.
      page.addEventListener('keydown',e=>{
        if(e.key!=='Escape')return;
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)page.close();
      });
      page.addEventListener('cancel',e=>{if(saved.reading)e.preventDefault();});
      page.addEventListener('close',()=>{
        if(grip)pair[grip.key]=grip.start;
        delete saved.pairOpen;
        dialog.querySelector('.ts-nav').append(score.button);page.remove();labelPair();
        app.save();align.focus({preventScroll:true});
      },{once:true});
      saved.pairOpen=tier;
      dialog.append(page);page.showModal();update();
      (inPlace(pair)?again:picture).focus({preventScroll:true});
      return source;
    }
    const dialog=el('dialog',{class:'ts-dialog cs-dialog','aria-labelledby':'cs-title'},
      el('article',{class:'ts-page'},
        el('nav',{class:'ts-nav'},button(returnLabel,()=>dialog.close(),'ts-back'),score.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 36:8–13'),el('h1',{id:'cs-title'},'성막을 짓는 손길')),
        el('div',{class:'ts-help cs-help'},actor,el('div',{},role,status)),
        el('figure',{class:'cs-card'},frame,caption),tool,align,
        el('div',{class:'cs-actions'},flip,free,revisit,whole,seal)));
    function paint() {
      const shade=g.createLinearGradient(0,0,width,height);
      shade.addColorStop(0,'#4c6364');shade.addColorStop(.55,'#213c3e');shade.addColorStop(1,'#607173');
      g.fillStyle=shade;g.fillRect(0,0,width,height);
      if(view==='spread'){drawSpread(g,saved.observed===true);return;}
      // 높이가 다르면 솔기가 바깥쪽으로 팽팽해지고 맞물리면 가운데로 돌아온다.
      if(view==='edge'&&offset&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const tension=Math.abs(offset)/travel*22;
        for(let y=0;y<height;y+=6){
          const lift=tension*Math.sin(Math.PI*y/height);
          g.drawImage(sheets[0],0,y+travel,width,6,-lift,y,width,6);
          g.drawImage(sheets[1],0,y+travel-offset,width,6,lift,y,width,6);
        }
      }else{
        g.drawImage(sheets[0],0,-travel);g.drawImage(sheets[1],0,-travel+(view==='joined'?0:offset));
      }
      if(view==='joined')for(const [i,y] of [210,68,352].entries()){
        if(knots&(1<<i))clasp(g,y);
      }
    }
    function describe(){
      slider.value=offset;
      const aligned=offset===0;
      slider.setAttribute('aria-valuetext',aligned?'두 줄의 높이가 맞음':(offset<0?'왼쪽보다 위':'왼쪽보다 아래'));
      const prompt=view==='spread'?'두 묶음이 만나는 가운데를 짚거나 천을 밀어 봐요.':view==='joined'?(knots===1?'가운데 한 곳을 이었어요. 고리 세 곳 중 1/3.':
          '두 곳을 이었어요. 남은 고리도 걸어 볼까요?'):
        aligned?'두 줄이 맞았어요. 금 갈고리를 가운데 고리로 끌거나 눌러 보세요.':offset<0?'오른쪽 기록을 아래로 밀어 파란 고리를 맞춰요.':'오른쪽 기록을 위로 밀어 파란 고리를 맞춰요.';
      status.textContent=trying?'금 갈고리를 남은 ＋로 끌거나 ＋를 짚어요. '+(knots===1?'1':'2')+' / 3':
        view==='joined'&&knots===7?'세 곳을 이었어요. 전체 그림에서 50개를 확인해요.':prompt;
      if(view==='spread'&&saved.observed)caption.textContent='전체 그림 · 다섯 폭씩 두 묶음과 금 갈고리 50개';
      labelPair();
      free.hidden=view!=='joined'||trying;
      free.textContent=knots===7?'세 곳 다시 잇기':knots===1?'위아래 고리도 걸어 보기':'남은 고리 이어 걸기';
      ends.forEach((node,i)=>{node.hidden=!trying||!!(knots&(i?4:2));});
      loop.hidden=view!=='edge'||!aligned;hook.hidden=loop.hidden&&!trying;
      flip.disabled=!aligned;frame.dataset.aligned=String(aligned);
    }
    function shift(delta) {
      setOffset(offset+delta);app.save();
    }
    function setOffset(value) {
      const before=offset;
      offset=Math.max(-travel,Math.min(travel,Math.round(value)));
      if(Math.abs(offset)<=6)offset=0;
      saved.offset=offset;describe();paint();
      if(before!==0&&offset===0)spark(210);
    }
    function setView(next,focus) {
      view=next;saved.view=view;
      if(view!=='joined'){trying=false;delete saved.practice;}
      app.save();
      const spec=views[view];
      actor.replaceChildren(BO.wildFeel.portrait(spec.actor,view==='joined'?'smile':'neutral'));role.textContent=spec.name;
      caption.textContent=spec.caption;frame.dataset.view=view;frame.setAttribute('aria-label',view==='edge'?'오른쪽 확대 기록을 위아래로 밀기':spec.caption);frame.tabIndex=view==='edge'?0:-1;
      zoom.hidden=view!=='spread';tool.hidden=view!=='edge';flip.hidden=view!=='edge';
      revisit.hidden=view!=='joined';whole.hidden=view==='spread';
      seal.textContent='말씀 펼치기 · 출 '+spec.ref;
      score.setCue(spec.cue,.16);describe();paint();
      if(focus){
        const nextFocus=view==='spread'?zoom:view==='edge'?frame:seal;
        nextFocus.focus({preventScroll:true});
        if(nextFocus.matches(':focus-visible'))nextFocus.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    }
    function read(ref,opener=seal) {
      saved.reading=ref;app.save();sound.stop();score.setPaused(true);opener.focus({preventScroll:true});
      app.openFieldScroll('36:8–13',verses,ref,()=>{delete saved.reading;app.save();score.setPaused(false);});
    }
    slider.addEventListener('input',()=>setOffset(Number(slider.value)));
    slider.addEventListener('change',()=>app.save());
    // 방향키 한 번으로 맞춘 자리에서 다시 벗어날 수 있게 한다.
    function key(e) {
      if(view!=='edge'||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();shift(e.key==='ArrowUp'||e.key==='ArrowLeft'?-12:12);
    }
    frame.addEventListener('keydown',key);slider.addEventListener('keydown',key);
    frame.addEventListener('pointerdown',e=>{
      if(view==='joined'||!e.isPrimary||e.button!==0||e.target.closest('button'))return;
      drag={id:e.pointerId,y:e.clientY,x:e.clientX,offset};frame.setPointerCapture(e.pointerId);
      frame.classList.toggle('cs-lift',view==='spread');
    });
    frame.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      if(view==='spread'){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
        frame.classList.remove('cs-lift');setView('edge',false);
      }
      setOffset(drag.offset+(e.clientY-drag.y)*height/frame.getBoundingClientRect().height);
    });
    frame.addEventListener('pointerup',e=>{
      if(drag?.id===e.pointerId&&view==='spread')setView('edge',true);
    });
    frame.addEventListener('lostpointercapture',()=>{drag=null;frame.classList.remove('cs-lift');app.save();});
    dialog.addEventListener('cancel',e=>{if(dialog.querySelector('.cs-pair'))e.preventDefault();});
    dialog.addEventListener('close',()=>{score.close();sound.stop();delete saved.reading;dialog.remove();leave();},{once:true});
    for(const type of ['pointerdown','keydown','click'])dialog.addEventListener(type,score.gesture,true);
    const resumeBand=BO.weaveStudy.mount({parent:dialog,saved,read,toneSound:key=>{
      if(score.button.dataset.muted!=='true'&&app.state.wilderness?.sound!==false&&!document.hidden)sound.play(key);
    }});
    document.body.append(dialog);dialog.showModal();setView(view,false);
    const bandSource=saved.pairOpen===tier&&!align.hidden?openPair():resumeBand();
    if(Object.hasOwn(verses,saved.reading))read(saved.reading,bandSource||seal);
  }
  // 성막 구름 기록으로 돌아오면 이 연령에서 대조한 기록도 같은 수첩에 남긴다.
  function markStop(node,saved){
    BO.weaveStudy.markStop(node,saved);
    const pair=saved?.pair?.[app.state.tier];
    const badge=node.querySelector('.loom-progress');
    if(!pair || !badge)return;
    const text=pair.kept?'두 끝 대조 ✓':'두 끝 대조 중';
    badge.append(' · '+text);
    node.setAttribute('aria-description',badge.textContent);
  }
  BO.curtainStudy={open,markStop};
})();
