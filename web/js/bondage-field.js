/* EX-00. 아이가 움직이는 것은 관찰경과 자기 수첩이다. 사건은 검토된 네 대목으로 진행한다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const spots={
    wall:{x:55,y:31,name:'짓고 있는 성'}, load:{x:31,y:73,name:'운반 중인 벽돌 바구니'},
    ramp:{x:77,y:56,name:'성으로 오르는 운반길'}, hands:{x:46,y:67,name:'서로 손을 잡은 백성'},
    mold:{x:31,y:78,name:'짚 섞인 흙과 나무틀'}, bricks:{x:79,y:74,name:'줄지어 놓인 벽돌'}
  };
  const views={
    yard:['국고성 건설 현장','쌓이고 있는 성벽과 무거운 벽돌 바구니를 나르는 일꾼들'],
    clay:['성 아래 벽돌 일터','작업대의 나무틀과 곁에 줄지어 놓인 흙벽돌'],
    cry:['여러 해 뒤, 백성이 부르짖은 때','일하던 사람들이 함께 앉아 서로를 부축하는 모습']
  };
  const actors=['choeon','choeon','hyu','hyu','onwoo'];
  const titles=['짓고 있는 성을 찾아보세요','성 아래, 무엇을 나르고 있을까요?','벽돌이 어디서 오는지 따라가세요','휴의 관찰경에 두 자리를 담으세요','온우와 부르짖음의 기록을 펼치세요'];
  const refs=['1:8','1:8','1:11','1:14','2:24'];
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
    dialog.addEventListener('close',()=>{dialog.remove();onClose?.();if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
  }
  app.openFieldScroll=openFieldScroll;
  function scroll(ref,onClose){
    openFieldScroll('1:8–14, 2:23–25',BO.bondageVerses,ref,onClose);
  }
  function create(sc,actions){
    const music=BO.sceneMusic.create(),sound=BO.wildFeel.audio();
    const root=el('main',{class:'screen scene by-screen'});
    const leave=button('시간표로 돌아가기',actions.leave);
    const nav=el('nav',{class:'by-nav','aria-label':'현장 탐사'},leave,music.button);
    const area=el('div',{class:'by-area'});root.append(nav,area);
    let hintTimer,level=0,hintIndex=0,thresholds=[],target,thought,crew,tip,bookOpen=false,closed=false;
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
    function blur(){pauseHints();sound.stop();app.stopReading();}
    function resume(){if(!document.hidden)scheduleHint();}
    function visibility(){if(document.hidden)blur();else resume();}
    window.addEventListener('blur',blur);window.addEventListener('focus',resume);
    document.addEventListener('visibilitychange',visibility);
    for(const type of ['pointerdown','keydown','click'])root.addEventListener(type,music.gesture);
    function close(){
      closed=true;pauseHints();app.stopReading();music.close();sound.stop();
      window.removeEventListener('blur',blur);window.removeEventListener('focus',resume);
      document.removeEventListener('visibilitychange',visibility);
    }
    function render(i,mask,review){
      const stage=i+1, comparing=i===2, past=i===3&&review;
      const key=past||comparing?'clay':i===3?'cry':'yard';
      const beat=sc.beats[past?2:i], actor=BO.content.chars[actors[stage]];
      /* 8~10세 1:13-14: 글에서 두 가지 일을 찾아야 그 말과 같은 그림 자리가 나타난다 (content.js EX-00 find, 동시10-05). */
      const fw=beat&&app.findFor(beat), saved=comparing&&fw?actions.words(i):true, finding=saved!==true;
      const got=new Set(saved===true?(fw?fw.words.map((_,k)=>k):[]):saved);
      const allFound=()=>!fw||got.size===fw.words.length;
      let finder=null,sayNode=null,refresh=null,ask=null;
      music.setCue(key==='cry'?'bondage-cry':'bondage-yard',.12);
      const picture=el('img',{src:image(key),alt:views[key][1],draggable:'false'});
      const board=el('div',{class:'by-picture'},picture);
      const label=el('div',{class:'by-location'},el('span',{},'출애굽기 · '+(beat?beat.ref.slice(2):'1:8–14')),el('b',{},views[key][0]));
      const scene=el('section',{class:'by-scene','aria-label':'현장 풍경'},label,board);
      const desk=el('section',{class:'by-desk'});
      const head=el('h2',{tabindex:'-1'},titles[stage]);
      crew=el('div',{class:'by-crew'},app.pic(actors[stage]+'-avatar','',''),el('span',{},'『탐험대 이야기』 '+actor.name));
      thought=el('p',{class:'by-thought',role:'status',hidden:true});
      desk.append(crew,head,thought);
      const log=el('div',{class:'by-account'});
      const verse=button('말씀 두루마리 · 출 '+refs[past?3:stage],()=>openBook(refs[past?3:stage]),'by-verse');
      if(beat){
        const text=app.tx(beat.text),status=el('p',{role:'status',hidden:true});
        if(beat.say){
          const who=BO.content.chars[beat.say.who];
          sayNode=el('p',{class:'by-say'},el('b',{},'『탐험대 이야기』 '+who.name+' '),beat.say.text);
        }
        if(finding){
          /* 휴가 묻는 말은 읽는 말풍선이다. 눌러도 아무것도 열리지 않는다. 찾은 말마다 그림의 같은 자리가 나타난다. */
          ask=el('p',{class:'by-ask'},fw.prompt);crew.after(ask);
          finder=app.findText(text,fw,[...got],(k)=>{got.add(k);actions.found(i,k,allFound());refresh?.();},()=>{
            if(!finder.node.isConnected)return;
            const marked=app.foundText(text,fw);marked.classList.add('by-caption');
            finder.node.replaceWith(marked);ask.remove();verse.before(sayNode||'');refresh?.();
          });
          finder.node.classList.add('by-caption');
          scene.append(finder.node,finder.note);
        }else{
          const caption=fw?app.foundText(text,fw):el('p',{class:'narr'},text);
          caption.classList.add('by-caption');scene.append(caption);
        }
        if(app.state.tier==='t1'&&app.canReadAloud){
          log.append(app.readButton(finding?text+' '+fw.prompt:text,status,speaking=>music.setPaused(bookOpen||speaking)),status);
        }
        if(sayNode&&!finding)log.append(sayNode);
      }
      log.append(verse);
      const commands=el('div',{class:'sheet-foot by-commands'});
      const status=el('p',{class:'by-status',role:'status'});
      const primary=(name,fn)=>button(name,fn,'btn onpaper by-primary');
      function action(){sound.play('found','yard');actions.next();}
      function pin(id,fn){
        const spot=spots[id],node=button('',fn,'by-pin');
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
        const notes=el('div',{class:'by-prints','aria-label':'휴의 비교 관찰지'});
        const advance=primary('부르짖음의 기록으로',action);
        const cells=[], pins=[], tags=[];
        /* 글에서 찾기가 있으면 찾은 말의 자리만 열린다. 찾지 않은 자리의 지난 기록은 쓰지 않는다. */
        const wordOf=k=>fw?fw.spots.indexOf(keys[k]):-1;
        const open=k=>wordOf(k)<0||got.has(wordOf(k));
        keys.forEach((_,k)=>{if(!open(k))mask&=~(1<<k);});
        function pick(k){
          if(!open(k))return;
          if(!(mask&(1<<k))){mask|=1<<k;actions.mark(mask);sound.play(mask===3?'found':'shutter','yard');}
          status.textContent=mask===3?'두 자리를 나란히 기록했어요.':spots[keys[k]].name+' 기록을 남겼어요.';
          sync();resetHint();
        }
        function sync(){
          keys.forEach((key,k)=>{
            const on=!!(mask&(1<<k)),shown=open(k),w=wordOf(k);
            cells[k].setAttribute('aria-pressed',String(on));pins[k].setAttribute('aria-pressed',String(on));
            pins[k].hidden=!shown;if(tags[k])tags[k].hidden=!shown;
            cells[k].disabled=!shown;
            cells[k].querySelector('small').textContent=w>=0&&shown?fw.words[w]:'';
            cells[k].querySelector('b').textContent=shown?(on?'기록함 · ':'')+spots[key].name:'글에서 찾으면 열려요';
          });
          const todo=keys.findIndex((_,k)=>open(k)&&!(mask&(1<<k)));
          advance.disabled=mask!==3||!allFound();
          if(todo>=0){target=pins[todo];tip=spots[keys[todo]].name+'을 그림에서 찾거나 해당 관찰창을 눌러 보세요.';}
          else if(!allFound()){target=null;tip='휴의 물음에 맞는 말을 글에서 찾아 눌러 보세요.';}
          else{target=advance;tip='두 기록 아래의 단추로 다음 현장을 열어 보세요.';}
        }
        refresh=()=>{sync();resetHint();};
        keys.forEach((id,k)=>{
          pins.push(pin(id,()=>pick(k)));
          if(wordOf(k)>=0){
            const tag=el('span',{class:'by-pin-word','aria-hidden':'true'},fw.words[wordOf(k)]);
            tag.style.left=spots[id].x+'%';tag.style.top=spots[id].y+'%';board.append(tag);tags[k]=tag;
          }
          const sample=el('span',{class:'by-sample','aria-hidden':'true'});
          sample.style.backgroundImage='url("'+image(key)+'")';
          sample.style.backgroundPosition=spots[id].x+'% '+spots[id].y+'%';
          const cell=button('',()=>pick(k),'by-print');cell.append(sample,el('small'),el('b'));
          cells.push(cell);notes.append(cell);
        });
        let start=null;
        board.addEventListener('pointerdown',e=>{
          const id=e.target.closest('.by-pin')?.dataset.spot;
          if(!id||e.button!==0||!e.isPrimary)return;
          start={pointer:e.pointerId,id};e.target.setPointerCapture(e.pointerId);
        });
        board.addEventListener('pointerup',e=>{
          if(start?.pointer!==e.pointerId)return;
          const end=document.elementFromPoint(e.clientX,e.clientY)?.closest('.by-pin')?.dataset.spot;
          if(end&&end!==start.id){pick(keys.indexOf(start.id));pick(keys.indexOf(end));}
          start=null;
        });
        board.addEventListener('pointercancel',()=>{start=null;});
        desk.append(notes);commands.append(advance);sync();
      }else{
        const toggle=button(past?'백성이 부르짖은 때로 돌아가기':'앞서 본 벽돌 일터',()=>{
          actions.review(!past);render(i,mask,!past);
        });
        scene.append(toggle);
        if(!past)pin('hands',()=>openBook('2:23'));
        target=button(past?'일터의 원문 · 출 1:14':'하나님이 들으신 일 · 출 2:24',()=>openBook(past?'1:14':'2:24'),'by-seal');
        desk.append(target);commands.append(primary('다음으로 가는 관문',actions.next));
        tip='기록의 인장을 눌러 장절을 펼쳐 보세요.';
      }
      desk.append(status,commands);
      /* 글에서 찾는 동안 '동료에게 묻기'는 단서를 청하는 단추다: 읽을 문장을 먼저 보여 주고, 읽을 틈이 지난 뒤 다시 청하면 말이 반짝인다. */
      const aides=el('div',{class:'by-aides'},button('동료에게 묻기',()=>finder&&!allFound()?finder.help():manual()));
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
  BO.bondageField={create,scroll};
})();
