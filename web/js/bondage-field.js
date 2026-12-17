/* EX-00. 아이가 움직이는 것은 관찰경과 자기 수첩이다. 사건은 검토된 네 대목으로 진행한다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const spots={
    wall:{x:55,y:31,name:'짓고 있는 성'}, load:{x:31,y:73,name:'운반 중인 벽돌 바구니'},
    ramp:{x:77,y:56,name:'성으로 오르는 운반길'}, hands:{x:46,y:67,name:'서로 손을 잡은 백성'},
    mold:{x:31,y:78,name:'짚 섞인 흙과 나무틀'}, bricks:{x:79,y:74,name:'줄지어 놓인 흙벽돌'}
  };
  const views={
    yard:['국고성 건설 현장','쌓이고 있는 성벽과 무거운 벽돌 바구니를 나르는 일꾼들'],
    clay:['성 아래 벽돌 일터','작업대의 나무틀과 곁에 줄지어 놓인 흙벽돌'],
    cry:['여러 해 뒤, 백성이 부르짖은 때','일하던 사람들이 함께 앉아 서로를 부축하는 모습']
  };
  const actors=['choeon','choeon','hyu','hyu','onwoo'];
  const titles=['짓고 있는 성을 찾아보세요','성 아래, 무엇을 나르고 있을까요?','벽돌이 어디서 오는지 따라가세요','휴의 관찰경에 두 자리를 담으세요','온우와 부르짖음의 기록을 펼치세요'];
  const refs=['1:8','1:8','1:11','1:14','2:24'];
  // 받침이 있으면 '을', 없으면 '를'.
  const withObject=w=>{const c=w.charCodeAt(w.length-1)-0xac00;return w+(c>=0&&c<11172&&c%28?'을':'를');};
  const image=key=>BO.bondageImages?.[key]||'assets/bondage/'+key+'.webp';
  function button(text,click,cls){
    return el('button',{type:'button',class:cls||'by-secondary',on:{click}},text);
  }
  function openFieldScroll(range,verses,ref,onClose,reading){
    const previous=document.activeElement;
    const close=button('닫기',()=>dialog.close());
    const dialog=el('dialog',{class:'wf-dialog by-scroll','aria-label':'말씀 두루마리'},
      el('header',{},el('h2',{},'말씀 두루마리'),close));
    const edition=reading?.edition || BO.wildScripture.edition;
    const bookmarks=typeof reading?.bookmark==='function';
    const content=el('div',{class:'wf-dialog-body'},el('p',{class:'wf-edition'},edition+' · 출애굽기 '+range));
    const markers = new Map();
    if (bookmarks) {
      dialog.classList.add('xt-bookmarked-scroll');
      dialog.querySelector('header h2').append(el('small',{},reading.title));
      content.prepend(el('p',{class:'xt-ribbon-tip'},'다시 읽고 싶은 절 번호를 눌러 책갈피를 꽂아요.'));
    }
    for(const [verse,text] of Object.entries(verses)){
      let label = el('b',{},verse);
      if (bookmarks) {
        const number = verse.split(':')[1];
        label = button(number, () => {
          for (const [key, marker] of markers) marker.setAttribute('aria-pressed', String(key === verse));
          reading.bookmark(verse);
        }, 'xt-verse-ribbon');
        label.setAttribute('aria-label',number+'절에 책갈피 꽂기');
        label.setAttribute('aria-pressed',String(verse===ref));
        markers.set(verse,label);
      }
      content.append(el('p',{class:'wf-verse',tabindex:'-1','data-verse':verse},label,el('span',{},text)));
    }
    dialog.append(content);document.body.append(dialog);dialog.showModal();
    const selected=content.querySelector('[data-verse="'+ref+'"]');
    if (bookmarks) {
      // 첫 절은 위의 판본 안내와 함께, 이후 책갈피는 해당 절의 첫 줄부터 읽는다.
      selected.focus({preventScroll:true});
      if (selected!==content.querySelector('.wf-verse')) selected.scrollIntoView({block:'start'});
    } else selected.focus();
    dialog.addEventListener('close',()=>{
      dialog.remove();onClose?.();
      // 브라우저는 닫을 때 초점을 먼저 돌린다. 그 뒤 사용자가 옮긴 초점은 늦게 온 close에서 되돌리지 않는다.
      if(previous?.isConnected && document.activeElement===document.body)previous.focus({preventScroll:true});
    },{once:true});
  }
  app.openFieldScroll=openFieldScroll;
  function scroll(ref,onClose){
    openFieldScroll('1:8–14, 2:23–25',BO.bondageVerses,ref,onClose);
  }
  // 현장 놀이 expedition/play.js의 짚 → 반죽 → 틀 → 말림터를 관찰 수첩에 옮겼다.
  // 실제 일터에는 손대지 않는다. 옮긴 것은 이 장면의 탐험대 기록에만 남는다.
  const basket='<path d="M13 29 Q46 -13 79 29" fill="none" stroke="#864b25" stroke-width="5"/>'+
    '<path d="M8 26Q45 17 84 26L75 55Q46 65 17 55Z" fill="#c28643"/>'+
    '<path d="M15 36Q45 44 79 36 M18 46Q46 54 76 46 M24 30L30 56M38 33L40 59M54 33L52 59M68 30L63 57" stroke="#8e5527" fill="none" stroke-width="3"/>'+
    '<path d="M8 25Q46 37 84 25" stroke="#f8c570" stroke-width="6" fill="none"/>';
  const mud='<path d="M5 45Q5 34 18 30Q33 4 50 18Q69 14 76 33Q94 40 82 51Q48 65 8 51Z" fill="#ad6334"/>'+
    '<path d="M15 42Q22 40 26 32T44 24M52 26Q63 22 68 35" fill="none" stroke="#e6a964" stroke-width="4"/>';
  const straw='<path d="M17 41L34 38M41 23L52 37M53 49L68 44M29 48L40 54M61 32L70 38" stroke="#fce395" stroke-width="3"/>';
  const brick='<path d="M8 25L57 12L84 24L35 39Z" fill="#f0b261"/><path d="M8 25L35 39V57L8 43Z" fill="#ac5c31"/>'+
    '<path d="M35 39L84 24V41L35 57Z" fill="#d38343"/><path d="M31 23L40 26M44 31L55 27M56 19L63 22" stroke="#ffdf89"/>';
  const props={
    basket, mud, brick, mix:mud+straw, clay:basket+'<path d="M14 25Q18 16 30 18Q38 6 54 15Q69 12 78 24Q46 33 14 25Z" fill="#a65f36"/>',
    straw:'<path d="M5 29L77 8L74 15L88 13L82 21L88 29L16 58L18 49L7 49L12 42L3 38L12 34Z" fill="#e9ae39"/>'+
      '<path d="M16 37L68 17M20 43L77 22M25 49L72 31" stroke="#ffdf79" stroke-width="4"/><path d="M34 21Q44 29 44 46L55 42Q54 28 44 17Z" fill="#9c4c2b"/>',
    tray:'<path d="M4 28L58 9L88 26L34 50Z" fill="#dca56b"/><path d="M4 28L34 50L88 26V35L34 60L4 39Z" fill="#865230"/>',
    mold:'<path d="M3 27L58 8L89 24V39L34 61L3 42Z" fill="#824125"/><path d="M3 27L58 8L89 24L34 46Z" fill="#f5bd73"/>'+
      '<path d="M14 28L57 14L78 24L34 39Z" fill="#5e321c"/><path d="M22 31L57 19L70 27L34 39Z" fill="#ae7b4a"/>',
    press:'<path d="M14 50C3 30 24 19 38 24Q57 15 79 37Q94 53 65 56L29 58Q18 57 14 50Z" fill="#8f5334"/>'+
      '<path d="M49 2L39 15L22 19Q16 24 29 26L21 41Q21 48 28 43L37 33L30 45Q30 51 37 46L47 35L40 45Q41 50 47 46L57 35L51 43Q53 49 61 41L72 19L81 11L73 2" fill="#f1b079"/>'
  };
  props.loaded=basket+'<g transform="translate(12 -7) scale(.72)">'+brick+'</g>';
  props.stack='<g transform="translate(1 21) scale(.65)">'+brick+'</g><g transform="translate(33 25) scale(.65)">'+brick+'</g><g transform="translate(16 4) scale(.65)">'+brick+'</g>';
  function prop(name){
    return el('span',{class:'by-prop','aria-hidden':'true',html:'<svg viewBox="0 0 92 65" stroke="#64391f" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">'+props[name]+'</svg>'});
  }
  // 한 손 끌기, 두 번 누르기, 키보드가 모두 같은 놓기 판정을 사용한다.
  function transfer(items,targets,onSelect,onDrop){
    const sources=Array.isArray(items)?items:[items];
    let active=null;
    targets.forEach(node=>{
      app.tapAfterDrag(node);
      node.addEventListener('click',()=>active?active(node):onDrop(null));
    });
    sources.forEach(source=>bind(source));
    function bind(source){
      let drag=null,wasDrag=false;
      function reset(){
        drag=null;
        source.style.transform='';
        source.classList.remove('by-lifting');
        targets.forEach(node=>node.classList.remove('by-near'));
      }
      function choose(){
        sources.forEach(item=>item.setAttribute('aria-pressed',String(source===item)));
        active=drop;onSelect(source);
      }
      function drop(node){
        reset();active=null;source.setAttribute('aria-pressed','false');onDrop(node,source);
      }
      function hit(e){
        // 작은 화면의 인접한 두 칸 사이에서는 가까운 쪽을 고른다.
        let best,dist=11;
        targets.forEach(node=>{
          const r=node.getBoundingClientRect();
          const gap=Math.hypot(Math.max(0,r.left-e.clientX,e.clientX-r.right),Math.max(0,r.top-e.clientY,e.clientY-r.bottom));
          if(gap<dist){best=node;dist=gap;}
        });
        return best;
      }
      source.setAttribute('aria-pressed','false');
      app.tapAfterDrag(source);
      source.addEventListener('click',e=>{if(!e.detail||!wasDrag)choose();wasDrag=false;});
      source.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||drag)return;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY};wasDrag=false;
        source.setPointerCapture(e.pointerId);source.classList.add('by-lifting');
      });
      source.addEventListener('pointermove',e=>{
        if(drag?.id!==e.pointerId)return;
        const x=e.clientX-drag.x,y=e.clientY-drag.y;
        if(!wasDrag&&Math.hypot(x,y)<6)return;
        if(!wasDrag){wasDrag=true;choose();}
        source.style.transform='translate('+x+'px,'+y+'px)';
        const over=hit(e);
        targets.forEach(node=>node.classList.toggle('by-near',node===over));
      });
      source.addEventListener('pointerup',e=>{
        if(drag?.id!==e.pointerId)return;
        if(wasDrag)drop(hit(e));else reset();
      });
      for(const event of ['pointercancel','lostpointercapture'])source.addEventListener(event,e=>{
        if(drag?.id===e.pointerId){reset();if(active===drop)active=null;source.setAttribute('aria-pressed','false');}
      });
    }
  }
  function workbench(actions,play,again){
    const tier=app.state.tier;
    const helpers=['hyu','choeon','onwoo'].filter(id=>id!==app.state.char);
    const bench=el('section',{class:'by-work','aria-label':'탐험대의 벽돌 만들기'});
    const title=el('strong'),buddy=el('div',{class:'by-buddy'}),line=el('span',{role:'status'});
    const table=el('div',{class:'by-table'});
    const message=el('div',{class:'by-invite'},buddy,line);
    // 모형 벽돌을 다 놓은 바로 뒤에 나타나는 단추다. '함께 들기'처럼 드래그 직후의 한 번의 탭도 받는다 (고침 56).
    const replay=app.tapAfterDrag(button('다시 만들기',()=>{swap=!swap;step=0;turn=0;balance=0;store();draw(true);}));
    const count=el('b');
    bench.append(el('div',{class:'by-work-head'},title,count),table,message);
    let {step,turn}=actions.work();
    let balance=step>=5&&[1,2,3].includes(actions.work().balance)?actions.work().balance:0;
    const turns=tier==='t1'?1:tier==='t2'?2:3;
    function store(){actions.work({step,turn,balance});}
    // 큰 아이는 용도를 보고 다음 도구를 고른다. 다시 만들 때는 놓인 순서가 바뀐다.
    let swap=false;
    const choices=[
      ['basket','빈 바구니','흙을 넓게 펼 자리부터 찾아보자.','두 바구니 사이에 옮기면 흙을 펼 수 없어.'],
      ['mold','나무틀','짚을 어떤 재료와 섞어야 할까?','모양을 잡기 전에 재료를 섞어 보자.'],
      null,
      ['basket','바구니','흙의 네 모서리를 반듯하게 맞춰 보자.','반죽을 바로 담으면 모양이 흐트러져.'],
      ['tray','작업판','이제 벽돌을 옮길 차례야.','혼자 들기엔 무거워. 손잡이를 함께 잡자.'],
      ['mold','나무틀','어디에 함께 내려놓을까?','이미 모양을 잡았어. 이제 햇볕이 필요해.']
    ];
    // 두 손으로 수첩 속 모형을 든다. 기울기와 표정이 함께 움직이고 서두를 필요가 없다.
    function lift(name,react,focus){
      const partner=tier==='t1'?2:swap?1:3;
      const range=el('input',{type:'range',min:0,max:4,step:1,value:0,'aria-label':'내 손 높이'});
      const load=el('div',{class:'by-lift'},prop('loaded'));
      // 마지막 짐을 끌어 놓은 바로 뒤에 나타나는 단추다. 브라우저가 드래그 직후의 click을 생략해도
      // 한 번의 탭을 받게 다른 단추(바구니·고르기 칸)처럼 tapAfterDrag로 감싼다 (3차 field.js, 기계가 바쁠 때 첫 탭이 사라짐).
      const tryLift=app.tapAfterDrag(button('함께 들기',()=>{
        if(Number(range.value)!==partner){
          play('wood');show(true);range.focus({preventScroll:true});return;
        }
        balance=partner;store();play('cup');draw(true);again();
      }));
      const control=el('div',{class:'by-lift-control'},el('b',{},'내 손'),range,tryLift);
      const stand=el('div',{class:'by-stand'},el('span',{},'나'),load,el('span',{},name));
      table.replaceChildren(el('div',{class:'by-balance'},stand,control));
      function show(retry){
        const height=Number(range.value), delta=height-partner;
        load.style.transform='translateY('+((4-height-partner)*4)+'px) rotate('+(delta*4)+'deg)';
        range.setAttribute('aria-valuetext',height+'칸 · '+(delta===0?'같은 높이':delta<0?'친구보다 낮음':'친구보다 높음'));
        const tip=delta===0?'두 손이 나란해요. 이제 함께 들어요.':
          (retry||tier==='t1'?name+'의 손에 맞춰 내 손을 '+(delta<0?'높여요.':'낮춰요.'):
            '막대로 내 손 높이를 바꿔 모형이 기울지 않게 해요.');
        react(delta===0?'smile':retry?'surprised':'neutral',(retry?'짐이 기울었어요. ':'')+tip);
      }
      range.addEventListener('input',()=>show(false));show(false);
      if(focus){range.focus({preventScroll:true});bench.scrollIntoView({block:'nearest'});}
    }
    function draw(focus){
      const who=helpers[step<4?0:1],name=BO.content.chars[who].name;
      const left=step===2&&turn%2===1;
      const moves=[
        ['clay','흙바구니','tray','작업판','흙바구니를 작업판으로 옮겨요.'],
        ['straw','짚단','mud','흙더미','흙더미에 짚단을 섞어 봐요.'],
        ['mix','반죽','press',left?'왼쪽으로':'오른쪽으로','반죽을 '+(left?'왼쪽':'오른쪽')+'으로 밀어요. '+(turn+1)+' / '+turns],
        ['mix','이긴 흙','mold','나무틀',name+' 옆에서 틀을 채워요.'],
        ['brick','흙벽돌','basket','바구니',name+'의 바구니에 벽돌을 실어요.'],
        ['loaded','벽돌 짐','stack','말림터','친구와 함께 짐을 말림터에 놓아요.']
      ];
      function react(face,words){
        buddy.replaceChildren(BO.wildFeel.portrait(who,face));
        line.textContent=words;
      }
      title.textContent='탐험대 이야기 · 모형 벽돌';
      count.textContent=step<6?(step+1)+' / 6':'함께 완성';
      if(step===5&&!balance){
        table.classList.remove('by-choice','by-reverse');
        lift(name,react,focus);return;
      }
      if(step===6){
        table.replaceChildren(prop('brick'),replay);
        react('smile','두 자리를 관찰경에 담고 부르짖음의 기록을 펼쳐요.');
        if(focus)replay.focus({preventScroll:true});
        return;
      }
      const [item,label,to,place,words]=moves[step];
      const hand=el('button',{type:'button',class:'by-take'}),dest=el('button',{type:'button',class:'by-put'});
      hand.append(prop(item),el('b',{},label));dest.append(prop(to),el('b',{},place));
      hand.setAttribute('aria-label',label+' 잡기');dest.setAttribute('aria-label',place+' 놓기');
      table.classList.toggle('by-reverse',left);
      const choice=(tier==='t3'||tier==='t2'&&step===4)&&choices[step];
      const sign=step<2&&(actions.signs()&(1<<step));
      const task=choice?choice[2]:words;
      if(sign){
        hand.append(el('span',{class:'by-yard-badge','aria-hidden':'true'},'✓'));
        hand.setAttribute('aria-description','일터 장면에서 표시한 물건');
      }
      react(sign?'smile':'neutral',sign?'장면에서 표시한 '+(step?'짚이에요. ':'바구니예요. ')+task:task);
      const arrow=el('span',{class:'by-arrow','aria-hidden':'true'},left?'←':'→');
      table.replaceChildren(hand,arrow,dest);
      const targets=[dest];
      table.classList.toggle('by-choice',!!choice);
      if(choice){
        const other=el('button',{type:'button',class:'by-other','aria-label':choice[1]+' 놓기'},
          prop(choice[0]),el('b',{},choice[1]));
        if((step%2===0)!==swap)dest.before(other);else dest.after(other);
        targets.push(other);
      }else if(step>=3)dest.classList.add('by-held');
      transfer(hand,targets,()=>{
        play(step===1?'leaves':'scoop');
        react('smile',choice?choice[2]:step===3?name+' · 나무틀을 잡고 있을게!':step===2?words:place+' 쪽으로 옮겨요.');
      },node=>{
        if(!node){
          react('surprised',withObject(label)+' 끌어 놓거나 두 그림을 차례로 눌러요.');
          play('wood');return;
        }
        if(node!==dest){
          react('surprised',choice[3]);play('wood');
          hand.focus({preventScroll:true});return;
        }
        if(step!==2||++turn>=turns){step++;turn=0;}
        store();play(step===6?'found':step===2?'scoop':'cup');
        draw(true);again();
      });
      if(focus)hand.focus({preventScroll:true});
    }
    draw(false);
    return bench;
  }

  function create(sc,actions){
    const music=BO.sceneMusic.create(),sound=BO.wildFeel.audio();
    function play(effect){
      if(!closed&&!bookOpen&&!document.hidden&&music.button.dataset.muted!=='true'&&window.OnyouCampaign?.sound()!==false)sound.play(effect,'yard');
    }
    music.button.addEventListener('click',()=>{if(music.button.dataset.muted==='true')sound.stop();});
    const root=el('main',{class:'screen scene by-screen'});
    const leave=button('시간표로 돌아가기',actions.leave);
    const nav=el('nav',{class:'by-nav','aria-label':'현장 탐사'},leave,music.button);
    const area=el('div',{class:'by-area'});root.append(nav,area);
    let hintTimer,level=0,hintIndex=0,thresholds=[],target,thought,crew,tip,bookOpen=false,closed=false,closeStory;
    function pauseHints(){clearTimeout(hintTimer);}
    function showHint(){
      if(!thought)return;
      thought.hidden=level===0;thought.textContent=level?tip:'';
      crew.classList.toggle('by-signal',level>=2);
      root.querySelectorAll('.by-guide').forEach(node=>node.classList.remove('by-guide'));
      if(level===3&&target)target.classList.add('by-guide');
    }
    function scheduleHint(){
      pauseHints();
      if(closed||bookOpen||document.hidden||hintIndex>=thresholds.length||level>=3)return;
      const last=hintIndex?thresholds[hintIndex-1]:0;
      hintTimer=setTimeout(()=>{hintIndex++;level=Math.min(3,level+1);showHint();scheduleHint();},(thresholds[hintIndex]-last)*1000);
    }
    function resetHint(){hintIndex=0;level=0;showHint();scheduleHint();}
    function manual(){pauseHints();level=Math.min(3,level+1);showHint();scheduleHint();}
    function openBook(ref){
      bookOpen=true;pauseHints();app.stopReading();sound.stop();music.setPaused(true);
      scroll(ref,()=>{bookOpen=false;if(!closed){music.setPaused(false);scheduleHint();}});
    }
    function mute(e){if(e.detail===false)sound.stop();}
    window.addEventListener('onyou-soundchange',mute);
    function blur(){pauseHints();sound.stop();app.stopReading();}
    function resume(){if(!document.hidden)scheduleHint();}
    function visibility(){if(document.hidden)blur();else resume();}
    window.addEventListener('blur',blur);window.addEventListener('focus',resume);
    document.addEventListener('visibilitychange',visibility);
    for(const type of ['pointerdown','keydown','click'])root.addEventListener(type,music.gesture);
    function close(){
      closed=true;pauseHints();app.stopReading();music.close();sound.stop();
      closeStory?.();
      window.removeEventListener('onyou-soundchange',mute);
      window.removeEventListener('blur',blur);window.removeEventListener('focus',resume);
      document.removeEventListener('visibilitychange',visibility);
    }
    function render(i,mask,review){
      closeStory?.();closeStory=null;
      const stage=i+1, comparing=i===2, past=i===3&&review;
      const key=past||comparing?'clay':i===3?'cry':'yard';
      const beat=sc.beats[past?2:i], actor=BO.content.chars[actors[stage]];
      music.setCue(key==='cry'?'bondage-cry':'bondage-yard',.12);
      const picture=el('img',{src:image(key),alt:views[key][1],draggable:'false'});
      const board=el('div',{class:'by-picture'},picture);
      const label=el('div',{class:'by-location'},el('span',{},'출애굽기 · '+(beat?beat.ref.slice(2):'1:8–14')),el('b',{},views[key][0]));
      const captionSpot=el('span',{class:'by-lens-note',role:'status'});
      board.append(captionSpot);
      // 그림의 실제 일꾼·짐·작업대를 눌러도 탐험대 관찰경이 반응한다.
      picture.addEventListener('click',e=>{
        const r=board.getBoundingClientRect();
        const x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height;
        let place;
        if(key==='yard')place=y<42&&x>24?'wall':x>62&&y<72?'ramp':x<54&&y>48?'load':null;
        if(key==='clay')place=y>61?(x<49?'mold':'bricks'):null;
        if(key==='cry'&&y>40&&x>21&&x<74)place='hands';
        const match=place&&board.querySelector('[data-spot="'+place+'"]:not([hidden])');
        if(match){match.click();return;}
        const detail=key==='yard'&&x>73&&y>=72?'길가의 짚더미':key==='clay'&&y>39&&y<=61?'짐을 옮기는 사람들':null;
        captionSpot.textContent=place&&key!=='clay'?spots[place].name:detail||tip;
        if(target?.classList.contains('by-pin'))target.classList.add('by-guide');
        play('tap');
      });
      const scene=el('section',{class:'by-scene','aria-label':'현장 풍경'},label,board);
      if(i<2&&BO.brickyardStory)closeStory=BO.brickyardStory.entry({
        scene,board,stage:i,marks:actions.signs(),update:actions.signs,
        muted:()=>music.button.dataset.muted==='true'||window.OnyouCampaign?.sound()===false,
        hold(on){
          if(closed)return;
          bookOpen=on;
          if(on){pauseHints();app.stopReading();sound.stop();}
          music.setPaused(on);
          if(!on)scheduleHint();
        }
      });
      const desk=el('section',{class:'by-desk'});
      const head=el('h2',{tabindex:'-1'},titles[stage]);
      crew=el('div',{class:'by-crew'},app.pic(actors[stage]+'-avatar','',''),el('span',{},'『탐험대 이야기』 '+actor.name));
      thought=el('p',{class:'by-thought',role:'status',hidden:true});
      desk.append(crew,head,thought);
      const log=el('div',{class:'by-account'});
      let sync=null;
      // 동시10-05: 8~10세는 벽돌 일터 대목 글에서 두 가지 일을 찾아야 그림의 같은 자리가 열린다.
      const fw=comparing&&!past&&beat.find?.[app.state.tier]||null;
      const got=fw?(actions.words(i)||[]):[];
      let finder=null,caption=null;
      if(beat){
        const text=app.tx(beat.text),status=el('p',{role:'status',hidden:true});
        if(fw&&got.length<fw.words.length){
          finder=app.findText(text,fw,got,(k,complete)=>{
            if(!got.includes(k))got.push(k);
            actions.word(i,k,complete);play('shutter');sync&&sync();resetHint();
            const said=root.querySelector('.by-status');if(said)said.textContent='그림에 생긴 표식을 눌러 같은 자리를 확인해 보세요.';
          },()=>{
            if(!caption?.isConnected)return;
            const done=app.foundText(text,fw);done.classList.add('by-caption');caption.replaceWith(caption=done);
          });
          caption=finder.node;caption.classList.add('by-caption');
          scene.append(caption,finder.note);
        }else{
          caption=fw?app.foundText(text,fw):el('p',{class:'narr'},text);
          caption.classList.add('by-caption');scene.append(caption);
        }
        if(app.state.tier==='t1'&&app.canReadAloud){
          log.append(app.readButton(finder?text+' '+fw.prompt:text,status,speaking=>music.setPaused(bookOpen||speaking)),status);
        }
        if(beat.say){
          const who=BO.content.chars[beat.say.who];
          log.append(el('p',{class:'by-say'},el('b',{},'『탐험대 이야기』 '+who.name+' '),beat.say.text));
        }
      }
      log.append(button('말씀 두루마리 · 출 '+refs[past?3:stage],()=>openBook(refs[past?3:stage]),'by-verse'));
      const commands=el('div',{class:'sheet-foot by-commands'});
      const status=el('p',{class:'by-status',role:'status'});
      const primary=(name,fn)=>button(name,fn,'btn onpaper by-primary');
      function action(){play('found');actions.next();}
      function pin(id,fn){
        const spot=spots[id],node=app.tapAfterDrag(button('',fn,'by-pin'));
        node.setAttribute('aria-label',spot.name+' 살펴보기');node.dataset.spot=id;
        node.style.left=spot.x+'%';node.style.top=spot.y+'%';
        board.append(node);return node;
      }
      if(i<2){
        const id=i===-1?'wall':'load';
        if(i===1){
          target=pin('ramp',action);commands.append(primary('벽돌 일터로 가까이 가기',action));
          tip='짐을 살폈다면 성 아래 벽돌 일터로 가 보세요.';
        }else{
          target=pin(id,action);commands.append(primary(i===-1?'둘러보기':'짐을 나르는 사람 살피기',action));
          tip=spots[id].name+'에 있는 둥근 표식을 눌러 보세요.';
        }
      }else if(comparing){
        const keys=['mold','bricks'];
        const bench=workbench(actions,play,resetHint);
        scene.append(bench);
        const notes=el('div',{class:'by-prints','aria-label':'휴의 비교 관찰지'});
        // 모형 벽돌을 끌어 놓은 바로 뒤에 누를 수 있는 관찰지 두 칸과 다음 단추도 드래그 직후의 한 번의 탭을 받는다 (고침 56).
        const advance=app.tapAfterDrag(primary('부르짖음의 기록으로',action));
        const cells=[], pins=[];
        // 찾을 말이 있으면 그 말을 찾은 자리만 그림에 열린다. 예전 저장의 기록도 열린 자리만 센다.
        const open=k=>!fw||got.includes(k);
        const seen=()=>keys.reduce((m,_,k)=>open(k)?m|(mask&(1<<k)):m,0);
        function pick(k){
          if(!open(k))return;
          if(!(mask&(1<<k))){mask|=1<<k;actions.mark(mask);play(seen()===3?'found':'shutter');}
          status.textContent=seen()===3?'두 자리를 나란히 기록했어요.':spots[keys[k]].name+' 기록을 남겼어요.';
          sync();resetHint();
        }
        sync=function(){
          bench.hidden=!!fw&&got.length<fw.words.length;
          const now=seen();
          keys.forEach((key,k)=>{
            const on=!!(now&(1<<k)),ready=open(k);
            cells[k].setAttribute('aria-pressed',String(on));pins[k].setAttribute('aria-pressed',String(on));
            pins[k].hidden=!ready;cells[k].disabled=!ready;cells[k].classList.toggle('by-locked',!ready);
            cells[k].querySelector('b').textContent=ready?(on?'기록함 · ':'')+spots[key].name:'글에서 찾을 일 '+(k+1);
            const tag=pins[k].querySelector('.by-tag');
            if(fw&&ready&&!tag)pins[k].append(el('span',{class:'by-tag','aria-hidden':'true'},fw.words[k]));
          });
          const next=keys.findIndex((_,k)=>open(k)&&!(now&(1<<k)));
          advance.disabled=now!==3;
          target=now===3?advance:next>=0?pins[next]:null;
          tip=now===3?'두 기록 아래의 단추로 다음 현장을 열어 보세요.':next>=0?withObject(spots[keys[next]].name)+' 그림에서 찾거나 해당 관찰창을 눌러 보세요.':'그림 아래 글을 천천히 다시 읽어 보세요.';
        };
        keys.forEach((id,k)=>{
          pins.push(pin(id,()=>pick(k)));
          const sample=el('span',{class:'by-sample','aria-hidden':'true'});
          sample.style.backgroundImage='url("'+image(key)+'")';
          sample.style.backgroundPosition=spots[id].x+'% '+spots[id].y+'%';
          const cell=app.tapAfterDrag(button('',()=>pick(k),'by-print'));cell.append(sample,el('b'));
          cells.push(cell);notes.append(cell);
        });
        let start=null;
        board.addEventListener('pointerdown',e=>{
          const id=e.target.closest('.by-pin')?.dataset.spot;
          if(!id||e.button!==0||!e.isPrimary)return;
          start={pointer:e.pointerId,id};e.target.closest('.by-pin').setPointerCapture(e.pointerId);
        });
        board.addEventListener('pointerup',e=>{
          if(start?.pointer!==e.pointerId)return;
          const end=document.elementFromPoint(e.clientX,e.clientY)?.closest('.by-pin')?.dataset.spot;
          if(end&&end!==start.id){pick(keys.indexOf(start.id));pick(keys.indexOf(end));}
          start=null;
        });
        board.addEventListener('pointercancel',()=>{start=null;});
        if(finder)desk.append(app.findAsk(fw));
        desk.append(notes);commands.append(advance);sync();
      }else{
        const toggle=button(past?'백성이 부르짖은 때로 돌아가기':'앞서 본 벽돌 일터',()=>{
          actions.review(!past);render(i,mask,!past);
        });
        const work=actions.work();
        if(work.step===6){
          const record=el('details',{class:'by-model'},
            el('summary',{class:'by-made'},prop('brick'),'탐험대 기록 · 친구와 만든 모형 벽돌'),
            el('p',{},work.balance?'친구와 손 높이를 '+work.balance+'칸에 맞춰 모형을 날랐어요.':'친구와 모형을 날랐어요.'),
            el('p',{},'출 1:14 · 앞서 살핀 일터의 기록과 견줘요.'));
          const strip=el('div',{class:'by-recap'});
          for(const id of ['mold','bricks']){
            const spot=spots[id],print=el('span',{class:'by-sample','aria-hidden':'true'});
            print.style.backgroundImage='url("'+image('clay')+'")';
            print.style.backgroundPosition=spot.x+'% '+spot.y+'%';
            strip.append(el('div',{},print,spot.name));
          }
          record.append(strip);scene.append(record);
          record.addEventListener('toggle',()=>{if(record.open)record.scrollIntoView({block:'nearest'});});
        }else if(work.step>0){
          scene.append(button('모형 만들기 이어가기 · '+(work.step+1)+' / 6',()=>{
            actions.prev();
            const here=root.querySelector('.by-work');
            here?.scrollIntoView({block:'center'});here?.querySelector('input,button')?.focus({preventScroll:true});
          }));
        }
        scene.append(toggle);
        if(!past)pin('hands',()=>openBook('2:23'));
        target=button(past?'일터의 원문 · 출 1:14':'하나님이 들으신 일 · 출 2:24',()=>openBook(past?'1:14':'2:24'),'by-seal');
        desk.append(target);commands.append(primary('다음으로 가는 관문',actions.next));
        tip='기록의 인장을 눌러 장절을 펼쳐 보세요.';
      }
      desk.append(status,commands);
      const aides=el('div',{class:'by-aides'},finder?app.findClue(()=>{finder.help();manual();}):button('동료에게 묻기',manual));
      if(i>=0)aides.append(button('이전',actions.prev));
      desk.append(aides,log);area.replaceChildren(scene,desk);
      if(!root.isConnected)app.show(root);
      area.scrollTop=0;
      thresholds=BO.wildField.hintModes[['t1','t2','t3'].indexOf(app.state.tier)].seconds;
      resetHint();
      if(stage>0)head.focus({preventScroll:true});
    }
    return {render,close};
  }
  BO.bondageField={create,scroll,transfer};
})();
