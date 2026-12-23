/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "11:1": "여호와께서 모세에게 이르시기를 내가 이제 한가지 재앙을 바로와 애굽에 내린 후에야 그가 너희를 여기서 보낼찌라 그가 너희를 보낼 때에는 여기서 정녕 다 쫓아 내리니",
    "12:7": "그 피로 양을 먹을 집 문 좌우 설주와 인방에 바르고",
    "12:21": "모세가 이스라엘 모든 장로를 불러서 그들에게 이르되 너희는 나가서 너희 가족대로 어린 양을 택하여 유월절 양으로 잡고",
    "12:22": "너희는 우슬초 묶음을 취하여 그릇에 담은 피에 적시어서 그 피를 문 인방과 좌우 설주에 뿌리고 아침까지 한 사람도 자기 집 문밖에 나가지 말라",
    "12:23": "여호와께서 애굽 사람을 치러 두루 다니실 때에 문 인방과 좌우 설주의 피를 보시면 그 문을 넘으시고 멸하는 자로 너희 집에 들어가서 너희를 치지 못하게 하실 것임이니라",
    "12:24": "너희는 이 일을 규례로 삼아 너희와 너희 자손이 영원히 지킬 것이니",
    "12:25": "너희는 여호와께서 허락하신대로 너희에게 주시는 땅에 이를 때에 이 예식을 지킬 것이라",
    "12:26": "이 후에 너희 자녀가 묻기를 이 예식이 무슨 뜻이냐 하거든",
    "12:27": "너희는 이르기를 이는 여호와의 유월절 제사라 여호와께서 애굽 사람을 치실 때에 애굽에 있는 이스라엘 자손의 집을 넘으사 우리의 집을 구원하셨느니라 하라 하매 백성이 머리 숙여 경배하니라",
    "12:28": "이스라엘 자손이 물러가서 그대로 행하되 여호와께서 모세와 아론에게 명하신대로 행하니라",
    "12:29": "밤중에 여호와께서 애굽 땅에서 모든 처음 난것 곧 위에 앉은 바로의 장자로부터 옥에 갇힌 사람의 장자까지와 생축의 처음 난 것을 다 치시매",
    "12:30": "그 밤에 바로와 그 모든 신하와 모든 애굽 사람이 일어나고 애굽에 큰 호곡이 있었으니 이는 그 나라에 사망치 아니한 집이 하나도 없었음이었더라",
    "12:31": "밤에 바로가 모세와 아론을 불러서 이르되 너희와 이스라엘 자손은 일어나 내 백성 가운데서 떠나서 너희의 말대로 가서 여호와를 섬기며",
    "12:32": "너희의 말대로 너희의 양도 소도 몰아가고 나를 위하여 축복하라 하며",
    "12:33": "애굽 사람들은 말하기를 우리가 다 죽은 자가 되도다 하고 백성을 재촉하여 그 지경에서 속히 보내려 하므로",
    "12:34": "백성이 발교되지 못한 반죽 담은 그릇을 옷에 싸서 어깨에 메니라",
    "12:35": "이스라엘 자손이 모세의 말대로 하여 애굽 사람에게 은금 패물과 의복을 구하매",
    "12:36": "여호와께서 애굽 사람으로 백성에게 은혜를 입히게 하사 그들의 구하는대로 주게 하시므로 그들이 애굽 사람의 물품을 취하였더라",
    "12:37": "이스라엘 자손이 라암셋에서 발행하여 숙곳에 이르니 유아 외에 보행하는 장정이 육십만 가량이요",
    "12:38": "중다한 잡족과 양과 소와 심히 많은 생축이 그들과 함께하였으며"
  };
  const doorSpots=[
    ['left','왼쪽 문설주의 표식',34,34],['top','문 위의 표식',50,12],['right','오른쪽 문설주의 표식',66,35]
  ];
  const roadClues=BO.palaceWatchScenes[9].clues;
  function button(label,click){return el('button',{type:'button',class:'pf-action',on:{click}},label);}
  function photo(key,alt){return el('img',{src:BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg',alt,draggable:'false'});}
  function door(){return app.pic('plague-midnight','','양쪽 문설주와 문 위에 붉은 표식이 있는 닫힌 문');}
  function pin(name,x,y,click){
    return el('button',{class:'pf-pin',type:'button','aria-label':name,on:{click},
      style:'left:clamp(23px,'+x+'%,calc(100% - 23px));top:clamp(23px,'+y+'%,calc(100% - 23px))'},el('span',{'aria-hidden':'true'}));
  }
  function page(ref,closed){app.openFieldScroll('11:1, 12:7, 21–38',verses,ref,closed);}

  // todo(pending): 8~10세 원정에서 짚을 곳이 남았는지 화면에 알린다 (그 밖에는 null).
  function road(hero,tools,state,marks,read,shutter,todo){
    const status=el('p',{class:'pf-feedback',role:'status'});
    const viewport=el('div',{class:'midnight-pan',role:'group',tabindex:'0','aria-label':'출발 행렬 관찰경 · 좌우로 밀거나 방향키로 이동'});
    const panorama=el('div',{class:'midnight-road-strip'},photo('road','길을 따라 걷는 사람들과 가축의 행렬'));
    viewport.append(panorama);hero.replaceChildren(viewport);
    let position=Number.isFinite(state.midnightPan)?state.midnightPan:0;
    const left=button('왼쪽 살피기',()=>{pan(position-25);showNext();}),right=button('오른쪽 살피기',()=>{pan(position+25);showNext();});
    const count=()=>Number(!!marks.herd)+Number(!!marks.children);
    const labels=['herd','children'];
    const recordAt=[];
    roadClues.forEach((spot,i)=>{
      const key=labels[i];
      // 170% 확대된 사진을 높이 65% 지점을 중심으로 잘랐을 때 보이는 위치.
      function record(){
        const fresh=!marks[key];marks[key]=true;app.save();ring.setAttribute('aria-pressed','true');
        if(fresh)shutter();
        status.textContent=spot.note+' · '+count()+'/2';
        nudge();showNext();
      }
      const ring=pin(spot.name,spot.x,1.7*spot.y-45.5,record);
      recordAt.push(record);
      // 모바일 브라우저가 밀기 직후의 합성 click을 생략해도 짧은 터치는 기록한다.
      let touch=null;
      ring.addEventListener('pointerdown',e=>{
        if(e.pointerType==='touch')touch={id:e.pointerId,x:e.clientX,y:e.clientY};
      });
      ring.addEventListener('pointercancel',()=>{touch=null;});
      ring.addEventListener('pointerup',e=>{
        if(touch?.id===e.pointerId && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<8)record();
        touch=null;
      });
      ring.setAttribute('aria-pressed',String(!!marks[key]));
      // 키보드 초점으로 화면 밖의 단서에 도달하면 그 자리를 보여 준다.
      ring.addEventListener('focus',()=>{
        const x=1.7*spot.x-.7*position;
        if(x<7 || x>93)pan((1.7*spot.x-50)/.7);
      });
      panorama.append(ring);
    });
    function pan(value,save=true){
      position=Math.max(0,Math.min(100,Math.round(value)));
      panorama.style.left=(-.7*position)+'%';
      left.disabled=position===0;right.disabled=position===100;
      if(save){state.midnightPan=position;app.save();}
      nudge();
    }
    // 8~10세 원정: 아직 짚지 않은 원이 화면 밖에 있으면 그쪽으로 미는 단추를 진하게 한다 (palace-survey.css).
    function nudge(){
      if(!todo?.on())return;
      let goLeft=false,goRight=false;
      roadClues.forEach((spot,i)=>{
        if(marks[labels[i]])return;
        const x=1.7*spot.x-.7*position;
        if(x<7)goLeft=true;else if(x>93)goRight=true;
      });
      left.toggleAttribute('data-midnight-go',goLeft&&!left.disabled);
      right.toggleAttribute('data-midnight-go',goRight&&!right.disabled);
      todo(count()<2);
    }
    // 12-19 고침 108: 가로 화면 (844×340, 568×320)은 높이가 낮아 그림 속 원과 아래 '살피기' 단추가 한 화면에 다 들지 않는다.
    // 표시하는 동안 (8~10세, 11세 이상은 할 일 전 '다음' 뒤) 원을 짚거나 단추로 민 다음에는 이어서 누를 것을 화면 안으로 옮긴다:
    // 남은 원이 옆 밖에 있으면 진해진 '살피기' 단추를, 밀어서 들어왔으면 그 원을. 글 칸만 위아래로 움직이고 행렬은 옆으로 밀지 않는다.
    function showNext(){
      if(!todo?.on()||count()===2)return;
      const target=[left,right].find(b=>b.hasAttribute('data-midnight-go'))||panorama.querySelector('.pf-pin:not([aria-pressed=true])');
      const box=target?.closest('.palace-scroll');if(!box)return;
      const view=box.getBoundingClientRect(),r=target.getBoundingClientRect(),gap=10;
      if(r.top<view.top+gap)box.scrollTop-=view.top+gap-r.top;
      else if(r.bottom>view.bottom-gap)box.scrollTop+=r.bottom-view.bottom+gap;
    }
    let drag=null;
    viewport.addEventListener('pointerdown',e=>{
      if(e.button!==0 || e.target.closest('button'))return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:position};viewport.setPointerCapture(e.pointerId);
    });
    viewport.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      pan(drag.from+(drag.x-e.clientX)*100/(.7*viewport.clientWidth),false);
    });
    function finish(e){
      if(drag?.id!==e.pointerId)return;
      const tap=e.type==='pointerup'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9;
      const from=drag.from;drag=null;pan(tap?from:position);
      if(!tap)return;
      // 같은 행렬에 보이는 다른 아이도 같은 기록 한 칸에 담긴다.
      const r=panorama.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      if(x>=.07&&x<=.235&&y>=.43&&y<=.85)recordAt[0]();
      else if((x>=.376&&x<=.47&&y>.48)||(x>=.58&&x<.69&&y>.57))recordAt[1]();
      else status.textContent='행렬을 옆으로 밀면 다른 가족도 보여요. · '+count()+'/2';
    }
    viewport.addEventListener('pointerup',finish);viewport.addEventListener('pointercancel',finish);
    viewport.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight' || e.key==='ArrowLeft'){e.preventDefault();pan(position+(e.key==='ArrowRight'?25:-25));}
    });
    pan(position,false);hero.tourNudge=nudge;
    status.textContent='행렬을 좌우로 살펴 아이와 가축을 짚어 보세요. · '+count()+'/2';
    tools.append(el('div',{class:'midnight-panning'},left,right),status,
      button('아이들과 가축의 기록 · 출 12:37–38',()=>read('roadVerse','12:37')));
  }

  // 8~10세는 한 화면에 한 가지만 한다 (2차-05, 검증2-4 · 규칙서 5절 '한 화면 1~2문장'). 왕궁 화면(palace.js)의 짜임은
  // 고치지 않는다. 이 장(열째 재앙)의 현장이 그려진 뒤 화면에 표시(.midnight-young, data-midnight-step)만 달고,
  // 무엇을 접는지는 app.css 끝의 2차-05 덩어리가 정한다. 이야기 글은 접어 두고 '읽어 줘'와 '글 보기'로 연다.
  // 물음의 두 보기는 둘 다 '처음에는 거절했고, '로 시작한다. 8~10세에게는 그 앞말을 '거절하다가'로 줄여 보여 준다
  // (처음과 마지막의 달라짐은 남기고 정답은 그대로. 별도 검증 2026-12-11 권고 반영).
  const youngOptions=['거절하다가, 마지막에는 백성과 가축이 함께 가라고 했어요.','거절하다가, 마지막에는 남자 어른들만 가라고 했어요.'];
  const youngStory=['door','road'];
  function young(){return app.state.tier==='t1';}
  function simplify(hero,view){
    if(!young())return;
    queueMicrotask(()=>{
      const screen=hero.closest('.palace-screen');if(!screen)return;
      screen.classList.add('midnight-young');screen.dataset.midnightStep=view;
      screen.classList.toggle('midnight-packing',view==='family' && !!screen.querySelector('.midnight-pack-area:not([hidden])'));
      const panel=screen.querySelector('.palace-panel');if(!panel)return;
      const sources=panel.querySelector(':scope > .palace-sources');
      if(youngStory.includes(view) && sources && !sources.querySelector('.midnight-text-toggle')){
        const toggle=el('button',{type:'button',class:'pf-scroll midnight-text-toggle','aria-expanded':'false',on:{click(){
          const open=panel.classList.toggle('midnight-text-open');
          toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'글 접기':'글 보기';
        }}},'글 보기');
        sources.append(toggle);
      }
      const ask=BO.palaceChapters[9].beats[3];
      panel.querySelectorAll('.palace-options .palace-option').forEach((option,i)=>{
        if(option.textContent===ask.options[i])option.textContent=youngOptions[i];
      });
    });
  }

  // 탐험대만의 쉼. 손을 놓으면 하늘도 멈춘다. 이야기가 흐르거나 점수를 주지 않는다.
  function paintSky(canvas,position){
    const scale=Math.min(2,window.devicePixelRatio||1);
    if(!canvas.width||canvas.width!==Math.round(540*scale)){
      canvas.width=Math.round(540*scale);canvas.height=Math.round(215*scale);
    }
    const g=canvas.getContext('2d');
    if(!g)return;
    g.setTransform(scale,0,0,scale,0,0);
    const t=position/100,blend=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')';
    function land(path,color){g.fillStyle=color;g.fill(new Path2D(path));}
    function oval(x,y,rx,ry,color){
      g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
    }
    const sky=g.createLinearGradient(0,0,0,166);
    sky.addColorStop(0,blend([64,79,119],[9,17,39]));
    sky.addColorStop(.5,blend([220,136,111],[34,54,90]));
    sky.addColorStop(1,blend([255,209,112],[102,105,143]));
    g.fillStyle=sky;g.fillRect(0,0,540,215);
    const sundown=116+119*t;
    const glow=g.createRadialGradient(160,sundown,4,160,sundown,115);
    glow.addColorStop(0,'#fff5a7ba');glow.addColorStop(1,'#ffad7500');
    g.globalAlpha=1-t;oval(160,sundown,115,115,glow);oval(160,sundown,21,21,'#fff7c8');
    for(let i=1;i<84;i++){
      g.globalAlpha=Math.min(1,t*1.45)*(.45+.5*Math.sin(i)**2);
      const x=5+i*233.11%530,y=4+i*71.53%116,r=i%13?1:1.8;
      oval(x,y,r,r,'#fff8cc');
    }
    g.globalAlpha=t;
    const mx=356+50*t,my=144-99*t;
    const moon=g.createRadialGradient(mx,my,15,mx,my,58);
    moon.addColorStop(0,'#cfdaf84d');moon.addColorStop(1,'#eaf5ff00');
    oval(mx,my,58,58,moon);oval(mx,my,15,15,'#fff8d6');
    g.globalAlpha=1;
    land('M0 139L35 124 62 126 94 136 134 144 201 136 220 117 247 113 269 124 301 134 370 132 420 106 479 114 520 98 540 101V215H0Z',
      blend([180,106,85],[56,66,97]));
    land('M0 148L98 141 137 157 190 154 255 136 314 135 347 144 382 142 453 129 514 144 540 141V215H0Z',
      blend([125,80,74],[35,45,72]));
    const bank=blend([77,60,65],[24,32,53]);
    for(let i=0;i<18;i++){
      const x=200+i*19,y=144+Math.sin(i*2)*6;
      g.fillStyle=bank;g.fillRect(x,y,24,26);g.fillRect(x-1,y-1,26,2);
      if(i%4){g.fillStyle='#ffe3a9';g.fillRect(x+3,y+5,4,5);}
    }
    g.fillStyle=blend([231,150,99],[45,63,92]);g.fillRect(0,161,540,54);
    for(let i=0;i<86;i++){
      const x=i*113.7%538,y=163+(i*7.9)%48;
      g.fillStyle=Math.abs(x-(t<.4?160:mx))<30?'#fff2c588':'#19233f45';
      g.fillRect(x,y,6+(i*13)%23,1.4);
    }
    const dark=blend([49,44,53],[11,21,38]);
    land('M0 143Q68 164 106 166T203 173L117 181 151 188 296 205 339 206 396 199 479 171 540 168V215H0Z',dark);
    function palm(x,y,k){
      g.save();g.translate(x,y);g.scale(k,k);
      land('M-8 0Q6 -58 -4 -107L1 -109Q14 -53 7 0Z',dark);
      g.translate(-2,-105);
      for(let i=0;i<10;i++){
        g.save();g.rotate(-2.85+i*.48);g.scale(.88+Math.cos(i*9)*.18,1);
        land('M0 0Q35 -22 63 12L48 5 50 9 35 1 38 6 25 -1 27 3 15 -2Z',dark);
        g.restore();
      }
      g.restore();
    }
    palm(69,175,1.16);palm(114,182,.74);palm(496,184,.82);
  }
  function restButton(tools,state,openMediaDialog){
    const friends=Object.entries(BO.content.chars).filter(([id])=>id!==app.state.char);
    const saved=state.midnightRest;
    let current=friends.find(([id])=>id===saved?.friend)?.[0];
    let position=Number.isInteger(saved?.position)?Math.min(100,Math.max(0,saved.position)):24;
    const stay=button('친구들과 잠시 쉬기',open);
    stay.classList.add('midnight-breathe');
    const icon=el('span',{'aria-hidden':'true'});
    stay.prepend(icon);
    function friendIcon(){
      icon.replaceChildren(current?app.pic(current+'-avatar','',''):'☾');
    }
    friendIcon();
    function open(){
      const choices=el('div',{class:'midnight-friends'});
      const canvas=el('canvas',{class:'midnight-sky','aria-hidden':'true'});
      const slider=el('input',{type:'range',min:0,max:100,step:1,value:position,'aria-label':'해 질 녘부터 한밤중까지 하늘 살피기'});
      const shade=el('span',{}),note=el('p',{role:'status'});
      const close=app.tapAfterDrag(button('돌아가기',()=>dialog.close()));
      const dialog=el('dialog',{class:'midnight-rest','aria-label':'친구들과 잠시 쉬기'},
        el('b',{},'『탐험대 이야기』 하늘 그림'),el('p',{},'마음이 무거우면 잠시 멈춰도 괜찮아요.'),
        canvas,slider,el('div',{class:'midnight-sky-label'},shade,el('span',{},young()?'하늘을 밀어 봐요':'하늘을 밀거나 방향키로 살펴요')),
        el('p',{},'지금 곁에 두고 싶은 친구를 골라요.'),choices,note,close);
      function save(){
        state.midnightRest={friend:current,position};app.save();
      }
      function look(next){
        position=Math.round(Math.max(0,Math.min(100,next)));slider.value=position;
        const step=position<29?0:position<67?1:2;
        const label=['해 질 녘','초저녁','한밤중'][step];
        const sight=['지평선이 붉어요.','별이 하나둘 보여요.','달빛이 물에 비쳐요.'][step];
        shade.textContent=label;slider.setAttribute('aria-valuetext',label+' · '+sight);
        paintSky(canvas,position);
        const line=current==='choeon'?'최온과 본 하늘 · '+sight:
          current==='hyu'?'휴의 수첩 · '+label+'의 하늘을 남겼어요.':
          current==='onwoo'?'온우 곁에서 쉬어요. 두 집의 기록은 출 12:27, 29–30에 있어요.':
          '준비되면 돌아가요.';
        if(note.textContent!==line)note.textContent=line;
      }
      function choose(){
        for(const seat of choices.children)seat.setAttribute('aria-pressed',String(current===seat.dataset.friend));
        friendIcon();look(position);
      }
      for(const [id,friend] of friends){
        const seat=app.tapAfterDrag(button(friend.name,()=>{current=id;choose();save();}));
        seat.dataset.friend=id;seat.prepend(app.pic(id+'-avatar','',''));choices.append(seat);
      }
      let pointer;
      function follow(e){
        if(e.pointerId!==pointer)return;
        const r=canvas.getBoundingClientRect();look((e.clientX-r.left)/r.width*100);
      }
      canvas.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return;
        pointer=e.pointerId;canvas.setPointerCapture(pointer);follow(e);
      };
      canvas.onpointermove=follow;
      canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
        if(e.pointerId===pointer){pointer=null;save();}
      };
      slider.oninput=()=>look(Number(slider.value));slider.onchange=save;
      dialog.addEventListener('close',()=>{save();dialog.remove();stay.focus({preventScroll:true});stay.scrollIntoView({block:'nearest',inline:'nearest'});},{once:true});
      tools.append(dialog);openMediaDialog(dialog);choose();
    }
    tools.append(stay);
  }

  let activePack=null;
  function cleanup(){
    if(!activePack)return;
    const handle=activePack;
    activePack=null;
    if(typeof handle.destroy==='function')handle.destroy();
  }

  function field(hero,slot,view,state,openBook,switchView,shutter,_setMusic,onRoad,openMediaDialog,onPack){
    cleanup();
    const marks=app.state.palace.midnightMarks ||= {};
    hero.dataset.midnightView=view;simplify(hero,view);
    const small=young();
    // 8~10세 원정: 문의 세 표식, 행렬의 아이들과 가축을 다 짚기 전에는 표시한다. 남은 원은 금빛으로 빛나고 아래 '다음'은
    // 옅다 (palace-survey.css). 원정의 '다음'은 그때까지 글 안내만 띄우고 머문다 (palace.js tourNeed). 아이 흉내 16판에서 찾음.
    // 12-18 고침 71: 11세 이상은 원정에서 할 일 전에 '다음'을 눌러 알림만 뜬 뒤에만 (palace.js가 data-tour-nudge를 붙임) 같은 표시를 하고,
    // 다 짚으면 거둔다.
    hero.tourNudge=null;
    const todo=hero.dataset.midnightTour==='true'?pending=>{
      if(!small&&hero.dataset.tourNudge!=='midnight')return;
      hero.toggleAttribute('data-midnight-todo',pending);
      if(!small&&!pending)delete hero.dataset.tourNudge;
    }:null;
    if(todo)todo.on=()=>small||hero.dataset.tourNudge==='midnight';
    const title=el('b',{class:'pf-place'}),tools=el('div',{class:'pf-tools'},title);
    slot.replaceChildren(tools);
    function read(key,ref){marks[key]=true;app.save();openBook(ref);}
    if(view==='door'){
      title.textContent=small?'문에서 세 표식 찾기':'최온의 수첩 · 문에서 세 표식 찾기';
      const status=el('p',{class:'pf-feedback',role:'status'});
      const count=()=>doorSpots.filter(([key])=>marks[key]).length;
      hero.replaceChildren(door());
      for(const [key,name,x,y] of doorSpots){
        const ring=pin(name,x,y,()=>{
          marks[key]=true;app.save();ring.setAttribute('aria-pressed','true');
          status.textContent=name+'을 찾았어요. · '+count()+'/3';
          todo?.(count()<3);
        });
        ring.setAttribute('aria-pressed',String(!!marks[key]));hero.append(ring);
      }
      todo?.(count()<3);hero.tourNudge=()=>todo?.(count()<3);
      status.textContent='『탐험대 이야기』 문 양옆과 위를 짚어 보세요. · '+count()+'/3';
      tools.append(status,button('표식이 있는 자리 · 출 12:7',()=>read('doorVerse','12:7')));
      return 'palace-midnight-house';
    }
    if(view==='mourn' || view==='sheltered'){
      const egypt=view==='mourn';
      // 두 집 그림을 본 것과 직접 원문을 펼친 것은 서로 다른 기록이다.
      const viewed=egypt?'sawEgypt':'sawIsrael';
      if(!marks[viewed]){marks[viewed]=true;app.save();}
      title.textContent=egypt?'온우가 지켜본 애굽의 밤':'온우가 살핀 이스라엘 자손의 집';
      hero.replaceChildren(egypt?photo('midnight-mourn','서로를 안고 고개를 숙인 애굽의 어른들'):door());
      const group=el('div',{class:'midnight-places',role:'group','aria-label':'같은 밤의 두 장소'});
      for(const [key,name] of [['mourn','애굽의 가족'],['sheltered','표식이 있는 집']]){
        const tab=button(name,()=>{
          state.midnightPlace=key;app.save();switchView(key);slot.querySelector('[aria-pressed=true]').focus({preventScroll:true});
        });
        tab.dataset.midnightPlace=key;tab.setAttribute('aria-pressed',String(view===key));group.append(tab);
      }
      restButton(tools,state,openMediaDialog);
      tools.append(group,egypt?button('큰 부르짖음 · 출 12:29–30',()=>read('mourn','12:29')):
        button('넘어가신 집 · 출 12:27',()=>read('sheltered','12:27')));
      return egypt?null:'palace-midnight-house';
    }
    if(view==='road'){
      title.textContent=small?'누가 함께 떠났을까?':'휴의 관찰경 · 누가 함께 떠났을까?';
      road(hero,tools,state,marks,read,shutter,todo);return 'palace-midnight-road';
    }
    if(view==='waiting'){
      title.textContent='유월절을 준비한 집';hero.replaceChildren(door());
      // 8~10세의 이 칸은 '어떻게 될지 예상하기' 한 가지만 한다. 그 밤의 집 말씀은 다음 칸(표식이 있는 집)에서 연다.
      if(!small)tools.append(button('그 밤의 집 · 출 12:23',()=>read('waiting','12:23')));
      return 'palace-midnight-house';
    }
    if(view==='family'){
      title.textContent='꾸러미를 들고 떠나는 가족';
      hero.replaceChildren(photo('midnight-family','천 꾸러미를 든 여인과 아이가 길을 나선다'));
      const packHost=el('div',{class:'midnight-pack-host'});
      const roadBtn=button('행렬 관찰로',()=>{cleanup();onRoad?.();});
      roadBtn.hidden=true;
      roadBtn.style.marginTop='.5rem';
      const packArea=el('div',{class:'midnight-pack-area',hidden:true,style:'flex-basis:100%;width:100%;min-width:0;'},packHost,roadBtn);
      function focusPack(){
        const action=packHost.querySelector('[data-pack-start]:not([hidden]),[data-pack-tie]:not([hidden])') || roadBtn;
        action.focus({preventScroll:true});
        action.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      const enterBtn=button('세 친구 짐 꾸리기',()=>{
        if(!window.DeparturePack?.open)return;
        if(!packArea.hidden && activePack){focusPack();return;}
        cleanup();
        packArea.hidden=false;
        enterBtn.setAttribute('aria-expanded','true');
        // 8~10세: 짐을 꾸리는 동안에는 물음 칸을 접어 짐 꾸리기 한 가지만 보인다.
        if(small)hero.closest('.palace-screen')?.classList.add('midnight-packing');
        const saved=app.state.palace.midnightPack;
        roadBtn.hidden=!(saved && (saved.route==='near' || saved.route==='long'));
        const tier=({t1:0,t2:1,t3:2})[app.state.tier] ?? 1;
        const reducedMotion=Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        activePack=window.DeparturePack.open(packHost,{
          phase:'after-call',tier,reducedMotion,saved,
          onChange(snapshot){
            if(snapshot && typeof snapshot==='object'){
              app.state.palace.midnightPack=JSON.parse(JSON.stringify(snapshot));
              app.save();
              if(snapshot.status==='packing')focusPack();
            }
          },
          onReady(){
            roadBtn.hidden=false;
            onPack?.();
            if(document.activeElement===document.body || packHost.contains(document.activeElement))focusPack();
          }
        });
        onPack?.();
        packArea.scrollIntoView({block:'nearest'});
        focusPack();
      });
      enterBtn.dataset.midnightPackOpen='';
      enterBtn.setAttribute('aria-expanded','false');
      tools.append(button('짐을 꾸린 백성 · 출 12:34',()=>read('bundle','12:34')),enterBtn,packArea);
      return 'palace-midnight-road';
    }
    title.textContent=view==='compare'?(small?'처음과 마지막':'온우의 수첩 · 처음과 마지막'):'그 밤에 백성을 부른 바로';
    hero.replaceChildren(photo('release','밤의 왕궁에서 바로가 손을 내밀고 있다'));
    if(view==='compare')tools.append(button('처음에 한 말 · 출 5:2',()=>openBook('5:2')));
    tools.append(button('마지막 밤의 명령 · 출 12:31–32',()=>read('order','12:31')));
    return null;
  }
  function journal(openBook){
    const m=app.state.palace.midnightMarks;
    if(!m||!Object.keys(m).length)return null;
    const entries=[...doorSpots.map(([key,label])=>[key,label]),['mourn','애굽의 큰 부르짖음'],['sheltered','넘어가신 집'],
      ['order','백성을 부른 바로'],['bundle','떠날 때의 꾸러미'],['herd',roadClues[0].name],['children',roadClues[1].name],
      ['doorVerse','문 양옆과 위의 기록'],['waiting','그 밤의 집'],['roadVerse','출발 행렬의 기록']];
    const section=el('section',{class:'pf-entry'},el('h3',{},'마지막 밤과 출발 행렬'),el('p',{},'『탐험대 이야기』 관찰 수첩'),
      el('ul',{},entries.filter(([key])=>m[key]).map(([,label])=>el('li',{},label))));
    if(m.sawEgypt||m.sawIsrael){
      const places=el('div',{class:'midnight-places'},el('p',{},'그림으로 본 곳 · 말씀 읽기'));
      if(m.sawEgypt)places.append(button('애굽의 가족 · 출 12:29–30',()=>openBook('12:29')));
      if(m.sawIsrael)places.append(button('표식이 있는 집 · 출 12:27',()=>openBook('12:27')));
      section.append(places);
    }
    if(m.order&&m.herd&&m.children)section.append(button('말씀 인장 · 출 12:31–32, 37–38',()=>openBook('12:37')));
    return section;
  }
  app.palaceMidnight={field,journal,verses,page,cleanup};
})();
