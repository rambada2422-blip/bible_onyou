// Mission 07. The camera, dates and journal change only the travellers' records.
(() => {
  'use strict';
  const by=id=>document.getElementById(id);
  const field=by('frogField'), panel=by('frogPanel'), copy=window.BO.frogManuscript;
  const places={
    canal:{x:-6.5,z:-1.8,label:'운하',index:0}, bowl:{x:5.4,z:-1.5,label:'반죽 그릇',index:1},
    house:{x:1.4,z:1.5,label:'빵 굽는 사람'}, oven:{x:6.8,z:1.7,label:'화덕 곁',index:2},
    wick:{x:-2.6,z:3.4,label:'갈대 덧신'}, court:{x:3.1,z:3.8,label:'운하 전망'}
  };
  const levels=[
    {reach:2.05,rate:.72,wait:20},{reach:1.65,rate:.9,wait:25},{reach:1.45,rate:1.04,wait:30}
  ];
  const goals={search:'빵 굽는 마당에서 반죽 그릇 들여다보기',photo:'그릇 안을 사진으로 찍기',
    date:'바로가 정한 때를 눈금에 놓기',quiet:'같은 그릇을 다시 들여다보기',chain:'간구 뒤의 일을 세 칸에 잇기'};
  const steps=['intro','search','photoResult','warning','film','court8','court9','date','court10','quiet','empty','chain','bonus','ending','reward','family','done'];
  const fragments=[
    ['prayer','모세가 여호와께 간구하매',12],['response','여호와께서 모세의 말대로 하시니',13],
    ['refusal','그 마음을 완강케 하여 그들을 듣지 아니하였으니',15],['magic','술객들도 자기 술법대로 이와 같이 행하여',7]
  ];
  const readings={
    arrive:'assets/audio/frog-court/arrive.mp3',snap:'assets/audio/frog-court/snap.mp3',
    warning:'assets/audio/frog-court/warning.mp3',arise:'assets/audio/frog-court/arise.mp3',
    ending:'assets/audio/frog-court/ending.mp3',family:'assets/audio/frog-court/family.mp3',
    date:'assets/audio/frog-court/date-reading.mp3',chain:'assets/audio/frog-court/chain-reading.mp3',
    searchHints:['assets/audio/frog-court/h-search-1.mp3','assets/audio/frog-court/h-search-2.mp3','assets/audio/frog-court/h-search-3.mp3'],
    dateHints:['assets/audio/frog-court/h-date-1.mp3','assets/audio/frog-court/h-date-2.mp3','assets/audio/frog-court/h-date-3.mp3'],
    chainHints:['assets/audio/frog-court/h-chain-1.mp3','assets/audio/frog-court/h-chain-2.mp3','assets/audio/frog-court/h-chain-3.mp3']
  };
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const verse=n=>window.BO.palaceFrogVerses['8:'+n];
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const saveKey=i=>'onyou.frog-court.v2.'+i;
  function stored(key){try{return JSON.parse(localStorage.getItem(key));}catch(_){return null;}}
  function read(i){
    const data=stored(saveKey(i));
    const s={started:false,x:-8,z:2,step:'intro',photos:{},chain:0,bonus:false,completed:false,
      shoes:false,reedsReturned:false,overlook:false,oven:false,dayMarked:false};
    // Completed records on an earlier build retain the reward and any real photo.
    const earlier=data||stored('onyou.frog-court.v1.'+i);
    if(!earlier||typeof earlier!=='object')return s;
    if(data){
      for(const key of ['started','bonus','completed','shoes','reedsReturned','overlook','oven','dayMarked'])s[key]=data[key]===true;
      if(steps.includes(data.step))s.step=data.step;
      if(Number.isInteger(data.chain))s.chain=clamp(data.chain,0,3);
      if(Number.isFinite(data.x))s.x=clamp(data.x,-9.7,9.7);
      if(Number.isFinite(data.z))s.z=clamp(data.z,-2.8,4.8);
    }else if(earlier.completed){s.started=s.completed=true;s.step='family';}
    for(const key of ['bowl','empty']){
      const img=earlier.photos?.[key];
      if(typeof img==='string'&&img.startsWith('data:image/jpeg;base64,'))s.photos[key]=img;
    }
    return s;
  }
  let age=1,state=read(age),options={},stage,active=false,focus=null,crouched=false;
  let clock=0,lastFrame=0,frameId=0,heading=0,fx=0,fz=0,pointer=null,idle=0,hintTime=0;
  let nearby='',toastTime=0,lastSave=0,lastHop=-10,recoverUntil=0,failedSave=false;
  let audio=null,oscillatorContext=null,modalBack=null,hintIndex=0;
  // 읽지 못한 예전 기록은 원정 도우미가 따로 남긴 뒤에만 덮는다 (12-16 저장 점검 H6).
  function write(){try{if(window.OnyouCampaign&&!window.OnyouCampaign.keepBrokenBeforeWrite(saveKey(age))){failedSave=true;return;}localStorage.setItem(saveKey(age),JSON.stringify(state));failedSave=false;}catch(_){failedSave=true;}}
  function aftermath(){return steps.indexOf(state.step)>=steps.indexOf('quiet');}
  function sync(){
    field.dataset.stage=focus&&state.step==='search'?'photo':state.step;
    by('frogGoal').textContent=goals[field.dataset.stage]||(state.completed?'도감과 가족 카드':'현장 수첩');
    window.OnyouCampaign?.note('frogs',state.completed?'':goals[field.dataset.stage]||'',age);
    stage?.setAftermath?.(aftermath());write();
  }
  function go(step){
    if(state.step!==step){pointed='';idle=0;hintIndex=0;by('frogBag').classList.remove('beckon');}
    state.step=step;
    if(step==='reward')state.completed=true;
    sync();
    if(state.completed)window.OnyouCampaign?.complete('frogs',age);
    showStep();
  }
  function stopVoice(){if(audio){audio.pause();audio=null;}}
  function listen(src,onEnded){
    stopVoice();
    if(!options.sound||!src){onEnded?.();return;}
    const clip=new Audio(src);audio=clip;
    const finish=()=>{if(audio===clip){audio=null;onEnded?.();}};
    clip.onended=finish;clip.onerror=finish;clip.play().catch(finish);
  }
  function chirp(success){
    if(!options.sound||!oscillatorContext)return;
    const ctx=oscillatorContext,o=ctx.createOscillator(),v=ctx.createGain(),now=ctx.currentTime;
    o.type='sine';o.frequency.setValueAtTime(success?620:270,now);o.frequency.exponentialRampToValueAtTime(success?870:195,now+.1);
    v.gain.setValueAtTime(.0001,now);v.gain.exponentialRampToValueAtTime(.045,now+.016);v.gain.exponentialRampToValueAtTime(.0001,now+.18);
    o.connect(v).connect(ctx.destination);o.start();o.stop(now+.19);
  }
  function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
  function button(label,fn,primary=false){const b=node('button',label,primary?'primary':'');b.onclick=fn;return b;}
  function next(label,fn){const b=button(label,fn,true);b.dataset.frogNext='';return b;}
  function advance(step,label='계속'){return next(label,()=>go(step));}
  function hear(src){return button('듣기',()=>listen(src));}
  let pointed='';
  function notice(text,seconds=4){by('frogNote').textContent=text;toastTime=clock+seconds;}
  function release(){fx=fz=0;pointer=null;by('frogStick').firstElementChild.style.transform='';}
  function stopPanel(){
    for(const video of panel.querySelectorAll('video'))video.pause();
    stopVoice();
  }
  function dismiss(){stopPanel();if(panel.open)panel.close();modalBack=null;release();idle=0;}
  function dialog(tag,title,body,buttons,back=pause){
    stopPanel();release();by('frogTag').textContent=tag;by('frogTitle').textContent=title;
    by('frogBody').replaceChildren(...body.map(x=>typeof x==='string'?node('p',x):x));
    by('frogChoices').replaceChildren(...buttons);modalBack=back;
    // 2차-03: 카드가 떠 있는 동안 뒤의 조이스틱과 큰 단추는 눌러도 아무 일이 없으므로 감춘다.
    field.dataset.panel='open';if(!panel.open)panel.showModal();panel.scrollTop=0;
  }
  panel.addEventListener('close',()=>{if(!panel.open)delete field.dataset.panel;});
  panel.addEventListener('cancel',e=>{e.preventDefault();(modalBack||pause)();});
  function passage(refs){return [...refs.map(n=>node('blockquote','출 8:'+n+'　'+verse(n))),node('p',credit,'credit')];}
  function glossary(refs){
    const entries=copy.words.filter(([,ref])=>refs.some(n=>ref.split(', ').some(span=>{
      const [lo,hi]=span.replace('8:','').split('–').map(Number);return n>=lo&&n<=(hi||lo);
    })));
    const d=node('details','','frog-glossary');d.append(node('summary','낱말 풀이'));
    for(const [term,ref,meaning] of entries)d.append(node('p',term+' · '+ref+'　'+meaning));
    return d;
  }
  function scroll(kind,refs){
    const d=node('details','','frog-scroll');d.dataset.frogScroll=kind;
    d.append(node('summary','온우의 두루마리 · 출 8:'+refs[0]+'–'+refs[refs.length-1]));
    d.addEventListener('toggle',()=>{
      if(!d.open){stopVoice();return;}if(d.childElementCount>1)return;
      d.append(...passage(refs),glossary(refs),hear(readings[kind]));
    });
    return d;
  }
  function photo(s=state){
    const fig=node('figure','','frog-shot'),img=document.createElement('img');
    img.src=s.photos.bowl||'assets/palace-watch/frog-yard.jpg';
    img.alt=s.photos.bowl?'반죽 그릇에서 찍은 개구리':'대표 관찰 그림';
    fig.append(img,node('figcaption',s.photos.bowl?copy.photoCaption:'대표 관찰 그림'));return fig;
  }
  function hintGroup(){return state.step==='date'?'date':state.step==='chain'?'chain':'search';}
  function hintLine(group){
    const i=Math.min(hintIndex,2);hintIndex=(i+1)%3;
    listen(readings[group+'Hints'][i]);return copy.hints[group][i];
  }
  function bag(){
    pointed='';
    const group=hintGroup(),start=hintIndex;
    const hint=node('p',copy.hints[group][start]);
    const guide=()=>{hintTime=clock+12;};
    const choices=[button('다음 단서',()=>{hint.textContent=hintLine(group);}),next('현장으로',()=>{dismiss();guide();})];
    if(stage.mode==='map')choices.push(BO.riverMap.friends({canvas:by('frogView'),dialog,dismiss,button,
      observe:action,guide,journal:quest,gear:options.wrist?'band':null}));
    dialog('『탐험대 이야기』 가방 속 샤론','다음 단서',[hint],choices,dismiss);
    hintLine(group);
  }
  function hintButton(group,output){
    const b=button('샤론의 단서',()=>{output.textContent='『탐험대 이야기』 '+hintLine(group);idle=0;});
    b.className='frog-inline-hint';return b;
  }
  // 그릇을 찍은 뒤 수첩 단추는 현장 사진을 열고, 완료 뒤에는 가족 카드를 연다.
  function discoveries(compact=false){
    const items=[];
    if(state.overlook)items.push(compact?'운하 전망':'운하 전망 · 강과 운하와 못');
    if(state.oven)items.push(compact?'화덕 곁 개구리':'화덕 곁까지 올라온 개구리');
    return items.join(' / ');
  }
  function fieldPhoto(){
    const fig=photo(),notes=discoveries(age===0);
    if(notes){
      fig.classList.add('frog-found');
      const caption=fig.querySelector('figcaption');
      const label=state.photos.bowl?'':'『탐험대 이야기』 ';
      caption.append(document.createElement('br'),node('strong',label+notes));
    }
    return fig;
  }
  function quest(){
    if(state.completed){go('family');return;}
    if(state.step==='quiet'){notice(goals.quiet);return;}
    // 수첩을 덮으면 그릇 쪽 길을 6초 다시 보여 준다 (창이 열린 동안은 시계가 멈춘다). 흙마당 수첩과 같다 (12-18 아이 흉내 63~65판, 고침 65).
    hintTime=Math.max(hintTime,clock+6);
    const notes=discoveries();
    dialog('휴의 수첩',goals.search,[node('p','◒','trail-icon'),age===0?copy.arrival:copy.arrivalOlder,...(notes?['『탐험대 이야기』 '+notes]:[])],
      [next('현장으로',dismiss)],dismiss);
  }
  function dateBoard(){
    const row=node('div','','frog-dates'),note=node('p','','frog-answer');note.setAttribute('role','status');
    for(let day=0;day<8;day++){
      const b=button('·',()=>{
        if(day===1){state.dayMarked=true;chirp(true);go('court10');}
        else{note.textContent=day===0?copy.todayWrong:day===7?copy.weekWrong:copy.otherDay;chirp(false);}
      });
      b.dataset.frogDay=day;b.setAttribute('aria-label',day===0?'빵 굽는 사람이 짚은 오늘 칸':(day+1)+'번째 칸');row.append(b);
    }
    dialog('휴의 수첩 · 출 8:9–10',goals.date,[copy.today,copy.dayQuestion,row,scroll('date',[9,10]),note],[hintButton('date',note)]);
  }
  function chainBoard(){
    const targets=node('ol','','frog-targets'),frg=node('div','','frog-fragments'),note=node('p','','frog-answer');
    note.setAttribute('role','status');
    ['간구','그 뒤의 일','바로의 반응'].forEach((label,i)=>targets.append(node('li',(i+1)+'　'+label+(i<state.chain?'　'+fragments[i][1]:''),i===state.chain?'current':'')));
    for(const idx of [2,3,0,1]){
      const [id,words,ref]=fragments[idx];
      const b=button(words+' (출 8:'+ref+')',()=>{
        if(idx!==state.chain){
          note.textContent=idx===3?copy.magicWrong:idx===2&&state.chain===1?copy.refusalWrong:copy.otherFragment;chirp(false);return;
        }
        state.chain++;chirp(true);write();
        if(state.chain===3)go('bonus');else chainBoard();
      });b.dataset.frogFragment=id;b.disabled=idx<state.chain;frg.append(b);
    }
    dialog('온우의 수첩 · 출 8:12–15',goals.chain,[photo(),copy.chainQuestion,targets,frg,scroll('chain',[12,13,14,15]),note],[hintButton('chain',note)]);
  }
  function bonusBoard(){
    const row=node('div','','frog-fragments'),note=node('p','','frog-answer');note.setAttribute('role','status');
    for(const [ref,line] of [[8,'내가 이 백성을 보내리니 그들이 여호와께 희생을 드릴 것이니라'],[10,'왕으로 우리 하나님 여호와와 같은 이가 없는 줄을 알게 하리니']]){
      const b=button(line+' (출 8:'+ref+')',()=>{
        if(ref===8){note.textContent=copy.bonusWrong;return;}
        state.bonus=true;chirp(true);go('ending');
      });b.dataset.frogBonus=ref;row.append(b);
    }
    dialog('온우의 수첩','해석 보너스',[copy.bonusQuestion,photo(),row,node('p',credit,'credit'),note],[button('건너뛰기',()=>go('ending'))]);
  }
  function enterQuiet(){
    closeLens();state.x=3.55;state.z=1.35;by('frogNote').textContent='';toastTime=0;
    stage.reset(state.x,state.z);go('quiet');
  }
  // 2차-03: 본 흐름 밖의 다시 보기. 미리 들려주신 말씀(8:1–4) → 8:5–6 장면 → 사진 카드로 돌아온다.
  function backToPhoto(){if(active&&state.step==='photoResult')showStep();}
  function replayWarning(){
    const child=age===0;
    dialog('다시 보기 · 출 8:1–4','미리 들려주신 말씀',child?[copy.warning]:[...passage([1,2,3,4]),glossary([1,2,3,4])],
      [button('8:5–6 장면 보기',replayArise,true),button('돌아가기',backToPhoto)],backToPhoto);
    if(child)listen(readings.warning);
  }
  function replayArise(){
    const child=age===0;
    const clip=window.BO.plagueEvidenceFilm.show(7,{hold:true,age,onReplay:stopVoice,
      onEnded:()=>{if(active&&state.step==='photoResult'&&child&&options.sound)listen(readings.arise);},
      onContinue:backToPhoto});
    dialog('다시 보기 · 출 8:5–6','애굽 땅을 덮은 개구리',[clip,...(child?[copy.arise]:[...passage([5,6]),glossary([5,6])])],[],backToPhoto);
  }
  function replay(){
    if(!state.completed)return;
    const clip=window.BO.plagueEvidenceFilm.replay(7,{completed:true,muted:!options.sound,onContinue:()=>go('family')});
    if(clip)dialog('출 8:1–15','결말 뒤 다시 보기',[clip],[],()=>go('family'));
  }
  function openCourtNotebook(){
    if(!state.completed || state.step!=='family' || !window.FrogCourt)return;
    const root=document.createElement('div');
    const key='onyou.frog-notebook.v1.'+age;
    dialog('출 8:7–15','궁정 기록 수첩',[root],[],family);
    window.FrogCourt.open(root,{
      tier:age,endingSeen:true,familySeen:true,userOptIn:true,saved:stored(key),
      onChange(progress){
        try{localStorage.setItem(key,JSON.stringify(progress));}
        catch(_){notice('수첩 기록을 저장할 공간을 확인해 주세요.');}
      },
      onClose:family
    });
  }
  function family(){
    const body=[fieldPhoto(),...(age===0?[copy.youngFamily,copy.youngWord]:passage([12,13]))];
    const buttons=[next('첫 화면',()=>leave()),button('현장 다시 보기',()=>go('done')),button('결말 뒤 다시 보기',replay)];
    if(options.nextMission){
      const forward=button('셋째 재앙으로',()=>endVisit('흙마당으로',()=>{backHome();options.nextMission();}),true);
      forward.id='dustContinue';buttons.unshift(forward);
    }
    if(state.completed && window.FrogCourt)buttons.push(button('궁정 기록 수첩 열기',openCourtNotebook));
    if(age===0)buttons.push(hear(readings.family));
    dialog('1분 가족 카드 · 출 8:12–13',copy.question,body,buttons,leave);
    if(age===0)listen(readings.family);
  }
  function showStep(){
    const child=age===0;let clip;
    switch(state.step){
      case 'intro':
        dialog('둘째 재앙 · 출 8:1–15','개구리가 들어온 집',[child?copy.arrival:copy.arrivalOlder],[advance('search','현장으로')]);
        if(child)listen(readings.arrive);break;
      case 'search':case 'quiet':case 'done':dismiss();break;
      case 'photoResult':case 'warning':case 'film':
        // 2차-03: 사진 뒤 넘김을 줄인다. 8:1–4 말씀과 8:5–6 장면은 '다시 보기'로 따로 본다.
        if(state.step!=='photoResult'){go('photoResult');break;}
        dialog('현장 사진 · 출 8:3','그릇 안을 사진으로 찍기',[fieldPhoto(),...(child?[copy.photo]:[]),'‘다시 보기’에서 말씀과 6초 개구리 영상을 볼 수 있어요.'],
          [advance('court8','왕궁으로'),button('다시 보기',replayWarning),button('마당 둘러보기',dismiss)]);
        if(child)listen(readings.snap);break;
      case 'court8':case 'court9':{
        // 2차-03: 바로와 모세의 말을 한 카드에 모은다. 11~13세는 8:10을 눈금에서 직접 찾는다.
        const refs=age===1?[8,9]:[8,9,10];
        const lines=[['바로','여호와께 기도해서 개구리를 떠나게 해 다오. 그러면 백성이 가서 제사를 드리게 하겠다.'],
          ['모세','언제 개구리가 떠나도록 기도해 드릴까요?'],['바로','내일이다.']].slice(0,refs.length);
        const body=child?lines.map(([who,line])=>{const p=node('p','','frog-speech');p.append(node('strong',who),'　'+line);return p;})
          :[...passage(refs),glossary(refs)];
        dialog('왕궁 · 출 8:'+refs[0]+'–'+refs[refs.length-1],'바로와 모세',body,
          [age===1?advance('date','때를 눈금에 놓기'):next('마당으로',enterQuiet)]);break;
      }
      case 'date':dateBoard();break;
      case 'court10':{
        const body=child?['내일이다.']:[...passage([10]),glossary([10])];
        if(age===1&&state.dayMarked){
          const mark=node('div','','frog-dates marked');
          for(let i=0;i<8;i++)mark.append(node('span',i===1?'◆':i===0?'☀':'·'));
          body.push(mark,copy.tomorrow);
        }
        dialog('왕궁 · 출 8:10','바로',body,[next('마당으로',enterQuiet)]);break;
      }
      case 'empty':{
        // 두 사진을 바꿔 볼 때 사진 아래 글과 장절도 그 사진의 것으로 함께 바꾼다
        // (처음 사진에 빈 그릇 글이 남던 3차 결함). 글은 이미 검증된 원고 문구만 쓴다.
        const words=node('p',copy.empty);words.setAttribute('aria-live','polite');
        const body=[words];
        if(state.photos.empty){
          const img=node('img','','frog-empty');img.src=state.photos.empty;img.alt=goals.quiet;
          if(state.photos.bowl){
            const compare=node('figure','','frog-comparison');
            const toggle=button('처음 찍은 사진 보기',()=>{
              const first=img.getAttribute('src')===state.photos.empty;
              img.src=first?state.photos.bowl:state.photos.empty;
              img.alt=first?copy.photoCaption:goals.quiet;
              words.textContent=first?(child?copy.photo:copy.photoCaption):copy.empty;
              by('frogTag').textContent=first?'현장 사진 · 출 8:3':copy.emptyTag;
              toggle.textContent=first?'다시 찍은 사진 보기':'처음 찍은 사진 보기';
              toggle.setAttribute('aria-pressed',String(first));
            });
            compare.append(img,toggle);body.unshift(compare);
          }else body.unshift(img);
        }
        dialog(copy.emptyTag,goals.quiet,body,[advance(age===2?'chain':'ending')]);break;
      }
      case 'chain':chainBoard();break;
      case 'bonus':bonusBoard();break;
      case 'ending':
        dialog('결말 · 출 8:12–15','개구리가 들어온 집',[copy.ending],[advance('reward','탐험 기록 받기')]);
        if(child)listen(readings.ending);break;
      case 'reward':
        dialog('둘째 재앙 · 탐험 기록',copy.entry,[photo(),copy.description,node('p','부속 조각 1개 · 도감 기록 1개','frog-badge'),
          ...(state.bonus?['해석 보너스 · 출 8:10']:[]),...(failedSave?['기기 저장 공간을 확인해 주세요.']:[])],[advance('family','1분 가족 카드')]);break;
      case 'family':family();break;
    }
  }
  let shutterFrame=null,slow=false,missUntil=0,tracking=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const pace=button('천천히 보기',()=>setPace(!slow));
  pace.id='frogPace';by('frogLens').append(pace);
  const ring=node('i','','frog-spot');
  ring.hidden=true;ring.setAttribute('aria-hidden','true');field.prepend(ring);
  // 사진에는 포함하지 않고 실제 위치에만 표시한다. 선택한 개구리와 그릇을 따라간다.
  function markSpot(){
    const aim=focus==='bowl'&&!aftermath();
    const target=aim?stage.bowl:tracking&&!aftermath()?stage.jumping(clock)[tracking.i]:null;
    ring.hidden=!target||panel.open;
    if(ring.hidden)return;
    const [x,y]=stage.screen(target.x,target.z,target.y);
    const [edge]=stage.screen(target.x+(aim?.47:.30),target.z,target.y);
    const width=Math.max(36,Math.abs(x-edge)*2);
    ring.style.cssText='left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+width*.48+'px';
    ring.classList.toggle('ready',aim&&inWindow());
  }
  function setPace(value){
    slow=value;pace.setAttribute('aria-pressed',String(value));
    pace.textContent=value?'원래 빠르기':'천천히 보기';
  }
  // 실제 도약 위치를 짚으면 최온이 방향을 보여 준다. 거리가 가까워야 관측틀을 연다.
  field.addEventListener('pointerdown',event=>{
    if(active&&!panel.open&&event.isPrimary&&event.button===0&&event.target.id==='frogView'&&!focus)BO.quayControls.ripple(field,event);
  });
  function inspect(event){
    if(!active||panel.open||event.button!==0||event.target.id!=='frogView')return;
    const frogs=aftermath()?[]:stage.jumping(clock).map(({x,z,y},i)=>({x,z,y:y+.1,i,rx:.43,ry:.48}));
    const spots=Object.entries(places).map(([id,place])=>({...place,id,y:id==='bowl'?.68:.34,rx:.79,ry:.9}));
    if(!focus){
      const party=BO.quayControls.partySpots(stage,state);
      // 간편 지도 인물은 3D보다 낮아, 발 그림자부터 머리까지가 선택 범위 가운데에 오도록 한다.
      if(stage.mode==='map')for(const member of party)member.y=crouched?.32:.53;
      spots.push(...party,...(aftermath()?[]:stage.hopEnds));
      if(stage.mode==='3d')spots.push({id:'baker',x:3.67,z:-2.73,y:.73,rx:.42,ry:.91},
        {id:'oven',x:8.22,z:1.16,y:.74,rx:1.16,ry:1.35});
    }
    const hit=BO.quayControls.pick(event,stage.screen,[...frogs,...spots]);
    if(focus||!event.detail)BO.quayControls.ripple(field,event);
    if(focus){
      if(hit?.i===places[focus].index||hit?.id===focus)shoot(takeFrame());
      else by('frogShutter').focus({preventScroll:true});
      return;
    }
    pointed='';idle=0;
    if(hit?.member!==undefined)return [action,bag,quest][hit.member]();
    if(hit?.id==='baker'||hit?.id==='house'){
      hintTime=clock+9;
      notice(aftermath()?goals.quiet:'빵 굽는 사람이 있는 마당이에요. 그릇 쪽으로 가요.');
      return;
    }
    const key=hit?.id||['canal','bowl','oven'][hit?.i];
    if(key&&nearby===key)return action();
    if(hit?.i!==undefined){
      tracking={i:hit.i,until:clock+2.8};
      chirp(true);
      if(!key){notice('고리가 개구리를 따라가요. 숨기로 몸을 낮추거나 돌아가요.');return;}
    }
    if(!key){hintTime=clock+6;notice(aftermath()?goals.quiet:goals.search);return;}
    pointed=key;hintTime=clock+9;
    updateGuide();
    notice(places[key].label+' 가까이 걸어가요.');
  }
  field.addEventListener('click',inspect);
  function closeLens(){
    shutterFrame=null;focus=null;by('frogLens').hidden=true;by('frogHud').hidden=false;release();idle=0;
  }
  function lens(k){
    stopVoice();release();tracking=null;missUntil=0;setPace(reduce.matches);focus=k;by('frogHud').hidden=true;by('frogLens').hidden=false;
    by('frogShutter').textContent='사진 찍기';by('frogShutter').dataset.window='closed';
    by('frogCue').textContent='◒';sync();
  }
  function inWindow(){
    if(!focus)return false;
    const sample=stage.cycle(clock,places[focus].index);
    if(focus==='bowl'){
      // Photograph the actual frog in the bowl, on either side of its resting turn.
      if(sample.air)return false;
      const inbound=Number.isInteger(sample.count)?sample.count%2===0:sample.facing>0;
      const margin=options.wrist ? .025 : 0;
      return inbound?sample.phase>=[.64,.69,.74][age]-margin:sample.phase<=[.29,.23,.17][age]+margin;
    }
    return sample.air;
  }
  function photoWalk(){return state.step==='photoResult'&&!!state.photos.bowl;}
  // 촬영을 마친 뒤 마당에 나오면 화덕 쪽 긴 걸음만 줄인다. 직접 짚은 곳이 있으면 그쪽을 우선한다.
  function guideSite(){return pointed&&clock<hintTime?pointed:photoWalk()?'oven':'bowl';}
  function updateGuide(){
    const show=(age===0||clock<hintTime)&&['search','quiet'].includes(state.step)&&!focus;
    by('frogHint').hidden=!show;
    if(!show)return;
    const id=guideSite(),place=places[id];
    const dx=place.x-state.x,dz=place.z-state.z;
    const dir=Math.abs(dx)>Math.abs(dz)?(dx>0?'→':'←'):(dz>0?'↓':'↑');
    by('frogHint').textContent=(nearby===id?'':dir+'　')+(id==='bowl'?'◒':place.label);
  }
  function render(dt,moving=false){
    const guide=(!panel.open&&!focus&&(age===0||hintTime>clock)&&['search','quiet'].includes(state.step))?places[guideSite()]:null;
    stage.render({t:clock,x:state.x,z:state.z,heading,moving,crouch:crouched,quiet:aftermath(),gear:options.wrist?'band':null,
      bowlSeen:Boolean(state.photos.bowl),focusIndex:focus?places[focus].index:null,guide},dt);
  }
  function takeFrame(){
    if(!focus||!inWindow())return null;
    render(0);return {place:focus,image:stage.capture()};
  }
  function shoot(frame){
    if(!focus)return;
    if(!frame||frame.place!==focus){
      setPace(true);missUntil=clock+1.2;
      by('frogCue').textContent=focus==='bowl'?'조금 천천히 볼게요. 그릇 안에 내려앉을 때 찰칵!':'물가에서 뛰어오를 때 찍어요.';
      chirp(false);return;
    }
    const {place:k,image:img}=frame;
    closeLens();chirp(true);
    if(k==='bowl'){state.photos.bowl=img;go('photoResult');}
    else {sync();dialog('현장 사진','운하',[copy.wrongPlace],[next('현장으로',dismiss)],dismiss);}
  }
  // Keep the shutter mounted until the tap has ended. Otherwise the same finger
  // can also click the next dialog's button at the old shutter coordinates.
  by('frogShutter').addEventListener('pointerdown',e=>{
    if(e.isPrimary)shutterFrame=takeFrame();
  });
  by('frogShutter').addEventListener('pointercancel',()=>{shutterFrame=null;});
  by('frogShutter').onclick=e=>{
    const frame=e.detail===0?takeFrame():shutterFrame;
    shutterFrame=null;shoot(frame);
  };
  by('frogFold').onclick=()=>{closeLens();sync();};
  function inspectEmpty(){
    focus='bowl';by('frogHud').hidden=true;by('frogLens').hidden=false;render(0);
    state.photos.empty=stage.capture();
    closeLens();go('empty');
  }
  function secret(title,text){
    // 숨은 길 창을 닫은 뒤에도 그릇 쪽 길을 잠깐 다시 보여 준다 (창이 열린 동안은 시계가 멈춘다).
    // 창을 닫으면 기다린 시간이 0으로 돌아가 샤론도 오지 않아, 갈대 덧신 곁 '제작'만 거듭 누르게 되었다
    // (12-18 아이 흉내 62·63판, 고침 64).
    hintTime=clock+6;write();chirp(true);dialog('숨은 길',title,[text],[next('현장으로',dismiss)],dismiss);
  }
  // 알림만 띄우는 동작 단추도 장면을 짚을 때처럼 그릇 쪽 길을 잠깐 다시 보여 준다.
  // 11세 이상은 길 화살표가 단서를 본 뒤 잠깐만 떠서, 빵 굽는 사람 곁의 '살피기'만 거듭 누르면
  // 할 일 글만 되풀이되었다 (12-18 아이 흉내 61판, 고침 63). 8~10세는 화살표가 늘 떠 있다.
  function remind(text,seconds=6){hintTime=clock+seconds;notice(text);}
  function action(){
    if(!active||panel.open||focus)return;
    pointed='';
    switch(nearby){
      case 'canal':
        if(state.step==='search')lens('canal');else remind('운하');break;
      case 'bowl':
        if(state.step==='search')lens('bowl');
        else if(state.step==='quiet')inspectEmpty();
        else if(state.step==='done')go('family');
        else showStep();break;
      case 'wick':
        if(!state.reedsReturned)state.shoes=true;secret('갈대 덧신',state.reedsReturned?copy.returnReeds:copy.shoes);break;
      case 'court':
        state.overlook=true;secret('운하 전망',copy.overlook);break;
      case 'oven':
        if(state.photos.bowl&&!aftermath()){state.oven=true;secret('화덕 곁 · 출 8:3, 8:6',copy.oven);}
        else remind(aftermath()?goals.quiet:goals.search);break;
      case 'house':
        remind(aftermath()?goals.quiet:'빵 굽는 사람이 있는 마당이에요. 그릇 쪽으로 가요.',9);break;
      default:
        if(state.completed)go('family');else if(state.step==='photoResult')showStep();
        else remind(aftermath()?goals.quiet:goals.search);
    }
  }
  function backHome(){
    write();dismiss();closeLens();active=false;cancelAnimationFrame(frameId);
    ring.hidden=true;field.hidden=true;by('world').hidden=false;lastFrame=0;by('frogsOpen').focus();
  }
  function endVisit(label,after){
    if(state.completed&&state.shoes){
      state.shoes=false;state.reedsReturned=true;state.x=places.wick.x;state.z=places.wick.z;
      stage.reset(state.x,state.z);render(0);write();
      dialog('갈대 덧신',places.wick.label,[copy.returnReeds],[next(label,after)],backHome);
    }else after();
  }
  function leave(){endVisit('첫 화면',backHome);}
  window.addEventListener('onyou-soundchange',event=>{
    if(!active||options.sound===event.detail)return;
    options.sound=event.detail===true;
    if(!options.sound)stopVoice();
    if(panel.open&&panel.textContent.includes('탐험 일시정지'))pause();
  });
  function pause(){
    dialog('개구리가 들어온 집','탐험 일시정지',[],[
      next('계속 탐험',showStep),BO.quayControls.pauseSound(options.sound,enabled=>{
        options.sound=enabled;options.soundChanged?.(enabled);
      }),...(state.completed?[button('1분 가족 카드',()=>go('family'))]:[]),button('첫 화면',leave)
    ],showStep);
  }
  by('frogHide').onclick=()=>{crouched=!crouched;by('frogHide').setAttribute('aria-pressed',String(crouched));};
  by('frogAct').onclick=action;by('frogPause').onclick=pause;by('frogBag').onclick=bag;
  by('frogQuest').onclick=()=>state.step==='photoResult'?showStep():quest();
  const stick=by('frogStick');
  function steer(e){
    const b=stick.getBoundingClientRect(),r=b.width*.38;
    const dx=(e.clientX-b.left-b.width/2)/r,dz=(e.clientY-b.top-b.height/2)/r;
    const mag=Math.max(1,Math.hypot(dx,dz));fx=dx/mag;fz=dz/mag;
    stick.firstElementChild.style.transform='translate('+fx*r*.67+'px,'+fz*r*.67+'px)';
  }
  stick.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);steer(e);});
  stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId)steer(e);});
  for(const type of ['pointercancel','pointerup','lostpointercapture'])stick.addEventListener(type,e=>{if(pointer===e.pointerId)release();});
  BO.quayControls.keyboard(stick,()=>active&&!focus&&pointer===null,(x,z)=>{fx=x;fz=z;},action,()=>by('frogHide').click());
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||!active||!focus||panel.open||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.code==='KeyE'||event.code==='Escape'){
      event.preventDefault();by(event.code==='Escape'?'frogFold':'frogShutter').click();
    }
  });
  function nearest(){
    let id='',radius=levels[age].reach;
    for(const [key,p] of Object.entries(places)){
      const d=Math.hypot(state.x-p.x,state.z-p.z);if(d<radius){radius=d;id=key;}
    }return id;
  }
  function tick(now){
    if(!active)return;
    const elapsed=lastFrame?Math.max(0,(now-lastFrame)/1000):0;
    const dt=Math.min(.1,elapsed);lastFrame=now;
    frameId=requestAnimationFrame(tick);
    if(document.hidden)return;
    const live=!panel.open;
    const walking=live&&!focus&&Math.hypot(fx,fz)>.08;
    // 걸음은 짧게 나눠 움직이고, 관측틀은 느린 화면에서도 실제 경과를 더 반영한다.
    // 가장 빠른 연령도 도약 0.952초 동안 최소 두 화면을 보여 준다.
    if(live)clock+=(focus?Math.min(.45,elapsed):dt)*levels[age].rate*(focus&&slow?.55:1);
    if(tracking&&clock>=tracking.until)tracking=null;
    if(pointed&&clock>=hintTime)pointed='';
    if(walking){
      const speed=clock<recoverUntil?1.05:(crouched?1.9:3.8);
      const step=BO.quayControls.approachStep(stage.mode,pointer,state,places[guideSite()],fx,fz,speed*dt);
      state.x=clamp(state.x+fx*step,-9.7,9.7);state.z=clamp(state.z+fz*step,-2.8,4.8);
      heading=Math.atan2(fx,fz);
      if(!state.shoes&&!crouched&&state.x>-3.3&&state.x<-2&&Math.abs(state.z-1.65)<1.25&&clock-lastHop>5){
        recoverUntil=clock+1;lastHop=clock;notice('젖은 나무 발판',2);
      }
      if(tracking&&!crouched&&!aftermath()){
        const hop=stage.jumping(clock)[tracking.i];
        if(hop&&hop.y<.22&&Math.hypot(hop.x-state.x,hop.z-state.z)<.55){
          // 탐험대 발만 멈춘다. 개구리의 위치, 시간과 사건은 바꾸지 않는다.
          release();tracking=null;notice('잠깐 멈췄어요. 옆으로 돌아가거나 숨기로 몸을 낮춰요.');
        }
      }
      if(now-lastSave>1000){lastSave=now;write();}
    }
    if(!walking&&!focus&&(live&&state.step==='search'||panel.open&&['date','chain'].includes(state.step))){
      idle+=dt;
      if(idle>=levels[age].wait&&!by('frogBag').classList.contains('beckon')){
        by('frogBag').classList.add('beckon');hintTime=clock+8;
        if(panel.open){
          const h=panel.querySelector('.frog-inline-hint');if(h)h.click();
        }else {
          notice('샤론 · '+hintLine('search'),5);
        }
      }
    }else if(walking){idle=0;by('frogBag').classList.remove('beckon');}
    if(!live)return;
    const prior=nearby;
    nearby=nearest();
    if(nearby&&nearby!==prior&&pointed&&(pointed===nearby||nearby==='bowl')){
      // 다른 곳을 찍고도 그릇까지 직접 찾아왔으면 예전 방향은 지운다.
      if(nearby==='bowl')pointed='';
      notice(places[nearby].label+' 곁이에요. 아래 단추를 눌러요.');
    }
    field.dataset.near=nearby;field.dataset.x=state.x.toFixed(2);field.dataset.z=state.z.toFixed(2);
    updateGuide();
    by('frogAct').classList.toggle('young',age===0&&!!nearby);
    const act=by('frogAct'),exploring=photoWalk();
    const label=({canal:'들여다보기',bowl:'들여다보기',oven:exploring?'화덕 관찰':'관찰',house:'살피기',court:'관찰',wick:'제작'})[nearby]||(exploring?'사진 보기':'관찰');
    if(act.textContent!==label){
      act.style.wordBreak=exploring&&(!nearby||nearby==='oven')?'keep-all':'';
      act.textContent=label;
    }
    if(clock>=toastTime)by('frogNote').textContent='';
    if(focus){
      const ready=inWindow();by('frogShutter').dataset.window=ready?'open':'closed';by('frogLens').classList.toggle('air',ready);
      const sample=stage.cycle(clock,places[focus].index);
      const forward=Number.isInteger(sample.count)?sample.count%2===0:sample.facing>0;
      if(ready||clock>=missUntil)by('frogCue').textContent=ready?'지금 사진 찍기':focus==='bowl'?
        (forward?'그릇으로 뛰어가요. 착지를 기다려요.':'다시 뛰어올 때까지 기다려요.'):'도약을 기다려요.';
    }
    render(dt,walking);markSpot();
  }
  function open(i,settings){
    if(active)return;
    age=i;options=settings;state=read(age);state.started=true;
    active=true;tracking=null;by('world').hidden=true;field.hidden=false;
    stage??=window.FrogStage.create(by('frogView'));stage.resize();stage.reset(state.x,state.z);
    field.dataset.renderer=stage.mode;clock=lastFrame=lastSave=idle=hintTime=toastTime=recoverUntil=0;
    hintIndex=0;lastHop=-10;heading=0;crouched=false;closeLens();
    pointed='';by('frogHide').setAttribute('aria-pressed','false');by('frogBag').classList.remove('beckon');by('frogNote').textContent='';
    if(options.sound&&!oscillatorContext){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC)oscillatorContext=new AC();}catch(_){}}
    sync();render(0);showStep();frameId=requestAnimationFrame(tick);
  }
  function report(i){
    const s=read(i);
    const progress='둘째 재앙 '+(s.completed?'완료':s.started?'탐험 중':'시작 전')+' · 부속 '+Number(s.completed)+'/1 · 도감 '+Number(s.completed)+'/1';
    return [node('p',progress,'frog-badge'),...(s.completed?[photo(s)]:[]),...passage([12,13]),copy.parent[i],copy.parentNotes];
  }
  window.FrogField={open,report};
  window.addEventListener('resize',()=>{if(active){stage.resize();render(0);}});
  window.addEventListener('blur',release);
  window.addEventListener('pagehide',()=>{if(active){write();stopPanel();}});
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden){release();write();stopPanel();if(!panel.open){if(focus)closeLens();pause();}}});
  if(location.hash==='#frogs'||(!location.hash&&document.body.dataset.entry==='frogs')){
    document.body.classList.add('frog-cover');by('landing').querySelector('h1').textContent='개구리가 들어온 집';
    by('landing').querySelector('.eyebrow').textContent='출애굽기 8장　/　둘째 재앙';
    by('landing').querySelector('.lead').textContent=copy.arrival;
    by('frogsOpen').textContent='개구리 현장으로';by('frogsOpen').classList.add('primary');
  }
})();
