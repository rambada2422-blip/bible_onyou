/* 출애굽기 14–15장. 아이들은 관찰 위치와 수첩 속 장단만 조작한다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const titles=['바다 앞에 갇히다','바다 사이의 마른 길','미리암의 소고','홍해를 건넌 뒤'];
  const friends=[['choeon','최온'],['hyu','휴'],['onwoo','온우']];
  const views={
    camp:['바닷가의 진영', '백성이 떠났다는 말을 듣고 바로와 그의 신하들이 마음이 변했다.', '출 14:5'],
    shore:['앞에 놓인 바다', '하나님이 바닷가에 장막을 치게 하셨고, 백성이 그대로 했다.', '출 14:2–4'],
    rear:['뒤따라온 병거', '바로가 이스라엘 자손의 뒤를 쫓아 바닷가에 장막 친 곳에서 따라잡았다. 이스라엘 자손이 심히 두려워하여 여호와께 부르짖었다.', '출 14:8–10'],
    moses:['모세가 전한 말', '모세가 백성에게 두려워하지 말라고 했다. 그 자리에 서서 하나님이 그날 이루실 구원을 지켜보라고 했다.', '출 14:13–14']
  };
  const artLabels={
    camp:'좁은 해안을 따라 가족들이 길게 모여 있다. 오른쪽에는 바다, 왼쪽 산길에는 먼지를 일으키는 병거들이 보인다.',
    shore:'물가에 선 가족들의 어깨 너머로 수평선까지 바다가 이어진다.',
    rear:'두 말이 끄는 선두 병거의 바퀴가 눈앞에 보이고, 먼지 속으로 다른 병거들이 길게 이어진다.',
    wind:'바람에 옷자락이 날리고 가족들 앞에 모래와 돌이 드러난 밤길이 펼쳐진다.',
    walls:'아이의 눈높이에서 올려다본 양쪽 물벽 사이로 백성이 마른 땅을 걷는다.',
    bank:'건너편 돌 비탈을 오르는 가족들 너머에 물벽과 건너오는 사람들이 보인다.',
    return:'건너편 언덕에서 가족들이 방금 건넌 자리로 돌아오는 물결을 바라본다.',
    song:'아침 물가에서 미리암이 둥근 소고를 들고 여인들이 소고를 치며 춤춘다.'
  };
  const tracks={camp:'coast',shore:'coast',rear:'chase',wind:'passage',walls:'passage',bank:'morning',return:'morning',song:'morning'};
  const crossing=[
    ['밤새 분 동풍','모세가 손을 내밀자 하나님이 밤새 강한 동풍을 불게 하셔서 바닷물이 물러가고 바닥이 마른 땅이 되었다.','출 14:21'],
    ['바다 가운데서','양쪽에 물이 벽처럼 서 있는 사이로, 이스라엘 백성이 마른 바닥을 밟고 바다 한가운데를 지나갔다.','출 14:22'],
    ['건너편 물가','백성이 건너왔다. 건너온 바다 쪽으로 돌아보자.','출 14:29–30'],
    ['되돌아온 물','모세가 다시 손을 내밀자 물이 돌아와 바로의 군대를 덮었다. 그날 하나님이 이스라엘을 애굽 사람의 손에서 구원하셨다.','출 14:26–30']
  ];
  const song=['바닷가에서 부른 노래','모세와 이스라엘 자손이 하나님께 노래했다. 미리암은 소고를 들었고 여인들도 소고를 들고 춤추며 따랐다.','출 15:1, 15:20–21'];
  function fresh() { return {chapter:0,view:'camp',seen:0,distance:0,returned:false,beat:0,finished:false}; }
  function valid(s) {
    if (!s || !Number.isInteger(s.chapter) || s.chapter<0 || s.chapter>3 ||
        !Object.hasOwn(views,s.view) || !Number.isInteger(s.seen) || s.seen<0 || s.seen>3 ||
        !Number.isInteger(s.distance) || s.distance<0 || s.distance>100 ||
        !Number.isInteger(s.beat) || s.beat<0 || s.beat>3 ||
        typeof s.returned!=='boolean' || typeof s.finished!=='boolean') return false;
    return true;
  }
  function button(label,fn,cls) { return el('button',{type:'button',class:cls||'rs-control',on:{click:fn}},label); }
  function note(record) {
    return el('section',{class:'rs-note'},el('h2',{},record[0]),el('p',{},record[1]),app.refChip(record[2]));
  }
  function drawPicture(picture,stage,key,scene,view,dist,coast=false) {
    const fallback=()=>{
      BO.drawRedSea(stage,scene,view,dist);stage.setAttribute('aria-label',artLabels[key]);
    };
    if(picture.dataset.view===key){
      if(picture.firstElementChild===stage)fallback();
      return;
    }
    const art=el('img',{class:coast?'rs-art rs-coast-art':'rs-art',alt:artLabels[key],width:1440,height:810});
    art.addEventListener('error',()=>{
      if(picture.firstElementChild===art){art.replaceWith(stage);fallback();}
    },{once:true});
    art.src=BO.redSeaImages?.[key] || 'assets/red-sea/'+key+'.webp';
    picture.replaceChildren(art);picture.dataset.view=key;
  }
  function coastView(picture,stage,music,view) {
    const key=view==='moses'?'camp':view;
    music.setCue('red-sea-'+tracks[key],key==='rear'?.055:.42);
    drawPicture(picture,stage,key,'coast',view,0,true);
    return views[view];
  }
  function passageView(picture,stage,music,index,distance) {
    const key=['wind','walls','bank','return'][index];
    music.setCue('red-sea-'+tracks[key],.42);
    drawPicture(picture,stage,key,index===3?'return':'cross','',distance);
    return crossing[index];
  }
  function songView(picture,stage,music) {
    music.setCue('red-sea-morning');
    drawPicture(picture,stage,'song','song','',0);
    return song;
  }
  // 물벽을 따라 한 걸음 옮기면 물결 두 곳에서 짧게 포말이 튄다.
  function waterSpray(frame,step){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!frame.animate)return;
    const previous=frame.querySelector('.rs-spray');
    if(previous)previous.remove();
    const spray=el('div',{class:'rs-spray','aria-hidden':'true'});
    const left=(step/5)%2===1;
    for(let i=0;i<18;i++){
      const drop=el('i',{});
      drop.style.left=(left?37+i*.81:83+i*1.08)+'%';
      drop.style.top=(left?2+i*1.37:31-i*2)+'%';
      const drift=(left?1:-1)*(4+Math.random()*9),height=(6+Math.random()*13);
      drop.animate([{transform:'translate(0,0)',opacity:.3},{transform:'translate('+drift*.62+'px,-'+height+'px)',opacity:.95,offset:.38},
        {transform:'translate('+drift+'px,'+height*.9+'px)',opacity:0}],{duration:510+Math.random()*300,delay:i*4,fill:'both'});
      spray.append(drop);
    }
    frame.append(spray);setTimeout(()=>spray.remove(),920);
  }
  // 원래 그림의 실제 부분을 확대한다. 사진은 나이별 수첩에 조준 위치만 남긴다.
  function journeyLens(sound,stop,onShot){
    const tier=app.state.tier||'t2',saved=app.state.seaWindow?.[tier];
    const targets=[
      {id:'child',label:'올려다보는 아이',x:25,y:45,who:'choeon',name:'최온',cue:'왼쪽에서 누군가의 옷을 잡은 아이를 찾아봐.',
        answer:'아이가 고개를 들었어. 눈길을 따라 위를 볼까?',gaze:'ahead'},
      {id:'wall',label:'물벽의 물보라',x:33,y:17,who:'hyu',name:'휴',cue:'아이의 시선 위로 푸르게 솟은 물결을 찾아봐.',
        answer:'물보라가 머리보다 높아! 그런데 발밑은 어떨까?',gaze:'water'},
      {id:'feet',label:'마른 땅과 맨발',x:61,y:82,who:'onwoo',name:'온우',cue:'그림 아래에서 맨발로 걷는 아이를 찾아봐.',
        answer:'발이 닿는 길은 말라 있어. 앞서가는 사람들도 살펴보자.',gaze:'ground'},
      {id:'line',label:'굽어지는 행렬',x:72,y:51,who:'hyu',name:'휴',cue:'멀리 굽어지며 이어지는 줄을 찾아봐.',
        answer:'두 물벽 사이로 행렬이 굽이굽이 이어져. 우리 곁의 아이도 보이니?',gaze:'ahead'}
    ];
    const valid=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y);
    const photos=new Map();
    if(Array.isArray(saved?.prints))for(const shot of saved.prints){
      if(valid(shot)&&targets.some(t=>t.id===shot.id))photos.set(shot.id,shot);
    }
    const openButton=button(onShot?'사람들 곁으로':'물벽 사이 사진 다시 보기',openLens,'rs-control rs-eye');
    function count(){return photos.size+' / '+targets.length;}
    function label(){if(onShot)openButton.textContent=photos.size?'다시 둘러보기 · '+count():'사람들 곁으로';}
    label();
    function openLens(){
      stop();
      const source=BO.redSeaImages?.walls||'./assets/red-sea/walls.webp';
      const latest=app.state.seaWindow?.[tier],first=valid(latest)?latest:{x:49,y:49};
      let x=first.x,y=first.y,drag,current;
      const lens=el('dialog',{class:'rs-lens','aria-labelledby':'rs-lens-title'});
      const leave=button('돌아가기',()=>lens.close());
      const region=el('strong',{}),amount=el('small',{});
      const stage=el('div',{class:'rs-near',tabindex:'0',role:'group',
        'aria-label':'가까이 보기. 그림을 밀거나 방향키로 시선을 옮기고 엔터로 찍어요.'});
      const focus=el('div',{class:'rs-aim','aria-hidden':'true'});
      const target=el('i',{class:'rs-find-place',hidden:true,'aria-hidden':'true'});
      const map=el('div',{class:'rs-horizon',role:'img','aria-label':'왼쪽의 아이와 물벽, 오른쪽의 행렬과 아래쪽의 맨발. 가까이 볼 자리를 짚어요.'},
        el('img',{src:source,alt:'',draggable:'false'}),focus,target);
      const find=button('같이 찾기',help);
      const shutter=button('이 모습 찍기',shoot,'rs-primary');
      const prints=el('div',{class:'rs-looks',role:'group','aria-label':'내가 찍은 사진'});
      const text=el('span',{}),voice=el('div',{class:'rs-voice',role:'status'},text);
      let friend;
      function say(t,message){
        if(friend!==t.who){friend=t.who;voice.replaceChildren(app.pic(friend+'-avatar','',''),text);}
        text.textContent=t.name+' · '+message;
      }
      function showPhoto(node,position){
        node.style.backgroundImage='url("'+source+'")';
        // 3배 확대. 위치를 중심에 맞추고 가장자리에서 화면 밖을 보여주지 않는다.
        node.style.backgroundPosition=(position.x*1.5-25)+'% '+(position.y*1.5-25)+'%';
      }
      function aim(a,b){
        x=Math.max(16.67,Math.min(83.33,a));y=Math.max(16.67,Math.min(83.33,b));
        showPhoto(stage,{x,y});focus.style.left=x+'%';focus.style.top=y+'%';
        const tolerance=tier==='t1'?1.2:tier==='t3'?.8:1;
        current=targets.find(t=>Math.hypot((x-t.x)/10,(y-t.y)/15)<=tolerance);
        stage.classList.toggle('framed',Boolean(current));focus.classList.toggle('framed',Boolean(current));
        region.textContent=current?current.label:'관찰경을 옮겨요';
        shutter.textContent=current&&photos.has(current.id)?'다시 찍기':'이 모습 찍기';
      }
      function keep(){
        if(!app.state.seaWindow||typeof app.state.seaWindow!=='object'||Array.isArray(app.state.seaWindow))app.state.seaWindow={};
        app.state.seaWindow[tier]={x,y,prints:Array.from(photos.values())};
        app.save();label();
      }
      function help(){
        const next=targets.find(t=>!photos.has(t.id))||targets[0];
        say(next,next.cue);target.hidden=false;target.style.left=next.x+'%';target.style.top=next.y+'%';
      }
      function gallery(){
        amount.textContent='내 사진 · '+count();prints.replaceChildren();
        for(const [id,position] of photos){
          const t=targets.find(target=>target.id===id);
          const shot=button('',()=>{
            aim(position.x,position.y);keep();say(t,t.answer);stage.focus({preventScroll:true});
            stage.scrollIntoView({block:'nearest'});
          },'rs-lens-photo');
          shot.setAttribute('aria-label',t.label+' 사진 열기');
          shot.append(el('span',{},t.label));showPhoto(shot,position);prints.append(shot);
        }
      }
      function shoot(){
        if(!current){help();return;}
        const t=current;target.hidden=true;
        photos.set(t.id,{id:t.id,x,y});keep();gallery();sound('shutter');
        if(onShot)onShot(t);
        say(t,photos.size===targets.length?'네 장을 모았어. 아래 사진을 짚으면 다시 살펴볼 수 있어.':t.answer);
      }
      function controls(node,overview){
        function point(e){
          const box=node.getBoundingClientRect();
          if(overview)aim((e.clientX-box.left)*100/box.width,(e.clientY-box.top)*100/box.height);
          else aim(drag.x-(e.clientX-drag.startX)*100/box.width/3,drag.y-(e.clientY-drag.startY)*100/box.height/3);
        }
        node.addEventListener('pointerdown',e=>{
          if(!e.isPrimary||e.button!==0)return;
          drag={x,y,startX:e.clientX,startY:e.clientY,id:e.pointerId};
          node.setPointerCapture(e.pointerId);point(e);
        });
        node.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)point(e);});
        node.addEventListener('lostpointercapture',()=>{drag=null;keep();});
      }
      controls(stage,false);controls(map,true);
      stage.addEventListener('keydown',e=>{
        const d={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-4],ArrowDown:[0,4]}[e.key];
        if(d){e.preventDefault();aim(x+d[0],y+d[1]);keep();}
        else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)shoot();}
      });
      lens.append(el('header',{},el('h2',{id:'rs-lens-title'},'물벽 사이에서'),leave),
        el('div',{class:'rs-lens-pages'},
          el('section',{},stage,el('div',{class:'rs-lens-count'},region,amount),voice),
          el('section',{},map,el('p',{},'작은 그림을 짚거나 큰 그림을 밀어 봐요.'),
            el('div',{class:'rs-lens-tools'},shutter,find),prints)));
      lens.addEventListener('close',()=>{lens.remove();openButton.focus({preventScroll:true});},{once:true});
      openButton.after(lens);aim(x,y);gallery();
      say(targets[0],photos.size?'남긴 사진을 다시 보거나 원하는 순서로 찾아봐.':'물벽과 사람들 곁으로 가 보자. 어디부터 볼까?');
      lens.showModal();
    }
    return {button:openButton,has:()=>photos.size>0};
  }

  // tour: 후반 원정에서 들어온 길. 마른 길은 물벽 사이(1인칭)에서 한 번만 걷고, 여기서는 바닷가·건너편·소고·일지를 잇는다.
  function open(leave,onward,{coastEntry=false,revisit=false,entry=0,sideTrip=false,tour=null}={}) {
    let s=app.state.redSea;
    if(sideTrip){
      const visit=history.state?.redSeaStage;
      s=visit?.entry===entry && valid(visit.progress)?visit.progress:{...fresh(),chapter:entry};
    }else{
      if(!valid(s))s=app.state.redSea=fresh();
      if(entry)s.chapter=entry;
    }
    if(s.echoBeat!==undefined && (s.beat!==3 || !Number.isInteger(s.echoBeat) || s.echoBeat<0 || s.echoBeat>5))delete s.echoBeat;
    if(s.looked!==undefined && (!Number.isInteger(s.looked)||s.looked<0||s.looked>3))delete s.looked;
    const fx=BO.wildFeel.audio();
    const music=BO.sceneMusic.create({campaign:!!tour}),instrument=BO.redSeaPlay.instrument();
    let effectTimer;
    function stopEffect(){clearTimeout(effectTimer);fx.stop();}
    function effect(name){
      if(music.button.dataset.muted==='true'||document.hidden)return;
      clearTimeout(effectTimer);fx.play(name);
      effectTimer=setTimeout(stopEffect,560);
    }
    music.button.addEventListener('click',()=>{if(music.button.dataset.muted==='true'){stopEffect();instrument.close();}});
    const sound={close:instrument.close,hit(kind){
      if(music.button.dataset.muted==='true'||document.hidden)return;
      if(kind!=='step')music.duck();
      instrument.hit(kind);
    }};
    let stopAction=()=>{};
    function saveProgress(){
      if(!sideTrip){app.save();return;}
      try{history.replaceState({redSeaStage:{entry,progress:s}},'');}catch(_){}
    }
    // 이미 건너는 중이면 바닷가 재관람은 이 방문 기록에서만 진행한다.
    if(revisit){
      const previous=history.state?.redSeaCoast;
      s={...fresh()};
      if(previous && Object.hasOwn(views,previous.view) && [0,1,2,3].includes(previous.seen)){
        s.view=previous.view;s.seen=previous.seen;
      }
    }else if(coastEntry) s.view='camp';
    function saveCoast(){
      if(!revisit){saveProgress();return;}
      try { history.replaceState({redSeaCoast:{view:s.view,seen:s.seen}},''); } catch (_) {}
    }
    function quiet(){stopAction();sound.close();stopEffect();}
    function exit(fn){
      quiet();music.close();window.removeEventListener('pagehide',quiet);window.removeEventListener('blur',quiet);fn();
    }
    function turn(chapter){s.chapter=chapter;if(chapter===3)s.finished=true;saveProgress();draw(true);}
    let tourFirst;
    function tripLines(trip){
      return el('section',{class:'rs-note rs-trip'},el('h2',{},'『탐험대 이야기』 세 친구가 건넌 길'),
        el('ul',{},tour.lines(trip).map(line=>el('li',{},line))),
        trip.light||trip.traveler?el('p',{class:'rs-made'},'등불 동료와 짐을 나누는 나그네는 탐험을 위해 만든 인물이에요.'):null);
    }
    function draw(focus) {
      quiet();stopAction=()=>{};
      const chapter=s.chapter, actor=friends[Math.min(chapter,2)];
      // 아이 흉내 23판 (12-17), 8~10세: 지금 할 일 단추 하나에만 금빛 표시 (red-sea.css). 영상 단추는 금빛 글자를 거둔다.
      // 고치기 전에는 바닷가와 마른 길에 금빛 할 일이 없어, 금빛 글자의 '홍해 횡단 영상 보기'와 본편만 오갔다.
      const young=app.state.tier==='t1';
      const todo=(control,on)=>control.toggleAttribute('data-rs-todo',young&&on);
      const heading=el('h1',{tabindex:'-1'},titles[chapter]);
      const stage=el('canvas',{class:'rs-picture',role:'img'});
      const picture=el('div',{class:'rs-frame'},stage);
      const companion=el('p',{class:'rs-friend'},app.pic(actor[0]+'-avatar','',''),el('span',{},
        el('b',{},'『탐험대 이야기』 '+actor[1]),el('span',{},[
          '앞바다와 뒤쪽 길을 번갈아 보자. 백성이 왜 두려워했을까?',
          '내 곁에서 걸어 봐. 건너편에 닿으면 함께 뒤를 돌아보자.',
          '구원받은 백성이 지금 무엇을 하는지 봐. 우리는 탐험대 소고로 장단을 쳐 볼까?',
          '바닷가에서 지켜본 일을 일지에 모았어.'
        ][chapter])));
      const story=el('div',{class:'rs-story','aria-live':'polite'});
      const controls=el('div',{class:'rs-controls'});
      const footer=el('div',{class:'rs-footer'});
      const status=el('p',{class:'rs-status',role:'status'});
      const tag=chapter===3?'탐험 일지':(tour?'후반 원정 · 홍해 ':'홍해 본편 · ')+(chapter+1)+' / 3';
      if(tour && chapter<3)tour.note(['바닷가에서 앞바다와 뒤쪽 길 살피기','물벽 사이의 길 걷기','탐험대 소고로 장단 치기'][chapter]);
      function illustrate(key,scene,view='',dist=0){
        music.setCue('red-sea-'+(chapter===3?'morning':tracks[key]),.42);
        drawPicture(picture,stage,key,scene,view,dist);
      }
      function touchScene(onPress){
        let drag;
        picture.classList.add('rs-explore');
        picture.addEventListener('dragstart',e=>e.preventDefault());
        picture.addEventListener('pointerdown',e=>{
          if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
          drag={x:e.clientX,y:e.clientY,id:e.pointerId};
          picture.setPointerCapture(e.pointerId);
        });
        picture.addEventListener('lostpointercapture',()=>{drag=null;});
        picture.addEventListener('pointerup',e=>{
          if(!drag||e.pointerId!==drag.id)return;
          const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
          const box=picture.getBoundingClientRect();drag=null;
          if(Math.abs(dy)>Math.max(18,Math.abs(dx)))return;
          onPress((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height,dx);
        });
      }
      if(chapter===0){
        const choices=[['shore','앞바다 보기',1],['rear','뒤쪽 길 보기',2]];
        function observe(view,bit){
          s.view=view;s.seen|=bit;saveCoast();coast();
          effect(view==='shore'?'ripple':'stone');
        }
        const knobs=choices.map(([view,label,bit])=>button(label,()=>observe(view,bit)));
        touchScene((x,y,dx)=>{
          const left=Math.abs(dx)>25?dx<0:x<.5;
          const [view,,bit]=choices[left?1:0];observe(view,bit);
        });
        picture.dataset.left='뒤쪽 길';
        picture.dataset.right='앞바다';
        const moses=button('모세가 전한 말 살피기',()=>{
          s.view='moses';saveCoast();coast();next.focus({preventScroll:true});
        });
        const next=button(revisit?'보던 탐험으로 돌아가기':'바다 가운데로',
          revisit?()=>exit(app.openRedSea):()=>turn(1),'rs-primary');
        function coast(){
          const r=coastView(picture,stage,music,s.view);
          story.replaceChildren(note(r));
          const unseen=choices.findIndex(([, ,bit])=>!(s.seen&bit));
          knobs.forEach((b,i)=>{
            const [view,label,bit]=choices[i];
            b.setAttribute('aria-pressed',String(s.view===view));b.setAttribute('aria-label',label);
            b.textContent=label+((s.seen&bit)?' ✓':'');
            todo(b,!revisit&&i===unseen);
          });
          todo(moses,!revisit&&s.seen===3&&s.view!=='moses');
          status.textContent=s.view==='moses'?'':s.seen===3?'두 방향을 살폈어요.':s.seen===1?'먼지를 따라 뒤쪽 길도 살펴요.':s.seen===2?'앞쪽은 어디까지 갈 수 있을까요?':'그림을 옆으로 밀거나 양쪽을 짚어 봐요.';
          moses.hidden=s.seen!==3 || s.view==='moses';next.hidden=!revisit && s.view!=='moses';
        }
        controls.append(...knobs);footer.append(moses,next);coast();
      }else if(chapter===1 && tour){
        // 마른 길은 물벽 사이(1인칭)에서 직접 골라 걷는다. 여기서는 들어서기 전과 건너온 뒤만 보여 준다.
        const walk=tour.walk(), arrived=Boolean(walk && walk.ended) || s.distance===100;
        if(arrived && s.distance!==100){s.distance=100;saveProgress();}
        const trip=arrived?tour.arrive(walk):null;
        const reverse=button('건너온 바다 돌아보기',()=>{s.returned=true;saveProgress();cross();next.focus({preventScroll:true});},'rs-primary');
        const next=button('노랫소리를 따라가기',()=>turn(2),'rs-primary');
        const enter=button(walk && walk.started && !walk.ended?'바닷길 이어 걷기 · 건너편까지 '+walk.left+' m':'물벽 사이 길로 들어서기',
          ()=>exit(tour.enter),'rs-primary');
        const again=button('물벽 사이 길 다시 걷기',()=>exit(tour.enter));
        const hint=el('p',{class:'rs-tour-hint'},'『탐험대 이야기』 갈림길에서는 왼쪽 바위 그늘길과 오른쪽 트인 모랫길 가운데 하나를 세 친구가 골라요. 붉은 천이 팽팽해지면 옆바람이 와요.');
        function cross(){
          const i=!arrived?0:s.returned?3:2;
          const r=passageView(picture,stage,music,i,s.distance);
          story.replaceChildren(note(r));
          if(!arrived)story.append(hint);
          else if(trip && !s.returned)story.append(tripLines(trip));
          enter.hidden=arrived;reverse.hidden=!arrived||s.returned;next.hidden=!s.returned;
          again.hidden=!(arrived && s.finished && !s.returned);
          if(arrived)tour.note(s.returned?'노랫소리를 따라 건너편 물가로':'건너편에서 건너온 바다 돌아보기');
        }
        footer.append(enter,reverse,next,again);cross();
      }else if(chapter===1){
        // 별도 답사를 다시 열어도 본편의 위치나 완료 상태를 덮어쓰지 않는다.
        const tier=app.state.tier||'t2';
        const prior=sideTrip&&(app.state.seaWalkNotes?.[tier]||
          (app.state.redSea?.chapter===1?app.state.redSea:null));
        const resume=prior&&Number.isInteger(prior.distance)&&prior.distance>0&&prior.distance<100?
          button('지난 걸음부터 · '+prior.distance+'%',()=>{
            s.looked=(Number(prior.looked)||0)&3;s.together=(Number(prior.together)||0)&3;
            move(prior.distance);forward.control.focus({preventScroll:true});
          }):null;
        function remember(){
          if(!sideTrip)return;
          const all=app.state.seaWalkNotes;
          if(!all||typeof all!=='object'||Array.isArray(all))app.state.seaWalkNotes={};
          if(s.distance===100)delete app.state.seaWalkNotes[tier];
          else if(s.distance>0)app.state.seaWalkNotes[tier]={distance:s.distance,looked:s.looked||0,together:s.together||0};
          app.save();
        }
        const slider=el('input',{type:'range',class:'rs-range',min:'0',max:'100',step:'5','aria-label':'마른 길에서 나의 위치'});
        const walking=BO.redSeaPlay.walkingButton;
        const back=walking('뒤로 걷기',()=>manual(-5)),forward=walking('앞으로 걷기',()=>manual(5));
        const follow=button('친구 따라 걷기',()=>timer?pauseWalk():autoWalk());
        let timer=0;
        function pauseWalk(){
          clearTimeout(timer);timer=0;
          follow.textContent='친구 따라 걷기';follow.setAttribute('aria-pressed','false');
        }
        function autoWalk(){
          if(!picture.isConnected||document.hidden||s.returned){pauseWalk();return;}
          const moving=step(5);
          if(!moving||[35,70].includes(s.distance)){
            pauseWalk();
            if(moving)status.textContent='친구들이 기다려요. 함께 살필 곳을 그림에서 골라요.';
            return;
          }
          follow.textContent='잠깐 멈추기';follow.setAttribute('aria-pressed','true');
          timer=setTimeout(autoWalk,390);
        }
        function manual(delta){pauseWalk();return step(delta);}
        stopAction=()=>{back.stop();forward.stop();pauseWalk();};
        const reverse=button('건너온 바다 돌아보기',()=>{s.returned=true;saveProgress();cross();next.focus({preventScroll:true});},'rs-primary');
        const next=button('노랫소리를 따라가기',()=>turn(2),'rs-primary');
        const distanceLabel=el('span',{}), track=el('label',{class:'rs-track'},distanceLabel,slider);
        slider.addEventListener('input',()=>{pauseWalk();move(Number(slider.value));});
        const route=el('ol',{class:'rs-route','aria-label':'건너는 길'},['바람 부는 입구','물벽 사이','건너편'].map(t=>el('li',{},t)));
        const help=el('small',{class:'rs-walk-help'},'한 번 누르면 한 걸음, 길게 누르면 계속 걸어요.');
        const sightings=[['water','물벽 올려다보기',1],['ground','발밑 내려다보기',2]];
        const observation=el('div',{class:'rs-look',role:'group','aria-label':'휴의 관찰 수첩'});
        const tally=el('small',{class:'rs-sighting-count'});
        const lookButtons=sightings.map(([key,label,bit])=>button(label,()=>{
          pauseWalk();s.gaze=s.gaze===key?'ahead':key;
          s.looked=(s.looked||0)|bit;saveProgress();remember();cross();
          effect(key==='water'?'ripple':'sand');
          status.textContent=s.gaze==='ahead'?'다시 길을 봐요.':key==='water'?'휴와 물벽을 살폈어요.':'휴와 발밑을 살폈어요.';
        }));
        touchScene((x,y,dx)=>{
          if(s.returned)return;
          if(Math.abs(dx)>25)manual(dx<0?-10:10);
          else if(s.distance>=35&&s.distance<100&&(y<.36||y>.7))lookButtons[y<.36?0:1].click();
          else manual(x<.28?-5:5);
        });
        const signals=[['choeon','최온',35,0],['onwoo','온우',70,1]].map(([id,name,start,index])=>{
          const partner=name+(index?'와':'과');
          const call=button('',()=>{
            stopAction();s.gaze=sightings[index][0];
            s.looked=(s.looked||0)|sightings[index][2];
            s.together=(s.together||0)|(1<<index);saveProgress();remember();cross();
            effect('found');
            status.textContent='『탐험대 이야기』 '+partner+' '+(index?'발밑':'물벽')+'을 살피고 나란히 섰어요.';
          },'rs-companion');
          call.setAttribute('aria-label',partner+' 함께 보기');
          const face=el('i',{'aria-hidden':'true'});
          face.style.backgroundImage='url("'+app.pic(id+'-avatar','','').src+'")';
          call.append(face,el('span',{},partner+' 함께'));
          return {start,call};
        });
        const lens=journeyLens(effect,stopAction,t=>{
          s.gaze=t.gaze;
          if(t.gaze!=='ahead')s.looked=(s.looked||0)|(t.gaze==='water'?1:2);
          saveProgress();remember();cross();
          status.textContent='휴의 수첩에 남겼어요 · '+t.label;
        });
        observation.append(tally,...lookButtons,lens.button);
        let previous=-1;
        function cross(){
          const i=s.returned?3:s.distance===100?2:s.distance>=35?1:0;
          const r=passageView(picture,stage,music,i,s.distance);
          observation.hidden=i!==1;
          if(resume)resume.hidden=s.distance!==0;
          follow.disabled=s.distance===100;
          const waiting=signals.findIndex(({start},n)=>i===1&&s.distance>=start&&!(s.together&(1<<n)));
          signals.forEach(({call},n)=>{
            if(waiting===n){if(!picture.contains(call))picture.append(call);}
            else call.remove();
          });
          const look=i===1 && sightings.some(([key])=>key===s.gaze)?s.gaze:'ahead';
          picture.dataset.gaze=look;
          lookButtons.forEach((control,index)=>control.setAttribute('aria-pressed',String(look===sightings[index][0])));
          tally.textContent='휴의 관찰 수첩 · '+sightings.filter(([, ,bit])=>s.looked&bit).length+' / 2';
          const within=i===0?s.distance/35:i===1?(s.distance-35)/65:0;
          picture.style.setProperty('--rs-depth',String(1+.15*within));
          Array.from(route.children).forEach((mark,index)=>{
            if(index===Math.min(i,2))mark.setAttribute('aria-current','step');else mark.removeAttribute('aria-current');
          });
          if(i!==previous){story.replaceChildren(note(r));previous=i;}
          slider.value=String(s.distance); slider.setAttribute('aria-valuetext',s.distance===100?'건너편 도착':s.distance+'퍼센트 건넘');
          distanceLabel.textContent=s.distance===100?'건너편 도착':'건넌 길 '+s.distance+'%';
          back.control.disabled=s.distance===0;forward.control.disabled=s.distance===100;
          todo(forward.control,s.distance<100&&!s.returned);
          controls.hidden=s.returned;reverse.hidden=s.distance!==100||s.returned;next.hidden=!s.returned;
        }
        function move(value){
          const next=Math.max(0,Math.min(100,value));
          if(next===s.distance)return;
          const focused=document.activeElement===forward.control;
          s.distance=next;s.gaze='ahead';status.textContent='';saveProgress();remember();cross();
          if(next>=35&&next<100){
            waterSpray(picture,next);
            if(next===35||next===70)status.textContent=picture.querySelector('.rs-companion')?
              '그림에서 친구를 짚고 함께 살펴봐요.':'함께 걸어요. 사람들 곁에서 다른 모습도 찾아볼까요?';
          }
          if(next===100)status.textContent='건너편에 도착했어요!';
          if(focused && next===100)reverse.focus({preventScroll:true});
        }
        function step(delta){
          move(s.distance+delta);sound.hit('step');
          return s.distance>0 && s.distance<100;
        }
        controls.append(route,track,back.control,forward.control,follow,help,observation);
        if(resume)controls.append(resume);
        footer.append(reverse,next);cross();
      }else if(chapter===2){
        story.append(note(songView(picture,stage,music)));
        const done=button('홍해 탐험 일지 열기',()=>turn(3),'rs-primary');
        // 원정의 첫 방문에서는 소고를 한 번이라도 두드린 뒤에 일지가 열린다. 장단을 다 맞추지 않아도 된다.
        // 아이 흉내 25판 (12-17), 8~10세: 세 박 장단이 남은 동안 금빛은 다음에 칠 곳 하나 (red-sea-play.js)이고 일지 단추는 금빛을 거둔다.
        // 다 치면 일지 단추가 다시 금빛이다. 치는 동안 칠 곳이 움직이지 않도록(3차 시험 '타점 고정') 화면을 저절로 내리지 않는다.
        // 고치기 전에는 봇이 금빛 없이 '장단 들어 보기'·'느리게 듣기'와 두 칠 곳만 거듭 누르다 소고에서 멈췄다.
        const mark=()=>{if(tour)done.hidden=s.beat===0 && !s.finished;done.toggleAttribute('data-rs-later',young&&s.beat<3&&!s.finished);};
        const beatSave=()=>{saveProgress();mark();};
        stopAction=BO.redSeaPlay.drumGame({state:s,save:beatSave,sound,controls,status,footer,done,cue:young});
        mark();
      }else{
        illustrate('song','song');
        if(tour && tourFirst===undefined)tourFirst=tour.finish();
        story.append(el('h2',{},'바닷가에서 노래하기까지'));
        [views.rear,crossing[3],song].forEach((r,i)=>{
          const d=el('details',{name:'rs-memory'},el('summary',{},['무엇이 두려웠을까','백성은 어떻게 되었을까','왜 노래했을까'][i]),el('p',{},r[1]),app.refChip(r[2]));
          if(i===1 && s.looked){
            const observed=['물벽','마른 땅'].filter((word,index)=>s.looked&(1<<index));
            d.append(el('p',{class:'rs-journal-look'},'휴와 살핀 곳 · '+observed.join(' · ')));
            if(s.together)d.append(el('p',{},'나란히 걸은 친구 · '+['최온','온우'].filter((_,n)=>s.together&(1<<n)).join(' · ')));
          }
          d.addEventListener('toggle',()=>{
            if(d.open)illustrate(['rear','return','song'][i],['coast','return','song'][i],i===0?'rear':'');
          });
          d.open=i===2;story.append(d);
        });
        controls.append(button('홍해 다시 목격하기',()=>{tourFirst=undefined;s=fresh();if(!sideTrip)app.state.redSea=s;s.finished=true;turn(0);}));
        const personal=BO.redSeaPlay.songPage(sound,quiet);
        if(personal.has())controls.append(personal.entry);
        const lens=journeyLens(effect,quiet);
        if(lens.has())controls.append(lens.button);
        if(tour){
          const trip=tour.trip();
          if(trip)story.append(tripLines(trip));
          story.append(el('p',{class:'rs-tour-reward',id:'road-reward','data-first':String(tourFirst)},
            (tourFirst?'여정 기록 한 장을 얻었어요. ':'이 구간의 여정 기록은 이미 받았어요. ')+tour.progress()));
          footer.append(button('수르 광야로 떠나기',()=>exit(tour.next),'rs-primary'),button('원정 화면으로',()=>exit(leave)));
        }else footer.append(button('마라로 떠나기',()=>exit(app.openWilderness),'rs-primary'),button('광야 수첩으로 이어가기',()=>exit(onward)));
      }
      const photos=el('div',{class:'rs-photos'});
      const filmEntry=button('홍해 횡단 영상 보기',()=>film(),'rs-control rs-film-entry');
      function showPhotos(){
        const prints=app.redSeaFilmPlayer.album(index=>film(index));
        if(prints.childElementCount)photos.replaceChildren(el('b',{},'『탐험대 이야기』 휴의 행렬 사진'),prints);
      }
      function film(index){
        const current=filmEntry.closest('.rs-screen');
        quiet();music.setPaused(true);
        app.redSeaFilmPlayer.open(()=>{
          app.show(current);music.setPaused(false);
          if(chapter===3)showPhotos();
          filmEntry.focus({preventScroll:true});
        },music.button.dataset.muted==='true',index);
      }
      if(chapter===3){
        story.append(photos,BO.familyFilm.entry(()=>{
          quiet();music.setPaused(true);
          return {muted:music.button.dataset.muted==='true',leave(){music.setPaused(false);}};
        }));
        showPhotos();
      }
      footer.append(filmEntry);
      if(sideTrip)footer.append(button('보던 탐험으로 돌아가기',()=>exit(app.openRedSea)));
      app.show(el('main',{class:'screen rs-screen','data-young':young?'':null,on:{click:music.gesture,keydown:music.gesture,pointerup:music.gesture}},el('nav',{class:'rs-nav'},button(tour?'원정 화면':'탐험 입구',()=>exit(leave),'rs-link'),music.button,el('span',{},tag)),
        el('div',{class:chapter===0?'rs-scroll rs-coast':'rs-scroll rs-journey'},el('header',{class:'rs-heading'},el('p',{},['출애굽기 14:1–14','출애굽기 14:15–31','출애굽기 15:1–21','출애굽기 14–15장'][chapter]),heading),
          picture,companion,controls,status,story,footer)));
      if(focus) heading.focus({preventScroll:true});
      // 아이 흉내 27·44·46판 (12-17), 8~10세: 소고를 마치고 일지를 연 그때 금빛 나가는 단추('수르 광야로 떠나기'·'마라로 떠나기')가
      // 이야기 카드 아래 화면 밖이라, 봇은 보이는 '홍해 다시 목격하기'를 눌러 바다를 다시 건넜다 (46판 약 26초 되돌아감).
      // 그때만 금빛 단추를 화면 안으로 올린다 (아래 여백 14px, red-sea.css). 다시 켜서 연 일지와 11~13세·14~19세는 맨 위 그대로다.
      if(focus&&young&&chapter===3){
        const go=footer.querySelector('.rs-primary');
        requestAnimationFrame(()=>{
          if(go?.isConnected&&!document.querySelector('dialog[open]'))
            go.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
        });
      }
    }
    window.addEventListener('pagehide',quiet);
    window.addEventListener('blur',quiet);
    saveProgress();draw(false);
  }
  app.redSea={open,coastView,passageView,songView};
})();
