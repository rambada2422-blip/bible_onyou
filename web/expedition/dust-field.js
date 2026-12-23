// Mission 08. All clues, optics and equipment belong to the travellers.
(() => {
  'use strict';
  const by=id=>document.getElementById(id);
  const field=by('dustField'),panel=by('dustPanel'),c=window.BO.dustManuscript;
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const places={
    soil:{x:0,z:-.8,label:'흙마당'},bench:{x:-3,z:2.5,label:'작업대'},
    pen:{x:-8,z:3.5,label:'우리 곁 전망'},worker:{x:2.8,z:1.5,label:'일꾼'},
    stairs:{x:5.2,z:-1.4,label:'돌계단'}
  };
  const steps=['intro','search','lens','found','film','reading','compare','worker','stairs','witness',
    'link','linked','divide','ending','bonus','reward','family','done'];
  const key=i=>'onyou.dust-yard.v1.'+i;
  const clips={
    arrive:'assets/audio/dust-court/arrive.mp3',found:'assets/audio/dust-court/found.mp3',
    arise:'assets/audio/dust-court/arise.mp3',compare:'assets/audio/dust-court/compare.mp3',
    ending:'assets/audio/dust-court/ending.mp3',family:'assets/audio/dust-court/family.mp3',
    link:'assets/audio/dust-court/mid-reading.mp3',divide:'assets/audio/dust-court/senior-reading.mp3',
    searchHints:['assets/audio/dust-court/h-search-1.mp3','assets/audio/dust-court/h-search-2.mp3','assets/audio/dust-court/h-search-3.mp3'],
    linkHints:['assets/audio/dust-court/h-link-1.mp3','assets/audio/dust-court/h-link-2.mp3','assets/audio/dust-court/h-link-3.mp3'],
    divideHints:['assets/audio/dust-court/h-divide-1.mp3','assets/audio/dust-court/h-divide-2.mp3','assets/audio/dust-court/h-divide-3.mp3']
  };
  // The king finishes turning at 5.50 seconds in the wordless courtyard scene.
  const witnessDuration=5.65;
  const limits=[{near:2.0,idle:20},{near:1.65,idle:25},{near:1.45,idle:30}];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function stored(id){try{return JSON.parse(localStorage.getItem(id));}catch(_){return null;}}
  function jpeg(value){return typeof value==='string'&&value.startsWith('data:image/jpeg;base64,');}
  function load(i){
    const s={step:'intro',x:-7,z:1.5,started:false,wick:false,lamp:false,overlook:false,
      kitReturned:false,placed:0,completed:false,bonus:false,photo:null};
    const d=stored(key(i));if(!d||typeof d!=='object')return s;
    if(steps.includes(d.step))s.step=d.step;
    else if(d.completed===true)s.step='family';
    for(const k of ['started','wick','lamp','overlook','kitReturned','completed','bonus','cited'])s[k]=d[k]===true;
    if(Number.isFinite(d.x))s.x=clamp(d.x,-9.6,9.6);
    if(Number.isFinite(d.z))s.z=clamp(d.z,-3,5);
    if(jpeg(d.photo))s.photo=d.photo;
    if(Number.isInteger(d.placed))s.placed=clamp(d.placed,0,2);
    return s;
  }
  let age=1,s=load(1),opts={},stage,loupe,active=false,frame=0,previous=0,time=0,saveTime=0;
  let audio=null,heading=0,crouch=false,stickId=null,dx=0,dz=0,near='',idle=0,hintIndex=0;
  let hintFlashed=false,hintUntil=0,noticeUntil=0,modalBack=null,witnessTime=0,saveFailed=false;
  let u=.33,v=.55,power=4,locked=false,gesture=null,stillTime=0;
  // 확대경 안에 이가 없을 때 세 번 헛짚으면 확대경이 이가 맴도는 자리로 0.8초 동안 미끄러져 가고 2배로 바뀐다 (12-17 아이 흉내 5판).
  let blindMisses=0,glide=null;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=by('dustLoupe'),stick=by('dustStick');
  // 읽지 못한 예전 기록은 원정 도우미가 따로 남긴 뒤에만 덮는다 (12-16 저장 점검 H6).
  function save(){try{if(window.OnyouCampaign&&!window.OnyouCampaign.keepBrokenBeforeWrite(key(age))){saveFailed=true;return;}localStorage.setItem(key(age),JSON.stringify(s));saveFailed=false;}catch(_){saveFailed=true;}}
  function stopVoice(){if(audio){audio.pause();audio=null;}}
  function voice(url){
    stopVoice();if(!url||!opts.sound)return;
    const clip=new Audio(url);audio=clip;clip.play().catch(()=>{});clip.onended=()=>{if(clip===audio)audio=null;};
  }
  function el(tag,words,cls){const n=document.createElement(tag);if(words)n.textContent=words;if(cls)n.className=cls;return n;}
  function btn(label,fn,primary=false){const b=el('button',label,primary?'primary':'');b.type='button';b.onclick=fn;return b;}
  function next(title,fn){const b=btn(title,fn,true);b.dataset.dustNext='';return b;}
  function advance(step,label='계속'){return next(label,()=>go(step));}
  function release(){dx=dz=0;stickId=null;stick.firstElementChild.style.transform='';}
  function renew(){idle=0;hintFlashed=false;by('dustBag').classList.remove('beckon');}
  function stopPanel(){panel.querySelectorAll('video').forEach(v=>v.pause());stopVoice();}
  function dismiss(){stopPanel();if(panel.open)panel.close();modalBack=null;release();renew();}
  function dialog(tag,title,body,buttons,back=pause){
    stopPanel();release();by('dustTag').textContent=tag;by('dustTitle').textContent=title;
    by('dustBody').replaceChildren(...body.map(n=>typeof n==='string'?el('p',n):n));
    by('dustChoices').replaceChildren(...buttons);modalBack=back;
    // 2차-03: 카드가 떠 있는 동안 뒤의 조이스틱과 큰 단추는 눌러도 아무 일이 없으므로 감춘다.
    field.dataset.panel='open';if(!panel.open)panel.showModal();panel.scrollTop=0;
  }
  panel.addEventListener('close',()=>{if(!panel.open)delete field.dataset.panel;});
  panel.addEventListener('cancel',e=>{e.preventDefault();(modalBack||pause)();});
  let pointed='';
  function note(text){by('dustNote').textContent=text;noticeUntil=time+4;}
  function caption(refs){return [...refs.map(n=>el('blockquote','출 8:'+n+'　'+c.verses['8:'+n])),el('p',credit,'credit')];}
  function words(refs){
    const d=el('details');d.append(el('summary','낱말 풀이'));
    for(const [word,span,meaning] of c.words){
      if(span.split(', ').some(v=>{const [a,b]=v.replace('8:','').split('–').map(Number);return refs.some(n=>n>=a&&n<=(b||a));})){
        d.append(el('p',word+' · '+span+'　'+meaning));
      }
    }
    return d;
  }
  function scroll(group){
    const refs=group==='link'?[18,19]:[19];
    const d=el('details');d.dataset.dustScroll=group;
    d.append(el('summary','온우의 두루마리 · 출 8:'+(group==='link'?'18–19':'19')));
    d.ontoggle=()=>{
      if(!d.open){stopVoice();return;}
      if(d.childElementCount===1)d.append(...caption(refs),words(refs),btn('본문 듣기',()=>voice(clips[group])));
    };
    return d;
  }
  function picture(src,alt,label){
    const figure=el('figure'),img=el('img');img.src=src;img.alt=alt;
    figure.append(img,el('figcaption',label));return figure;
  }
  function photograph(record=s){
    return record.photo?picture(record.photo,'휴가 흙마당에서 찍은 사진',c.photoCaption):
      picture(window.DustLoupe.representative(),'대표 관찰 그림','대표 관찰 그림');
  }
  function comparison(){
    const river=stored('bo_riverbank_v1');
    const tier=['young','middle','older'][age];
    const bank=(river?.tier===tier?river:river?.otherTiers?.[tier])?.photo?.image;
    const recent=stored('onyou.frog-court.v2.'+age)?.photos?.bowl;
    const bowl=jpeg(recent)?recent:stored('onyou.frog-court.v1.'+age)?.photos?.bowl;
    const row=el('div','','dust-photos');
    row.append(
      picture(jpeg(bank)?bank:'assets/palace-watch/jar.jpg',jpeg(bank)?'휴가 찍은 강기슭':'나일강 물과 물항아리',
        '첫째 재앙 · 출 7:20'+(jpeg(bank)?'':' · 대표 관찰 그림')),
      picture(jpeg(bowl)?bowl:'assets/palace-watch/frog-bank.jpg','둘째 재앙 현장 사진',
        '둘째 재앙 · 출 8:6'+(jpeg(bowl)?'':' · 대표 관찰 그림')));
    // 바로 전 현장의 사진도 직접 견준다. 선택 기록은 다음 수첩에만 붙는다.
    const page=el('section'),status=el('p',s.cited?'✓ 흙마당 사진을 붙였어요.':'흙에서 찾은 사진을 골라 보세요.');
    status.setAttribute('role','status');row.classList.add('dust-evidence');
    row.append(photograph());
    [...row.children].forEach((photo,i)=>{
      const select=btn('',()=>{
        if(i!==2){status.textContent='강과 물에서 시작한 기록이에요. 다른 사진도 살펴봐요.';return;}
        s.cited=true;save();select.setAttribute('aria-pressed','true');
        status.textContent='✓ 흙마당 사진을 붙였어요.';
      });
      select.setAttribute('aria-pressed',String(i===2&&s.cited===true));
      photo.replaceWith(select);select.append(photo.querySelector('img'),el('span',photo.textContent));
    });
    page.append(status,row);return page;
  }
  function hintGroup(){return ['worker','stairs'].includes(s.step)?s.step:['link','divide'].includes(s.step)?s.step:'search';}
  function sayHint(group,out){
    // 같은 녹음과 글을 묶어 계단으로 가는 길과 왕궁 수첩에서 각각 필요한 순서로 보여 준다.
    if(group==='worker'){out.textContent=stepGoal();renew();return;}
    const stairs=group==='stairs';
    if(stairs)group='link';
    const i=stairs?0:group==='link'?1+hintIndex%2:hintIndex%3;
    hintIndex++;out.textContent='『탐험대 이야기』 '+c.hints[group][i];
    voice(clips[group+'Hints'][i]);renew();
  }
  function bag(){
    pointed='';
    const group=hintGroup(),line=el('p');
    const buttons=[...(['worker','stairs'].includes(group)?[]:[btn('다음 단서',()=>sayHint(group,line))]),next('현장으로',()=>{dismiss();hintUntil=time+10;})];
    if(s.lamp)buttons.push(btn('등불로 수첩 읽기',nightBook));
    if(stage.mode==='map')buttons.push(BO.riverMap.friends({canvas:by('dustView'),dialog,dismiss,button:btn,
      observe:action,guide:()=>{hintUntil=time+10;},journal:quest,gear:s.lamp?'lamp':null}));
    dialog('『탐험대 이야기』 가방 속 샤론',group==='worker'?'일꾼 찾기':'다음 단서',[line],buttons,dismiss);sayHint(group,line);
  }
  function discoveries(){
    return s.overlook?[el('p','『탐험대 이야기』 우리 곁 전망 · 목자와 염소',s.step==='family'?'family-sighting':'')]:[];
  }
  // 수첩·작업대·전망·등불 창을 닫으면 지금 갈 곳 쪽 길을 6초 다시 보여 준다 (창이 열린 동안은 시계가 멈춘다).
  // 창을 닫으면 기다린 시간이 0으로 돌아가 샤론도 오지 않아, 11세 이상은 작업대 곁 '살피기'·'조립'과 수첩만
  // 거듭 열었다 (12-18 아이 흉내 65판, 개구리 현장 고침 64와 같은 방식, 고침 65).
  function aside(){pointed='';hintUntil=Math.max(hintUntil,time+6);}
  function nightBook(){
    aside();
    // The lamp illuminates only the travellers' own notebook.
    const page=el('section','','dust-lamp-page');
    page.append(el('p',c.lamp),...(s.photo?[photograph()]:[el('p',c.question)]),...discoveries());
    dialog('기름 등불','밤에 읽는 수첩',[page],[next('현장으로',dismiss)],dismiss);
  }
  function stepGoal(){
    if(['search','lens'].includes(s.step))return c.goals[0];
    if(s.step==='link')return c.goals[1];
    if(s.step==='divide')return c.goals[2];
    return ({worker:'일꾼의 손짓 살피기',stairs:'높은 돌계단으로 가기',witness:'현장 관찰'})[s.step]||'현장 수첩';
  }
  function go(step){
    if(step!==s.step){renew();pointed='';hintIndex=0;noticeUntil=0;by('dustNote').textContent='';}
    s.step=step;if(step==='reward')s.completed=true;save();
    if(s.completed)window.OnyouCampaign?.complete('gnats',age);
    show();
  }
  const observation=BO.quayControls.observation('dust',witnessDuration,()=>{
    witnessTime=0;observation.begin(0);render(0);
  });
  function show(){
    field.dataset.stage=s.step;by('dustGoal').textContent=stepGoal();
    window.OnyouCampaign?.note('gnats',s.completed?'':stepGoal(),age);
    by('dustHud').hidden=s.step==='lens';by('dustLens').hidden=s.step!=='lens';
    by('dustAct').disabled=false;
    const child=age===0;
    switch(s.step){
      case 'intro':
        dialog('셋째 재앙 · 출애굽기 8장',c.title,[child?c.arrival:c.olderArrival],[advance('search','현장으로')]);
        if(child)voice(clips.arrive);break;
      case 'search':case 'worker':case 'stairs':case 'done':dismiss();break;
      case 'lens':
        dismiss();gesture=null;locked=false;u=.33;v=.55;power=4;blindMisses=0;glide=null;resetOptics();by('dustCue').textContent=dragCue;
        by('dustShutter').disabled=true;loupe.resize();drawLoupe();break;
      case 'found':case 'film':case 'reading':
        // 2차-03: 사진 뒤 넘김을 줄인다. 8:16–17 장면과 말씀은 '다시 보기'로 따로 본다.
        if(s.step!=='found'){go('found');break;}
        // 2차-03 (별도 검증 E·F): 본 흐름에서도 이가 어디서 왔는지(출 8:17) 한 문장으로 남긴다.
        dialog('현장 사진 · 출 8:17','확대경으로 찾은 것',[photograph(),...(child?[c.found,c.arise[0]]:caption([17])),'‘다시 보기’에서 6초 흙마당 영상을 볼 수 있어요.'],
          [advance('compare','수첩 앞 장 열기'),btn('다시 보기',replayArise)]);
        if(child)voice(clips.found);break;
      case 'compare':
        dialog('수첩 앞 장 · 출 7:20, 8:6, 8:17','첫째·둘째 재앙',[comparison(),c.compare],[advance('worker','현장으로')]);
        if(child)voice(clips.compare);break;
      case 'witness':
        dismiss();observation.begin(witnessTime);
        by('dustHint').hidden=true;by('dustNote').textContent='';render(0);break;
      case 'link':case 'divide':puzzle();break;
      case 'linked':
        dialog('휴의 수첩 · 출 8:18–19','한 일과 한 말',[el('p','출 8:18　·　출 8:19','dust-stamps'),c.linked],[advance('ending')]);break;
      case 'ending':
        dialog('결말 · 출 8:18–19',c.title,[c.ending],[advance(age===2?'bonus':'reward',age===2?'해석 보너스':'탐험 기록 받기')]);
        if(child)voice(clips.ending);break;
      case 'bonus':bonus();break;
      case 'reward':
        dialog('셋째 재앙 · 탐험 기록',c.entry,[photograph(),c.description,el('p','부속 조각 1개 · 도감 기록 1개','dust-stamps'),
          ...(s.bonus?['해석 보너스 · 출 8:18']:[]),...(saveFailed?['기기 저장 공간을 확인해 주세요.']:[])],[advance('family','1분 가족 카드')]);break;
      case 'family':family();break;
    }
  }
  function puzzle(){
    const middle=s.step==='link',group=s.step,chips=middle?c.linkChips:c.divideChips;
    const ids=middle?['tried','said','frogs']:['power','refusal','previous'];
    const names=middle?['한 일','한 말']:['인정한 것','바로의 반응'];
    const slots=el('ol','','dust-targets'),choices=el('div','','dust-fragments'),feedback=el('p');
    feedback.setAttribute('role','status');
    names.forEach((name,i)=>slots.append(el('li',name+(i<s.placed?'　'+chips[i][1]:''),i===s.placed?'current':'')));
    for(const i of [1,2,0]){
      const [v,line]=chips[i],b=btn(line+' (출 8:'+v+')',()=>{
        if(i!==s.placed){feedback.textContent=i===2?c[group+'Wrong']:c[group+'Swap'];renew();return;}
        s.placed++;save();if(s.placed===2)go(middle?'linked':'ending');else puzzle();
      });b.dataset.dustFragment=ids[i];b.disabled=i<s.placed;choices.append(b);
    }
    const h=btn('샤론의 단서',()=>sayHint(group,feedback));h.className='dust-inline-hint';
    const evidence=el('details');evidence.append(el('summary','휴가 붙인 흙마당 사진 · 출 8:17'),photograph());
    dialog('온우의 수첩 · 출 8:'+(middle?'18–19':'19'),stepGoal(),[c[group],...(s.cited?[evidence]:[]),slots,choices,el('p',credit,'credit'),scroll(group),feedback],[h]);
  }
  function bonus(){
    const row=el('div','','dust-fragments'),feedback=el('p');feedback.setAttribute('role','status');
    for(const i of [1,0]){
      const [v,line]=c.bonusChips[i];
      const b=btn(line+' (출 8:'+v+')',()=>{
        if(i===1){feedback.textContent=c.bonusWrong;return;}
        s.bonus=true;go('reward');
      });b.dataset.dustBonus=v;row.append(b);
    }
    dialog('수첩 · 출 8:7, 8:18–19','해석 보너스',[photograph(),c.bonus,row,el('p',credit,'credit'),feedback],[advance('reward','건너뛰기')]);
  }
  // 2차-03: 본 흐름 밖의 다시 보기. 8:16–17 장면 → 말씀 → 사진 카드로 돌아온다.
  function backToFound(){if(active&&s.step==='found')show();}
  function replayArise(){
    const child=age===0;
    const words1617=()=>{
      dialog('다시 보기 · 출 8:16–17','땅의 티끌',child?c.arise:[...caption([16,17]),words([16,17])],[btn('돌아가기',backToFound,true)],backToFound);
      if(child)voice(clips.arise);
    };
    const movie=window.BO.plagueEvidenceFilm.show(8,{hold:true,age,continueLabel:'장면 글 읽기',onContinue:()=>{if(active&&s.step==='found')words1617();}});
    dialog('다시 보기 · 출 8:16–17','땅의 티끌',[movie],[],backToFound);
  }
  function replay(){
    if(!s.completed)return;
    const movie=window.BO.plagueEvidenceFilm.replay(8,{completed:true,muted:!opts.sound,onContinue:()=>go('family')});
    if(movie)dialog('출 8:16–19','결말 뒤 다시 보기',[movie],[],()=>go('family'));
  }
  function family(){
    // 셋째 재앙 다음은 넷째 재앙, 고센의 담길이다 (출 8:20–32).
    const forward=btn(opts.nextLabel||'넷째 재앙으로',()=>{
      leave();opts.nextMission();
    },true);
    forward.id='goshenContinue';
    dialog('1분 가족 카드 · 출 8:19',c.family,[photograph(),...(age===0?c.familyBody:caption([19])),...discoveries()],
      [...(opts.nextMission?[forward]:[]),next('첫 화면',leave),btn('현장 다시 보기',()=>go('done')),btn('결말 뒤 다시 보기',replay),
        ...(s.lamp||s.wick?[btn('시대를 떠나기',leaveEra)]:[])],leave);
    if(age===0)voice(clips.family);
  }
  function slide(){
    const k=still.matches?1:Math.min(1,(time-glide.start)/.8),e=k*k*(3-2*k),aim=loupe.home();
    u=glide.from[0]+(aim.u-glide.from[0])*e;v=glide.from[1]+(aim.v-glide.from[1])*e;
    if(k>=1){glide=null;if(power!==2){power=2;resetOptics();}}
  }
  function drawLoupe(){
    if(glide&&!locked)slide();
    loupe.render({t:locked?stillTime:time,u,v,age,power,marked:locked});
    const p=loupe.point();
    canvas.dataset.targetX=p.x.toFixed(1);canvas.dataset.targetY=p.y.toFixed(1);
    canvas.dataset.targetVisible=String(p.visible);canvas.dataset.locked=String(locked);
    const [lx,ly]=loupe.center();canvas.dataset.loupeX=lx.toFixed(1);canvas.dataset.loupeY=ly.toFixed(1);
  }
  const optics=el('div','','dust-optics');
  const powers=[2,4,6];
  const magnifiers=powers.map(zoom=>{
    const lens=btn(zoom+'배',()=>{
      if(locked)return;
      power=zoom;resetOptics();drawLoupe();renew();
    });
    optics.append(lens);return lens;
  });
  const dragCue='확대경을 끌고 안에서 움직이는 것을 눌러요.';
  const keyCue='방향키로 확대경 이동 · E로 가운데 짚기';
  const focusMark=btn('가운데 짚기',()=>lockAt(...loupe.center()));
  focusMark.setAttribute('aria-keyshortcuts','E');
  focusMark.title='Shift + 방향키로 조금씩 이동 · E로 가운데 짚기';
  by('dustShutter').setAttribute('aria-keyshortcuts','E');
  optics.append(focusMark);by('dustLens').append(optics);
  function resetOptics(){
    magnifiers.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(power===powers[i])));
    optics.hidden=locked;
  }
  function lockAt(x,y,alreadyHit=false){
    if(locked||s.step!=='lens')return;
    if(!alreadyHit&&!loupe.hit(x,y)){
      by('dustCue').textContent=c.miss;
      if(!loupe.point().visible&&++blindMisses>=3){blindMisses=0;glide={from:[u,v],start:time};}
      return;
    }
    locked=true;glide=null;resetOptics();stillTime=time;by('dustCue').textContent='사진 찍기';by('dustShutter').disabled=false;
    drawLoupe();by('dustShutter').focus({preventScroll:true});
  }
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||!active||panel.open||s.step!=='lens'||event.altKey||event.ctrlKey||event.metaKey)return;
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.code];
    if(delta&&!locked){
      if(by('dustCue').textContent===dragCue)by('dustCue').textContent=keyCue;
      event.preventDefault();glide=null;const b=canvas.getBoundingClientRect(),step=event.shiftKey?3:12;
      u=clamp(u+delta[0]*step/b.width,0,1);v=clamp(v+delta[1]*step/b.height,0,1);drawLoupe();renew();
    }else if(event.code==='KeyE'&&!event.repeat){
      event.preventDefault();
      if(locked)by('dustShutter').click();else lockAt(...loupe.center());
    }else if(event.code==='Escape')by('dustFold').click();
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!active||s.step!=='lens'||locked||gesture||!e.isPrimary)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    // 2차-03: 손가락이 닿은 순간에 이를 짚었으면, 떼는 사이 이가 기어가도 짚은 것으로 친다 (느린 기기).
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,hit:loupe.hit(e.clientX,e.clientY)};renew();
  });
  function drag(e){
    if(!gesture||gesture.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8)gesture.drag=true;
    if(!gesture.drag)return;
    glide=null;
    const b=canvas.getBoundingClientRect();
    u=clamp((e.clientX-b.left)/b.width,0,1);v=clamp((e.clientY-b.top)/b.height,0,1);drawLoupe();renew();
  }
  canvas.addEventListener('pointermove',drag);
  canvas.addEventListener('pointerup',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    drag(e);const wasDrag=gesture.drag,touched=gesture.hit;gesture=null;
    if(wasDrag)return;
    lockAt(e.clientX,e.clientY,touched);
  });
  for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{gesture=null;});
  by('dustShutter').onclick=()=>{if(s.step==='lens'&&locked){s.photo=loupe.sample();go('found');}};
  by('dustFold').onclick=()=>go('search');
  function returnKit(after){
    const text=s.lamp?c.returnLamp:'작업대 · 실';
    s.wick=s.lamp=false;s.kitReturned=true;s.x=places.bench.x;s.z=places.bench.z;
    stage.reset(s.x,s.z);render(0);save();
    dialog('『탐험대 이야기』','작업대에 돌려놓기',[text],[next('계속',after)],after);
  }
  function leaveEra(){if(s.lamp||s.wick)returnKit(leave);else leave();}
  function bench(){
    aside();
    if(s.lamp){
      dialog('『탐험대 이야기』','작업대',[c.lamp],[
        next('현장으로',dismiss),btn('등불로 수첩 읽기',nightBook),btn('작업대에 돌려놓기',()=>returnKit(dismiss))
      ],dismiss);return;
    }
    if(!s.wick){s.wick=true;s.kitReturned=false;save();dialog('숨은 길','작업대 아래',[c.wick],[next('현장으로',dismiss)],dismiss);}
    else{s.lamp=true;save();dialog('탐험대 장비','기름 등불',[c.lamp],[next('현장으로',dismiss),btn('등불로 수첩 읽기',nightBook)],dismiss);}
  }
  function action(byKey=false){
    if(s.step==='witness'){
      if(witnessTime>=witnessDuration)go(['ending','link','divide'][age]);
      return;
    }
    if(panel.open||s.step==='lens')return;
    pointed='';
    if(near==='bench'){bench();return;}
    if(near==='pen'){
      aside();s.overlook=true;save();dialog('숨은 길','우리 곁 전망',[c.view],[next('현장으로',dismiss)],dismiss);return;
    }
    if(near==='soil'&&s.step==='search'){
      go('lens');if(byKey)by('dustCue').textContent=keyCue;return;
    }
    if(near==='worker'&&s.step==='worker'){
      go('stairs');hintUntil=time+10;updateGuide();
      dialog('『탐험대 이야기』','일꾼의 손짓',[c.gesture],[next('현장으로',dismiss)],dismiss);return;
    }
    if(near==='stairs'&&s.step==='stairs'){go('witness');return;}
    if(s.completed)go('family');
    else{
      hintUntil=time+9;updateGuide();
      const label=places[goalPlace()]?.label;
      note(label?label+' 가까이 걸어가요.':stepGoal());
    }
  }
  function quest(){
    if(s.completed){go('family');return;}
    if(s.step==='witness'||s.step==='lens')return;
    aside();
    const intro=s.step==='search';
    const body=intro?[el('p','⚲','trail-icon'),c.question]:[s.step==='stairs'?c.gesture:c.compare];
    dialog('휴의 수첩',stepGoal(),[...body,...discoveries()],
      [next('현장으로',dismiss),...(s.lamp?[btn('등불로 수첩 읽기',nightBook)]:[])],dismiss);
  }
  window.addEventListener('onyou-soundchange',event=>{
    if(!active||opts.sound===event.detail)return;
    opts.sound=event.detail===true;
    if(!opts.sound)stopVoice();
    if(panel.open&&panel.textContent.includes('탐험 일시정지'))pause();
  });
  function pause(){
    if(!active)return;
    dialog(c.title,'탐험 일시정지',[],[
      next('계속 탐험',show),BO.quayControls.pauseSound(opts.sound,enabled=>{
        opts.sound=enabled;opts.soundChanged?.(enabled);
      }),...(s.completed?[btn('1분 가족 카드',()=>go('family'))]:[]),
      ...(s.lamp||s.wick?[btn('시대를 떠나기',leaveEra)]:[]),btn('첫 화면',leave)
    ],show);
  }
  function leave(){
    if(!active)return;
    save();dismiss();active=false;cancelAnimationFrame(frame);field.hidden=true;
    by('world').hidden=false;gesture=null;if(opts.onExit)opts.onExit();else by('dustOpen')?.focus();
  }
  by('dustPause').onclick=pause;by('dustAct').onclick=e=>action(e.detail===0);by('dustQuest').onclick=quest;by('dustBag').onclick=bag;
  by('dustHide').onclick=()=>{
    if(s.step==='witness')return;crouch=!crouch;by('dustHide').setAttribute('aria-pressed',String(crouch));
  };
  function steer(e){
    const b=stick.getBoundingClientRect(),r=b.width*.38;
    const x=(e.clientX-b.left-b.width/2)/r,z=(e.clientY-b.top-b.height/2)/r,n=Math.max(1,Math.hypot(x,z));
    dx=x/n;dz=z/n;stick.firstElementChild.style.transform='translate('+dx*r*.67+'px,'+dz*r*.67+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
    if(stickId!==null||s.step==='witness')return;
    e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(stickId);steer(e);
  });
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)steer(e);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(ev,e=>{if(stickId===e.pointerId)release();});
  BO.quayControls.keyboard(stick,()=>active&&stickId===null&&!by('dustHud').hidden,(x,z)=>{dx=x;dz=z;},()=>action(true),()=>by('dustHide').click());
  field.addEventListener('pointerdown',event=>{
    if(active&&!panel.open&&event.isPrimary&&event.button===0&&event.target.id==='dustView'&&s.step!=='witness')BO.quayControls.ripple(field,event);
  });
  field.addEventListener('click',event=>{
    if(!active||panel.open||event.target.id!=='dustView'||s.step==='witness')return;
    const spots=Object.entries(places).map(([id,place])=>({...place,id,y:id==='worker'?.8:.15,rx:id==='worker'?.64:1.12,ry:1.15}));
    spots.push({...places.pen,id:'pen',x:-7.04,z:.39,y:.86,ry:1.1});
    spots.push(...BO.quayControls.partySpots(stage,s));
    const hit=BO.quayControls.pick(event,stage.screen,spots);
    if(!event.detail)BO.quayControls.ripple(field,event);
    if(hit?.member!==undefined)return [action,bag,quest][hit.member]();
    renew();hintUntil=time+9;
    pointed=hit&&canVisit(hit.id)?hit.id:'';
    const key=pointed||goalPlace();
    const place=places[key];
    if(!place)return action();
    // 두 지점이 겹칠 때도 실제로 짚은 대상을 우선한다.
    if(hit&&hit.id===key&&Math.hypot(place.x-s.x,place.z-s.z)<limits[age].near){
      near=key;return action();
    }
    updateGuide();
    note((pointed?'':(hit?hit.label+' · ':''))+
      (near===key?place.label+' 곁이에요. 아래 단추를 눌러요.':place.label+' 가까이 걸어가요.'));
  });
  function nearest(){
    if(pointed&&time>=hintUntil)pointed='';
    if(pointed&&Math.hypot(s.x-places[pointed].x,s.z-places[pointed].z)<limits[age].near)return pointed;
    let radius=limits[age].near,k='';
    for(const [id,p] of Object.entries(places)){
      const distance=Math.hypot(s.x-p.x,s.z-p.z);
      if(distance<radius){radius=distance;k=id;}
    }
    return k;
  }
  function canVisit(id){return id==='bench'||id==='pen'||id===goalPlace(false);}
  function goalPlace(includePointed=true){
    if(includePointed&&pointed&&time<hintUntil)return pointed;
    return ({search:'soil',worker:'worker',stairs:'stairs'})[s.step];}
  function updateGuide(){
    const guide=(age===0||hintUntil>time)?places[goalPlace()]:null;
    by('dustHint').hidden=!guide;
    if(guide){
      const gx=guide.x-s.x,gz=guide.z-s.z;
      by('dustHint').textContent=(near===goalPlace()?'':Math.abs(gx)>Math.abs(gz)?(gx>0?'→ ':'← '):(gz>0?'↓ ':'↑ '))+
        (guide===places.soil?'⚲':guide.label);
    }
  }
  function render(dt,moving=false){
    const target=(age===0||hintUntil>time)?places[goalPlace()]:null;
    stage.render({t:time,x:s.x,z:s.z,heading,moving,crouch,guide:target,gear:s.lamp?'lamp':null,witness:s.step==='witness'?witnessTime:null},dt);
  }
  function tick(now){
    if(!active)return;
    const dt=previous?Math.min(.12,Math.max(0,(now-previous)/1000)):0;previous=now;frame=requestAnimationFrame(tick);
    if(document.hidden)return;
    const live=!panel.open,walking=live&&!['lens','witness'].includes(s.step)&&Math.hypot(dx,dz)>.06;
    if(live)time+=dt;
    if(walking){
      const speed=crouch?1.8:3.8;
      const step=BO.quayControls.approachStep(stage.mode,stickId,s,places[goalPlace()],dx,dz,speed*dt,true);
      s.x=clamp(s.x+dx*step,-9.6,9.6);s.z=clamp(s.z+dz*step,-3,5);heading=Math.atan2(dx,dz);
      renew();if(now-saveTime>900){saveTime=now;save();}
    }else if((live&&['search','lens','worker','stairs'].includes(s.step))||(panel.open&&['divide','link'].includes(s.step))){
      idle+=dt;
      if(idle>limits[age].idle&&!hintFlashed){
        if(panel.open)panel.querySelector('.dust-inline-hint')?.click();
        else if(s.step==='lens'){sayHint('search',by('dustCue'));}
        else if(s.step==='search'){sayHint('search',by('dustNote'));noticeUntil=time+5;}
        else note(s.step==='stairs'?c.gesture:stepGoal());
        hintFlashed=true;hintUntil=time+10;by('dustBag').classList.add('beckon');
      }
    }
    if(!live)return;
    if(s.step==='lens'){drawLoupe();return;}
    const prior=near;
    near=nearest();
    if(near&&near!==prior&&pointed===near)note(places[near].label+' 곁이에요. 아래 단추를 눌러요.');
    field.dataset.near=near;field.dataset.x=s.x.toFixed(2);field.dataset.z=s.z.toFixed(2);
    if(s.step==='witness'){
      witnessTime=observation.update();
      by('dustHint').hidden=true;render(dt);return;
    }
    updateGuide();
    by('dustAct').textContent=({soil:'확대경',bench:s.wick&&!s.lamp?'조립':'살피기',pen:'관찰',worker:'살피기',stairs:'관찰'})[near]||'관찰';
    if(near&&!canVisit(near))by('dustAct').textContent='길 찾기';
    by('dustAct').classList.toggle('young',age===0&&Boolean(near));
    if(noticeUntil<=time)by('dustNote').textContent='';
    render(dt,walking);
  }
  function open(i,settings={}){
    if(active)return;
    pointed='';age=i;s=load(age);opts=settings;active=true;s.started=true;field.hidden=false;by('world').hidden=true;
    stage??=window.DustStage.create(by('dustView'));loupe??=window.DustLoupe.create(canvas);
    stage.resize();stage.reset(s.x,s.z);field.dataset.renderer=stage.mode;
    time=previous=saveTime=hintUntil=noticeUntil=witnessTime=0;heading=0;crouch=false;gesture=null;hintIndex=0;
    by('dustHide').setAttribute('aria-pressed','false');by('dustNote').textContent='';renew();release();save();show();render(0);
    frame=requestAnimationFrame(tick);
  }
  function report(i){
    const r=load(i);
    const progress='셋째 재앙 '+(r.completed?'완료':r.started?'탐험 중':'시작 전')+' · 부속 '+Number(r.completed)+'/1 · 도감 '+Number(r.completed)+'/1';
    return [el('p',progress,'dust-stamps'),...(r.completed?[photograph(r)]:[]),...caption([19]),c.parentQuestions[i],c.parent];
  }
  window.DustField={open,report,hasLamp:i=>load(i).lamp};
  window.addEventListener('resize',()=>{
    if(active){stage.resize();if(s.step==='lens'){loupe.resize();drawLoupe();}else render(0);}
  });
  function interrupt(){
    if(!active)return;
    save();release();stopPanel();if(!panel.open)pause();
  }
  window.addEventListener('blur',()=>{
    if(active&&s.step==='witness')interrupt();else release();
  });
  // 일부 브라우저는 숨김 통지 없이 탭을 동결하거나 이동 기록에 보관한다.
  window.addEventListener('pagehide',interrupt);
  document.addEventListener('freeze',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
})();
