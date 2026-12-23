/* 탐험대의 손과 발에서 나는 소리와 조작. 본문 사건은 플레이 성패와 무관하다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  function instrument(){
    let audio,noise;
    function hit(kind){
      const Type=window.AudioContext||window.webkitAudioContext;
      if(!Type)return;
      try{
        if(!audio)audio=new Type();
        if(audio.state==='suspended')audio.resume().catch(()=>{});
        const t=audio.currentTime, foot=kind==='step', rim=kind==='rim';
        const pitch=rim?310:foot?94:155, duration=rim?.105:foot?.10:.25;
        const membrane=audio.createOscillator(),body=audio.createGain();
        membrane.frequency.setValueAtTime(pitch,t);
        membrane.frequency.exponentialRampToValueAtTime(pitch*.52,t+duration);
        body.gain.setValueAtTime(.001,t);
        body.gain.exponentialRampToValueAtTime(foot?.065:.24,t+.006);
        body.gain.exponentialRampToValueAtTime(.001,t+duration);
        membrane.connect(body);body.connect(audio.destination);membrane.start(t);membrane.stop(t+duration);
        if(!noise){
          noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.13),audio.sampleRate);
          const data=noise.getChannelData(0);
          for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        }
        const skin=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
        skin.buffer=noise;filter.type='bandpass';filter.frequency.value=rim?2200:foot?620:920;
        gain.gain.setValueAtTime(foot?.09:rim?.30:.14,t);
        gain.gain.exponentialRampToValueAtTime(.001,t+.09);
        skin.connect(filter);filter.connect(gain);gain.connect(audio.destination);skin.start(t);skin.stop(t+.10);
      }catch(_){ /* 무음에서도 그림, 단추와 장단 표시를 사용한다. */ }
    }
    function close(){if(audio)audio.close().catch(()=>{});audio=null;noise=null;}
    return {hit,close};
  }
  function walkingButton(label,step){
    let timer,held=false;
    const control=el('button',{type:'button',class:'rs-control rs-walk'},label);
    function stop(){clearTimeout(timer);timer=null;}
    function repeat(){
      held=true;
      if(step())timer=setTimeout(repeat,215);
    }
    control.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      stop();held=false;
      control.setPointerCapture(event.pointerId);
      timer=setTimeout(repeat,350);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])control.addEventListener(event,stop);
    control.addEventListener('click',event=>{if(event.detail===0||!held)step();held=false;});
    return {control,stop};
  }

  const basic=['center','rim','center'],echo=['rim','center','center','rim','center'];
  const names={center:'가운데',rim:'가장자리'};
  // 수첩과 원정은 관찰 진도가 다르다. 내가 만든 장단만 같은 나이의 사진첩에 함께 둔다.
  function songPage(sound,stop){
    const tier=app.state.tier==='t1'?'t1':app.state.tier==='t3'?'t3':'t2';
    const length={t1:3,t2:5,t3:7}[tier];
    const glyph={center:'둥',rim:'챙',rest:'쉼'};
    const old=app.state.shoreSongs?.[tier];
    const pattern=a=>Array.isArray(a)&&a.length<=length&&a.every(k=>Object.hasOwn(glyph,k))?a.slice():[];
    const saved=pattern(old?.saved),draft=pattern(old?.draft);
    const book={saved:saved.length===length?saved:[],draft,picture:Number.isInteger(old?.picture)?old.picture:-1,
      slow:typeof old?.slow==='boolean'?old.slow:tier==='t1',answered:old?.answered===true};
    const make=(label,fn,cls='rs-control')=>el('button',{type:'button',class:cls,on:{click:fn}},label);
    const entry=make('',open,'rs-control rs-make-song');
    function label(){
      entry.textContent=book.saved.length?'내 장단 다시 열기':book.draft.length?'내 장단 이어 만들기':'내 장단 만들기';
    }
    function keep(){
      const all=app.state.shoreSongs;
      if(!all||typeof all!=='object'||Array.isArray(all))app.state.shoreSongs={};
      app.state.shoreSongs[tier]=book;
      label();app.save();
    }
    function open(){
      stop();
      const dialog=el('dialog',{class:'rs-songbook','aria-labelledby':'rs-own-title'});
      const title=el('h2',{id:'rs-own-title'}),close=make('닫기',()=>dialog.close());
      const memory=el('div',{class:'rs-song-photo'}),caption=el('strong',{});
      const photos=[{id:-1,name:'미리암이 있는 물가',src:'song'},{id:-2,name:'건너편 기슭',src:'bank'}];
      const prints=app.redSeaFilmPlayer.album(()=>{});
      [...prints.children].forEach(print=>{
        const i=Number(print.dataset.subject);
        photos.push({id:i,name:'휴의 행렬 사진 · '+print.textContent.split(' · ')[0],photo:print.firstElementChild});
      });
      let current=Math.max(0,photos.findIndex(p=>p.id===book.picture));
      function photo(){
        const p=photos[current];
        memory.replaceChildren(p.photo||el('img',{src:BO.redSeaImages?.[p.src]||'./assets/red-sea/'+p.src+'.webp',alt:p.name}));
        caption.textContent=p.name;
      }
      const flip=make('사진 바꾸기',()=>{current=(current+1)%photos.length;book.picture=photos[current].id;photo();keep();});
      const row=el('div',{class:'rs-song-row','aria-label':'내 장단 순서'});
      const hint=el('p',{class:'rs-song-hint',role:'status'});
      const kids=['choeon','hyu'].map((who,i)=>app.pic(who+'-avatar','rs-reply',i?'휴':'최온'));
      const pulse=el('b',{}),reply=el('div',{class:'rs-song-friends'},kids,pulse);
      const tools=el('div',{class:'rs-song-tools'}),pads={};
      const keys=el('div',{class:'rs-song-keys','aria-label':'장단을 두드려요'});
      ['center','rim','rest'].forEach(kind=>{
        const key=pads[kind]=make('',()=>strike(kind),'rs-song-key');
        key.append(el('strong',{},glyph[kind]),el('span',{},kind==='rest'?'한 박 쉬기':names[kind]));
        keys.append(key);
      });
      let mode=book.draft.length||!book.saved.length?'write':'read',at=0,playing=false,timer;
      const tempo=make('',()=>{silence();book.slow=!book.slow;keep();draw(book.slow?'느린 장단으로 바꿨어요.':'원래 빠르기로 돌아왔어요.');});
      const undo=make('한 박 지우기',()=>{silence();book.draft.pop();keep();draw();});
      const listen=make('장단 재생',()=>playing?silence():play());
      const record=make('사진에 장단 남기기',()=>{
        if(book.draft.length!==length||!book.draft.some(k=>k!=='rest'))return;
        silence();book.saved=book.draft.slice();book.draft=[];book.answered=false;
        mode='read';keep();draw('장단을 남겼어요. 두 친구가 화답해요.');play();
      },'rs-primary');
      const edit=make('다른 장단 만들기',()=>{
        silence();mode='write';book.draft=[];draw('새 장단을 남길 때까지 이전 장단은 그대로예요.');
      });
      const back=make('남긴 장단으로',()=>{silence();mode='read';book.draft=[];keep();draw();});
      const answer=make('친구 따라 치기',()=>{
        mode='echo';at=0;draw('친구들의 장단이 끝나면 같은 순서로 답해요.');play();
      },'rs-primary');
      function clear(){
        Object.values(pads).forEach(b=>b.classList.remove('lit'));
        kids.forEach(k=>k.classList.remove('rs-sing'));
        row.querySelector('.lit')?.classList.remove('lit');
      }
      function silence(){
        clearTimeout(timer);clear();playing=false;
        listen.textContent=mode==='echo'?'한 번 더 듣기':'장단 재생';
        pulse.textContent=mode==='echo'?'내 차례':mode==='write'?'내 장단 · '+book.draft.length+' / '+length:book.answered?'화답을 마쳤어요 ✓':'최온과 휴의 화답';
      }
      function light(k,i,friend){
        clear();pads[k].classList.add('lit');row.children[i]?.classList.add('lit');
        if(friend)kids[i%2].classList.add('rs-sing');
        pulse.textContent=(friend?(i%2?'휴':'최온'):'나')+' · '+glyph[k]+'　'+(i+1)+' / '+length;
        if(k!=='rest')sound.hit(k);
      }
      function play(){
        silence();
        const line=mode==='write'?book.draft:book.saved;
        if(!line.length)return;
        let index=0;
        playing=true;listen.textContent='장단 멈추기';
        function next(){
          if(!dialog.open||document.hidden||index===line.length){
            silence();
            if(mode==='echo')hint.textContent='빛났던 자리와 쉼을 따라 눌러요.';
            return;
          }
          const kind=line[index];light(kind,index++,true);
          timer=setTimeout(next,book.slow?810:545);
        }
        next();
      }
      function draw(message){
        const writing=mode==='write',echoing=mode==='echo',line=writing?book.draft:book.saved;
        title.textContent=writing?'내 장단 만들기':echoing?'친구 따라 치기':'물가에 남긴 장단';
        row.replaceChildren(...Array.from({length},(_,i)=>{
          const shown=line[i]&&(!echoing||i<at);
          return el('span',{class:shown?'ink':''},shown?glyph[line[i]]:String(i+1));
        }));
        keys.hidden=!(writing||echoing);
        tempo.textContent=book.slow?'보통 빠르기':'천천히 듣기';
        listen.disabled=!line.length;
        undo.hidden=record.hidden=!writing;undo.disabled=!line.length;
        answer.hidden=edit.hidden=mode!=='read';
        back.hidden=mode==='read'||!book.saved.length;
        record.disabled=line.length!==length||line.every(k=>k==='rest');
        hint.textContent=message||(writing?line.length===length?
          record.disabled?'한 박 지우고 둥이나 챙을 넣어 봐요.':'사진과 함께 남겨요. 마지막 한 박을 고쳐도 돼요.':
          '둥, 챙, 쉼으로 '+length+'칸을 채워요.':echoing?'같은 순서로 답해요.':'사진과 함께 듣거나, 두 친구의 장단에 답해요.');
        silence();
      }
      function strike(k){
        if(mode==='read'||mode==='echo'&&playing)return;
        silence();
        if(mode==='write'){
          if(book.draft.length===length){hint.textContent='한 박을 지우면 다시 넣을 수 있어요.';return;}
          book.draft.push(k);keep();draw();light(k,book.draft.length-1,false);
        }else{
          if(k!==book.saved[at]){
            hint.textContent=(at+1)+'번째는 '+glyph[book.saved[at]]+'이에요. 이 자리에서 다시 해 봐요.';
            return;
          }
          at++;
          if(at===length){mode='read';book.answered=true;keep();draw('장단을 이어 받았어요! 친구들이 함께 답해요.');play();return;}
          draw('좋아요. 다음 박을 이어 봐요.');light(k,at-1,false);
        }
        timer=setTimeout(silence,300);
      }
      const listeners=new AbortController();
      document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();},{signal:listeners.signal});
      window.addEventListener('blur',silence,{signal:listeners.signal});
      dialog.addEventListener('close',()=>{
        silence();listeners.abort();dialog.remove();entry.focus({preventScroll:true});
      },{once:true});
      tools.append(listen,tempo,undo,record,answer,edit,back);
      dialog.append(el('header',{},el('div',{},el('small',{},'『탐험대 이야기』'),title),close),el('div',{class:'rs-song-body'},
        el('figure',{},memory,el('figcaption',{},caption,flip)),
        el('section',{},reply,row,hint,keys,tools)));
      entry.after(dialog);photo();draw();dialog.showModal();
    }
    label();
    return {entry,has:()=>Boolean(book.saved.length||book.draft.length)};
  }
  // 완성한 장단을 이용한 선택 연습. 책과 본편의 통과 조건·연주 기록은 건드리지 않는다.
  function rhythmStudy(entry,sequence,sound,timing){
    const k=app.state.tier==='t1'?0:app.state.tier==='t3'?2:1;
    const count=sequence.length, echo=count===5;
    const speed=[720,570,480][k];
    const book=app.state.beatStudies?.[k]?.[count];
    const clean=list=>Array.isArray(list)&&list.length===count&&list[0]===0&&
      list.every((x,i)=>Number.isInteger(x)&&(!i||x>=1&&x<=3000));
    const old=clean(book?.line)?book.line.slice():null;
    let slow=book?.slow===true,last=old||(clean(timing)?timing.slice():null),line=[],previous=null;
    let playing=false,timers=[],animation;
    const listeners=new AbortController();
    const signal=listeners.signal;
    const make=(text,action,cls)=>app.tapAfterDrag(el('button',{type:'button',class:cls,on:{click:action}},text));
    const dialog=el('dialog',{class:'rp-time','aria-labelledby':'rp-time-title'});
    const close=make('닫기',()=>dialog.close(),'rp-exit');
    const header=el('header',{},el('div',{},el('small',{},'『탐험대 이야기』 · 소고 연습'),el('h2',{id:'rp-time-title'},'나란히 두드려요')),close);
    const kids=['choeon','hyu'].map((name,i)=>app.pic(name+'-avatar','rp-buddy',i?'휴':'최온'));
    const dot=kind=>el('span',{class:'rp-bead rp-'+kind},kind==='center'?'둥':'챙');
    const target=el('div',{class:'rp-track rp-goal','aria-label':'친구 박자'},sequence.map(dot));
    const own=el('div',{class:'rp-track rp-mine','aria-label':'내가 친 박자'});
    const needle=el('i',{class:'rp-needle',hidden:true,'aria-hidden':'true'});
    const tracks=el('div',{class:'rp-tracks'},el('div',{class:'rp-duet'},kids),target,el('b',{},'나'),own,el('div',{class:'rp-rail','aria-hidden':'true'},needle));
    const tip=el('p',{role:'status'});
    const pads=['center','rim'].map(kind=>{
      const pad=make('',e=>strike(kind,e.timeStamp),'rp-drum rp-'+kind);
      pad.append(el('b',{},kind==='center'?'둥':'챙'),el('span',{},names[kind]));
      return pad;
    });
    function step(){return slow?Math.round(speed*1.48):speed;}
    // 큰 연령의 다섯 박자에는 가운데 두 음 사이에 숨을 두어 눈으로 간격도 읽는다.
    function gap(i){return !i?0:Math.round(step()*(k===2&&echo&&i===2?1.5:1));}
    const goal=()=>sequence.map((_,i)=>gap(i));
    const sum=l=>l.reduce((a,b)=>a+b,0);
    const guide=make('친구 박자 듣기',()=>playing?pause(true):demonstrate(),'rp-listen');
    const tempo=make('',()=>{
      pause(false);slow=!slow;keep();paint(last||[]);
      tip.textContent=slow?'느리게 쳐 볼까요?':'원래 빠르기로 쳐 볼까요?';
    },'rp-tempo');
    const keys=el('div',{class:'rp-keys'},pads);
    const menu=el('footer',{},guide,tempo);
    dialog.append(header,tracks,tip,keys,menu);
    function keep(){
      if(!Array.isArray(app.state.beatStudies))app.state.beatStudies=[];
      const tier=app.state.beatStudies[k];
      if(!tier||typeof tier!=='object'||Array.isArray(tier))app.state.beatStudies[k]={};
      app.state.beatStudies[k][count]={line:last,slow};app.save();
    }
    function paint(strokes){
      const reference=goal(),maxTime=Math.max(sum(reference),sum(strokes));
      // 두 줄 모두 같은 축을 쓴다. 같은 순간에 친 음도 글자가 겹치지 않게 한 칸을 따로 둔다.
      const floor=count===3?18:17;
      const pos=(list,i)=>(i*floor+(100-floor*(count-1))*sum(list.slice(0,i+1))/maxTime)+'%';
      own.replaceChildren(...sequence.slice(0,strokes.length).map(dot));
      for(const [i,node] of [...target.children].entries())node.style.left=pos(reference,i);
      for(const [i,node] of [...own.children].entries()){
        node.style.left=pos(strokes,i);
        const error=strokes[i]-reference[i];
        const relation=Math.abs(error)<=step()*[.32,.23,.16][k]?'same':error<0?'early':'late';
        node.classList.add('rp-'+relation);
        node.setAttribute('aria-label',(i+1)+'번째 '+names[sequence[i]]+' · '+(relation==='same'?'나란히':relation==='early'?'짧은 간격':'긴 간격'));
      }
      own.setAttribute('aria-label','내가 친 박자 '+strokes.length+'개');
      tempo.textContent=slow?'원래 빠르기':'천천히';
      tempo.setAttribute('aria-pressed',String(slow));
    }
    function clear(){
      for(const t of timers)clearTimeout(t);
      timers=[];animation?.cancel();animation=null;
      for(const el of [target,own,keys,tracks])el.querySelectorAll('.rp-pulse').forEach(n=>n.classList.remove('rp-pulse'));
      needle.hidden=true;playing=false;guide.textContent='친구 박자 듣기';
    }
    function pause(announce){
      clear();previous=null;line=[];paint(last||[]);
      if(announce)tip.textContent='한 번 더 두드려 봐요. 처음 소리부터예요.';
    }
    function blink(item){
      item.classList.add('rp-pulse');timers.push(setTimeout(()=>item.classList.remove('rp-pulse'),170));
    }
    function partner(index,hear){
      blink(kids[index%2]);blink(target.children[index]);
      if(hear)sound.hit(sequence[index]);
    }
    function markBeats(hear){
      const reference=goal();
      const length=sum(reference);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        needle.hidden=false;
        const frames=[...target.children].map((b,i)=>({left:b.style.left,offset:sum(reference.slice(0,i+1))/length}));
        animation=needle.animate(frames,{duration:length,easing:'linear',fill:'forwards'});
      }
      partner(0,hear);
      for(let i=1;i<count;i++){
        const delay=sum(reference.slice(0,i+1));
        timers.push(setTimeout(()=>partner(i,hear),delay));
      }
      timers.push(setTimeout(()=>{
        needle.hidden=true;animation?.cancel();animation=null;
        if(hear){playing=false;guide.textContent='친구 박자 듣기';tip.textContent='첫 소리를 치면 빛이 출발해요.';}
      },length+190));
    }
    function demonstrate(){
      pause(false);playing=true;paint([]);guide.textContent='그만 듣기';
      tip.textContent='친구와 위쪽 불빛을 따라가요.';markBeats(true);
    }
    function strike(kind,stamp){
      if(playing)pause(false);
      if(previous!==null&&stamp-previous>3000)pause(false);
      sound.hit(kind);blink(pads[Number(kind==='rim')]);
      const index=line.length;
      if(kind!==sequence[index]){
        if(index===0){
          clear();paint([]);blink(target.firstElementChild);blink(pads[Number(kind==='rim')]);
          tip.textContent='첫 박은 '+names[sequence[0]]+'예요. 처음부터 다시 쳐요.';return;
        }
        tip.textContent='멈춘 자리에서 '+names[sequence[index]]+' 소리를 찾아요.';return;
      }
      if(index===0){
        clear();paint([]);markBeats(false);blink(pads[Number(kind==='rim')]);
      }
      const ms=index===0?0:Math.max(1,Math.round(stamp-previous));
      previous=stamp;line.push(ms);paint(line);
      blink(own.children[index]);
      if(line.length<count){
        tip.textContent=names[sequence[index+1]]+' 소리를 이어요.';return;
      }
      const gaps=line.map((m,i)=>m-gap(i));
      let changed=1;
      for(let i=2;i<count;i++)if(Math.abs(gaps[i])>Math.abs(gaps[changed]))changed=i;
      const diff=gaps[changed],wide=Math.abs(diff)>step()*[.32,.23,.16][k];
      const beat=['첫','둘째','셋째','넷째','다섯째'][changed];
      const when=k===2?(Math.abs(diff)/1000).toFixed(2)+'초':'조금';
      tip.textContent=wide?beat+' 박을 '+when+(diff>0?' 일찍 쳐 봐요.':' 늦게 쳐 봐요.'):'친구와 나란히 울렸어요!';
      last=line;line=[];previous=null;keep();
    }
    function suspend(){if(dialog.open)pause(true);}
    dialog.addEventListener('close',()=>{
      listeners.abort();clear();dialog.remove();entry.focus({preventScroll:true});
      const r=entry.getBoundingClientRect();
      if(r.bottom>innerHeight||r.top<0)entry.scrollIntoView({block:'center',behavior:'instant'});
    },{once:true});
    window.addEventListener('blur',suspend,{signal});
    window.addEventListener('pagehide',suspend,{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();},{signal});
    tip.textContent=old?'전에 친 박자가 아래에 있어요. 다시 쳐 봐요.':
      last?'위는 친구, 아래는 내 박자예요. 첫 소리부터 다시 쳐 봐요.':'첫 소리를 치면 빛이 출발해요.';
    entry.after(dialog);paint(last||[]);dialog.showModal();pads[sequence[0]==='rim'?1:0].focus({preventScroll:true});
  }
  function drumGame({state,save,sound,controls,status,footer,done,cue=false}){
    const drum=el('div',{class:'rs-drum',role:'group','aria-label':'탐험대의 소고'});
    const skin=el('img',{class:'rs-drumskin',alt:'',width:440,height:440,src:BO.redSeaImages?.drum || 'assets/red-sea/drum.webp'});
    skin.addEventListener('error',()=>skin.remove(),{once:true});drum.append(skin);
    const pads={};
    const row=el('div',{class:'rs-beats','aria-label':'장단 진행'});
    const label=el('strong',{class:'rs-wide'});
    const hear=el('button',{type:'button',class:'rs-control'},'장단 들어 보기');
    const challenge=el('button',{type:'button',class:'rs-control'});
    const slow=el('button',{type:'button',class:'rs-control'},'느리게 듣기');
    const replay=el('button',{type:'button',class:'rs-control'},'내 장단 듣기');
    const personal=songPage(sound,stop);
    const partners=['choeon','hyu'].map((who,i)=>app.pic(who+'-avatar','rs-reply',i?'휴':'최온'));
    const chorus=el('div',{class:'rs-chorus'},partners,label);
    let sequence,timers=[],lastHit=0;
    const practice=app.tapAfterDrag(el('button',{type:'button',class:'rs-control rs-pace',on:{click(){
      stop();rhythmStudy(practice,sequence,sound,state[timing()]);
    }}},'내 박자 견주기'));
    chorus.append(practice);
    const young=app.state.tier==='t1';
    function timing(){return advanced()?'echoTiming':'beatTiming';}
    function advanced(){return Number.isInteger(state.echoBeat);}
    function count(){return advanced()?state.echoBeat:state.beat;}
    function stop(){
      timers.forEach(clearTimeout);timers=[];
      for(const pad of Object.values(pads))pad.classList.remove('hit','rs-again');
      for(const friend of partners)friend.classList.remove('rs-sing');
      for(const mark of row.children)mark.classList.remove('sounding');
    }
    function flash(kind,index,answer=false){
      const pad=pads[kind],mark=row.children[index];
      pad.classList.add('hit');if(mark)mark.classList.add('sounding');
      timers.push(setTimeout(()=>{pad.classList.remove('hit');if(mark)mark.classList.remove('sounding');},175));
      if(answer){
        const friend=partners[index%2];
        friend.classList.add('rs-sing');
        timers.push(setTimeout(()=>friend.classList.remove('rs-sing'),210));
      }
      sound.hit(kind);
    }
    function play(space=young?570:430,answer=false){
      stop();lastHit=0;
      const rhythm=state[timing()];
      let delay=0;
      sequence.forEach((kind,i)=>{
        const gap=Array.isArray(rhythm)?rhythm[i]:0;
        if(i)delay+=answer&&Number.isFinite(gap)&&gap>=190&&gap<=1200?gap:space;
        if(i===0)flash(kind,i,answer);
        else timers.push(setTimeout(()=>flash(kind,i,answer),delay));
      });
    }
    function render(message){
      sequence=advanced()?echo:basic;
      label.textContent=advanced()?'탐험대 메아리 장단':
        count()&&count()<sequence.length?count()+' / 3 · 다음은 '+names[sequence[count()]]:'탐험대 장단';
      row.replaceChildren(...sequence.map((kind,i)=>{
        const known=!advanced()||i<count();
        return el('span',{class:i<count()?'struck':''},known?names[kind]:String(i+1));
      }));
      replay.hidden=count()!==sequence.length;
      practice.hidden=replay.hidden;label.hidden=!replay.hidden;
      slow.hidden=!replay.hidden;
      challenge.hidden=state.beat!==basic.length;
      personal.entry.hidden=challenge.hidden&&!personal.has();
      challenge.textContent=advanced()?'메아리 다시 듣고 도전하기':'메아리 장단 도전';
      // 아이 흉내 25판 (12-17), 홍해 본편 8~10세(cue): 세 박 장단이 남은 동안 다음에 칠 곳 하나만 금빛 (red-sea.css).
      // 메아리 장단은 외워서 치는 놀이라 표시하지 않는다.
      if(cue)for(const kind in pads)pads[kind].toggleAttribute('data-rs-todo',!advanced()&&count()<sequence.length&&sequence[count()]===kind);
      status.textContent=message;
    }
    // 아이 흉내 44판 (12-17), 8~10세(cue): 장단을 다 친 뒤 손을 멈추면 금빛 일지 단추를 화면 안으로 올린다
    // (44판은 일지 단추가 이야기 카드 아래 화면 밖이라 메아리 장단만 거듭 눌렀다). 치는 동안은 칠 곳을 움직이지 않는다
    // (3차 '타점 고정'). 칠 곳이나 다른 단추를 누르면(stop) 올리지 않고, 다 친 뒤 칠 곳을 더 두드리면 손을 멈춘 뒤에 올린다.
    function reveal(){
      if(!cue||done.hidden||!done.isConnected||document.querySelector('dialog[open]'))return;
      const box=done.getBoundingClientRect();
      if(box.top>=0&&box.bottom<=innerHeight-1)return;
      done.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
    // 고침 120 (12-20 좁은 화면 봇 216판, 8~10세 280×520): 세로 320×568 이하 좁은 휴대폰에서는 소고를 연 그때 아래쪽이 화면 밖이라,
    // 첫 박 '가운데'를 친 뒤 금빛이 옮겨 간 '가장자리'가 보이지 않았다. 봇은 반쯤 보이는 '가운데'만 11번 치다 멈췄다.
    // 8~10세(cue)는 장단이 남은 동안 손을 멈추면 두 칠 곳 가운데 화면 밖이 있을 때 소고를 화면 안으로 올린다.
    // 치는 동안은 칠 곳을 움직이지 않는다 (3차 '타점 고정'. 다음 박을 치면 stop()이 올리기를 거둔다).
    function showDrum(){
      if(!cue||count()>=sequence.length||!drum.isConnected||document.querySelector('dialog[open]'))return;
      if(Object.values(pads).every(pad=>{const box=pad.getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight-1;}))return;
      drum.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
    function tap(kind){
      stop();
      const i=count();flash(kind,i);
      if(i===sequence.length){if(cue)timers.push(setTimeout(reveal,1300));return;}
      if(kind!==sequence[i]){
        // 작은 화면에서는 긴 피드백이 악기 아래로 밀려도 손 옆에 한 줄이 남는다.
        label.textContent=advanced()?(i+1)+'번째 박 · 다시 듣기':(i?'다음은 ':'처음은 ')+names[sequence[i]];
        if(!advanced())pads[sequence[i]].classList.add('rs-again');
        status.textContent=advanced()?'여기서 한 번 더. 장단을 다시 들어 봐.':'이어서 '+names[sequence[i]]+'를 두드려 봐.';
        if(cue)timers.push(setTimeout(showDrum,1300));
        return;
      }
      const at=performance.now(),key=timing();
      const history=Array.isArray(state[key])?state[key].slice(0,i):[];
      history[i]=lastHit?Math.max(190,Math.min(1200,Math.round(at-lastHit))):0;
      lastHit=at;state[key]=history;
      if(advanced())state.echoBeat++;else state.beat++;
      save();
      const complete=count()===sequence.length;
      render(complete?'장단이 이어졌어! 최온과 휴가 내 장단에 답해 줘.':'다음 박자를 두드려 봐.');
      if(complete)timers.push(setTimeout(()=>{play(430,true);if(cue)timers.push(setTimeout(reveal,900));},420));
      else if(cue)timers.push(setTimeout(showDrum,1300));
    }
    for(const kind of ['center','rim']){
      const pad=el('button',{type:'button',class:'rs-pad rs-'+kind,'aria-label':names[kind]+' 치기',on:{click:()=>tap(kind)}},names[kind]);
      pads[kind]=pad;drum.append(pad);
    }
    drum.addEventListener('click',event=>{
      if(event.target!==drum)return;
      const box=drum.getBoundingClientRect();
      const radius=Math.hypot((event.clientX-box.left)/box.width-.5,(event.clientY-box.top)/box.height-.5);
      if(radius<=.5)tap(radius<=.31?'center':'rim');
    });
    hear.addEventListener('click',()=>play());
    slow.addEventListener('click',()=>play(780));
    replay.addEventListener('click',()=>play(430,true));
    challenge.addEventListener('click',()=>{
      stop();state.echoBeat=0;delete state.echoTiming;save();render('빛나는 자리를 기억하고 다섯 박자를 따라 해 봐.');play();
    });
    controls.append(chorus,el('div',{class:'rs-instrument'},drum,el('div',{class:'rs-rhythm-guide'},row,hear,slow,replay,challenge)),personal.entry);
    footer.append(done);
    render(count()===((advanced()?echo:basic).length)?'장단이 이어졌어!':
      advanced()?'다섯 박자를 다시 듣고 이어서 두드려 봐.':'가운데와 가장자리에서 다른 소리가 나. 장단을 듣고 따라 두드려 봐.');
    return stop;
  }
  BO.redSeaPlay={instrument,walkingButton,drumGame,songPage};
})();

/* 기존 배포본의 홍해 두 편, 장절과 자막. 영상은 열 때만 요청한다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const chapters = [
    { at: 0,  title: '바로의 병거', ref: '출 14:6-10', text: '이스라엘 백성이 떠나자 바로가 병거를 이끌고 뒤쫓았어요. 애굽 군대는 바닷가에 진을 친 백성을 따라잡았어요.' },
    { at: 6,  title: '두 진영 사이', ref: '출 14:19-20', text: '백성 앞에 있던 구름 기둥이 뒤로 옮겨 갔어요. 그날 밤 두 진영 사이에 구름이 섰어요.' },
    { at: 11, title: '밤새 불어온 동풍', ref: '출 14:21', text: '모세가 바다를 향해 손을 뻗었어요. 하나님이 밤새 동쪽에서 거센 바람을 보내시자 물이 물러나고 마른 길이 드러났어요.' },
    { at: 17, title: '바다 가운데 난 길', ref: '출 14:22', text: '백성이 바다 한가운데를 걸어갔어요. 길 양옆에는 바닷물이 벽처럼 서 있었어요.' },
    { at: 26, title: '뒤따라 들어온 병거', ref: '출 14:23-25', text: '애굽 군대도 말을 몰아 그 길로 들어왔어요. 하지만 하나님이 이스라엘을 위해 싸우셨어요.' },
    { at: 31, title: '건너편 기슭에서', ref: '출 14:26-27', text: '새벽빛이 비쳤어요. 하나님이 말씀하신 대로 모세가 다시 바다를 향해 손을 뻗었어요.' },
    { at: 35, title: '바닷물이 돌아오다', ref: '출 14:27-28', text: '양쪽에서 물이 돌아왔어요. 백성을 뒤따라 바다로 들어온 애굽의 병거와 군대가 물에 잠겼어요.' },
    { at: 43, title: '바다 건너편의 아침', ref: '출 14:29-31', text: '이스라엘 백성은 무사히 건넜어요. 그날 백성은 하나님이 애굽 군대의 손에서 자신들을 구해 주신 것을 보았어요.' }
  ];
  const scenes = [
    { at: 0, label: '가족', title: '가족의 첫걸음', ref: '출 14:22',
      text: '가족들이 물벽 사이로 들어서요. 발아래에는 마른 길이 이어져요.' },
    { at: 6, label: '가축', title: '소와 양이 건너는 길', ref: '출 12:38, 14:22',
      text: '백성과 함께 나온 소와 양도 마른 길을 따라 걸어요.' },
    { at: 12, label: '짐', title: '애굽에서 받은 은금과 옷', ref: '출 12:35–36, 14:22',
      text: '백성은 애굽에서 은금 물품과 옷을 받아 길을 떠났어요.' },
    { at: 18, label: '합류', title: '여러 줄이 한 기슭으로 모이다', ref: '출 14:22',
      text: '여러 줄로 걷던 사람들이 한데 모여요. 모두 같은 건너편 기슭으로 향해요.' },
    { at: 24, label: '대행렬', title: '끝을 가늠하기 힘든 대행렬', ref: '출 12:37–38, 14:22',
      text: '가까이 걷는 사람들 너머로 가축과 무리가 보여요. 먼 굽이까지 행렬이 이어져요.' }
  ];
  const button=(text,act,cls)=>el('button',{type:'button',class:cls,on:{click:act}},text);
  const clock=seconds=>'0:'+String(Math.floor(seconds)).padStart(2,'0');
  const still='./assets/red-sea/crowd-21.webp';
  // 영상 21초의 어린아이, 소, 양. 확대 창의 왼쪽 위는 원본의 (10%, 36%), 너비와 높이는 64%.
  const subjects=[
    {name:'아이',x:32,y:77,clue:'옷을 두 팔로 안고 걸어요.',chapter:0},
    {name:'소',x:53,y:56,clue:'긴 꼬리와 굽은 뿔이 보여요.',chapter:1},
    {name:'양',x:18,y:62,clue:'하얀 털을 가진 양이 길을 따라 걸어요.',chapter:1}
  ];
  function collected(){return Number.isInteger(app.state.redSeaPhotos)?app.state.redSeaPhotos&7:0;}
  function album(open){
    const group=el('div',{class:'rs-prints'});
    subjects.forEach(({name,x,y},i)=>{
      if(!(collected()&(1<<i)))return;
      const print=button(name+' · 다시 찾기',()=>open(i),'rs-print');
      print.dataset.subject=String(i);
      const photo=el('span',{class:'rs-print-view','aria-hidden':'true'});
      photo.style.backgroundImage='url("'+still+'")';
      photo.style.backgroundPosition=((x-15)/.7)+'% '+((y-15)/.7)+'%';
      print.prepend(photo);group.append(print);
    });
    return group;
  }
  function observe(container,selected,back){
    const young=app.state.tier==='t1',older=app.state.tier==='t3';
    const subject=subjects[selected];
    const caption=el('strong',{tabindex:'-1'},older?'누구의 모습일까요? '+subject.clue:'‘'+subject.name+(subject.name==='양'?'’은':'’는')+' 어디에 있을까요?');
    const note=el('p',{role:'status'},older?'그림에서 직접 짚어 봐요.':subject.clue);
    const image=el('img',{src:still,alt:'물벽 옆 마른 길을 양과 소가 걷고 옷을 안은 아이가 따라가는 모습'});
    const frame=el('div',{class:'rs-closeup',role:'group','aria-label':'합류 장면에서 같은 모습 찾기'},image);
    const close=button('행렬로 돌아가기',back,'rs-control');
    const help=button('찾을 곳 표시하기',()=>{frame.classList.remove('rs-unmarked');help.hidden=true;points[0].focus();},'rs-control');
    help.hidden=!older;
    const choose=(i)=>{
      if(i!==selected){
        note.textContent=(subjects[i]?subjects[i].name+'도 보이네요. ':'')+subject.clue+' 다시 살펴봐요.';
        if(points[i])points[i].classList.add('rs-tried');
        return;
      }
      const repeat=collected()&(1<<i);
      app.state.redSeaPhotos=collected()|(1<<i);app.save();
      points[i].classList.add('rs-found');frame.classList.remove('rs-unmarked');
      note.textContent=subject.name+(repeat?' 사진을 다시 찾았어요.':' 사진을 홍해 탐험 일지에 담았어요!');
      caption.textContent='휴의 행렬 사진 · '+subjects.filter((_,n)=>collected()&(1<<n)).length+' / 3';
      help.hidden=true;
      frame.classList.add('rs-shutter');
      points.forEach(b=>{b.disabled=true;});
      close.focus({preventScroll:true});
    };
    const points=subjects.map(({x,y,name},i)=>{
      const b=button('',()=>choose(i),'rs-spot');
      b.style.left=((x-10)/.64)+'%'; b.style.top=((y-36)/.64)+'%';
      b.setAttribute('aria-label',name+' 사진 찍기');
      if(young)b.textContent=name;
      frame.append(b);return b;
    });
    if(older)frame.classList.add('rs-unmarked');
    frame.addEventListener('click',event=>{
      if(!event.target.closest('button')&&!frame.classList.contains('rs-shutter'))choose(-1);
    });
    image.addEventListener('error',()=>{note.textContent='사진을 열지 못했어요. 행렬로 돌아가 다시 열어 보세요.';});
    container.replaceChildren(el('p',{class:'rs-credit'},'『탐험대 이야기』 휴의 관찰경 · 행렬 0:21'),caption,
      frame,note,el('div',{class:'rs-film-row'},close,help));
    caption.focus({preventScroll:true});
  }
  function open(back,muted,initial){
    const preferences={muted:!!muted,volume:1};
    function show(crowd,returnTo,starting){
      const list=crowd?scenes:chapters;
      const title=crowd?'홍해를 건너는 대행렬':'홍해를 건너다';
      const source=crowd?(BO.crossingCrowdFilm||'./assets/red-sea/crossing-crowd.mp4'):(BO.redSeaFilm||'./assets/red-sea/red-sea.mp4');
      const video=el('video',{class:'sea-film',controls:true,playsinline:true,preload:'auto',
        'aria-label':crowd?'홍해를 건너는 다섯 장면':'바로의 추격부터 홍해를 건넌 아침까지'});
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const controller=new AbortController();
      let active=-1,closed=false,restoreView=null;
      const ref=el('span'),count=el('span'),chapter=el('h2'),line=el('p',{class:'sea-line'});
      const heading=el('h1',{tabindex:'-1'},title);
      const prev=button('이전 장면',()=>seek(active-1),'rs-control');
      const next=button('다음 장면',()=>seek((active+1)%list.length),'rs-control');
      const playPause=button('재생',()=>{if(video.paused)play();else video.pause();},'rs-play');
      const retry=button('다시 불러오기',load,'rs-control');
      const error=el('p',{role:'alert',class:'rs-film-error',hidden:true},'영상이 열리지 않았어요. ',retry);
      const loading=el('p',{role:'status',class:'rs-loading'},'영상을 불러오고 있어요.');
      const crowdButton=button('건너는 행렬 자세히 보기',visitCrowd,'rs-primary');
      const restart=button('처음부터 다시 보기',()=>seek(0,true),'rs-replay');
      const choices=list.map((ch,i)=>{
        const b=button('',()=>{seek(i);frame.scrollIntoView({block:'nearest'});},'rs-chapter');
        b.append(el('span',{},ch.label||ch.title),el('small',{},clock(ch.at)));
        if(crowd)b.setAttribute('aria-label',ch.label+', '+ch.at+'초');
        else b.append(el('small',{class:'rs-ch-ref'},ch.ref));
        return b;
      });
      const closeButton=button(crowd&&starting===undefined?'홍해 영상으로 돌아가기':'홍해 본편으로 돌아가기',close,'rs-film-back');
      closeButton.prepend(app.icon('back'));
      const nav=el('nav',{class:'rs-film-nav'},closeButton,restart);
      const sheet=el('section',{class:'rs-film-sheet'},
        el('div',{class:'rs-film-locator'},ref,count),
        el('div',{class:'sea-caption','aria-live':'polite','aria-atomic':'true'},chapter,line));
      const pick=el('div',{class:'rs-chapters',role:'group','aria-label':'장면 고르기'},choices);
      const frame=el('div',{class:'rs-film-frame'},heading,video,loading,error,
        el('div',{class:'rs-film-row'},playPause,crowd?null:crowdButton));
      const body=el('div',{class:'rs-film-body'},frame,sheet);
      const screen=el('section',{class:'screen rs-film-screen '+(crowd?'crowd-screen':'sea-screen')},
        nav,body);
      const lab=el('div',{class:'rs-loupe',hidden:true});
      const targets=subjects.map(({name},i)=>button(name+' 찾기',()=>look(i),'rs-control'));
      if(crowd){
        sheet.append(pick,el('div',{class:'rs-hunt'},
          el('b',{},'『탐험대 이야기』 행렬 속 사진 찍기'),
          el('p',{},'하나를 골라 합류하는 장면에서 찾아봐요.'),
          el('div',{class:'rs-film-row'},targets)));
        sheet.append(BO.familyFilm.entry(()=>{
          const playing=!video.paused;
          video.pause();
          return {muted:video.muted||video.volume===0,leave(){
            finished();
            if(closed||!video.isConnected)return;
            if(playing)play();
            // 고침 111: 가족 사진으로 행렬의 할 일을 다 마쳤으면 금빛 나가는 단추로 돌아간다 (맨 위라 창을 닫은 뒤 화면이 그 단추까지 올라간다).
            if(screen.hasAttribute('data-finished'))return closeButton;
            return playing?playPause:undefined;
          }};
        }));
        screen.append(lab);
      }else sheet.append(el('div',{class:'rs-film-row'},prev,next),el('h3',{},'장면 고르기'),pick);
      function markPhotos(){
        targets.forEach((b,i)=>{b.textContent=subjects[i].name+' 찾기'+(collected()&(1<<i)?' ✓':'');});
        finished();
      }
      // 아이 흉내 22판 (12-17), 8~10세: 행렬에서 할 일(아이·소·양 찾기와 한 가족 사진)을 다 마친 뒤에는 금빛을 나가는 단추 하나에만 둔다
      // (행렬 → 홍해 영상 → 홍해 본편). 다 마친 가족 사진 단추와 '처음부터 다시 보기'의 금빛을 거둔다. 다 마치기 전은 그대로.
      // 고침 75 (12-18, 아이 흉내 79·80판): 11세 이상도 다 마친 뒤에는 같다 (다 마친 가족 사진 단추가 금빛으로 남아 거듭 열었다).
      function finished(){
        screen.toggleAttribute('data-finished',collected()===(1<<subjects.length)-1&&BO.familyFilm.done());
      }
      markPhotos();
      function look(index){
        const playing=!video.paused;
        video.pause();nav.hidden=body.hidden=true;
        lab.hidden=false;
        restoreView=()=>{
          restoreView=null;lab.hidden=true;lab.replaceChildren();markPhotos();
          nav.hidden=body.hidden=false;
          // 고침 111 (아이 흉내 157·158판 둘째, 12-19): 마지막 찾기를 마치고 돌아오면 전에는 그 찾기 단추로 내려가, 다 마친 뒤 하나 남은
          // 금빛 나가는 단추('홍해 영상으로 돌아가기', 맨 위)가 화면 위로 밀려났다 (844×390·844×340·568×320·390×664, 세 나이 모두).
          // 봇은 진한 장면 칩만 거듭 누르다 '같은 화면 10번'에 멈췄다. 다 마쳤으면 그 나가는 단추로 돌아간다. 다 마치기 전은 그대로다.
          if(screen.hasAttribute('data-finished')){closeButton.focus({preventScroll:true});closeButton.scrollIntoView({block:'nearest'});}
          else targets[index].focus();
          if(playing)play();
        };
        observe(lab,index,restoreView);
      }
      function sync(){
        if(closed)return;
        const time=video.currentTime;
        let index=list.length-1;
        while(index>0&&time<list[index].at)index--;
        if(active!==index){
          active=index;
          chapter.textContent=list[index].title;
          ref.textContent=(crowd?'상상으로 그린 모습 · ':'')+list[index].ref;
          line.textContent=list[index].text;
          count.textContent=(index+1)+' / '+list.length;
          prev.disabled=!index||video.readyState<1;
          next.textContent=index===list.length-1?'첫 장면':'다음 장면';
          choices.forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','time');else b.removeAttribute('aria-current');});
          if(!crowd)crowdButton.classList.toggle('rs-here',index===3);
        }
        playPause.textContent=video.ended?'다시 재생':video.paused?'재생':'일시정지';
      }
      function ready(value){
        for(const b of [restart,playPause,next,...choices])b.disabled=!value;
        prev.disabled=!value||!active;
      }
      function play(){
        if(!closed&&!restoreView&&!document.hidden)video.play()?.catch(sync);
      }
      function seek(i,replay=false){
        if(!list[i]||video.readyState<1)return;
        const wasPlaying=!video.paused;
        video.currentTime=list[i].at;
        sync();
        if(replay||wasPlaying)play();
      }
      function visitCrowd(){
        const playing=!video.paused,position=video.currentTime;
        video.pause();remember();
        show(true,()=>{
          app.show(screen);finished();
          applySound();
          if(video.currentTime!==position&&video.readyState>=1)video.currentTime=position;
          sync();crowdButton.focus({preventScroll:true});
          if(playing)play();
        });
      }
      function remember(){
        if(window.OnyouCampaign?.sound()===false){preferences.muted=true;return;}
        preferences.muted=video.muted;preferences.volume=video.volume;
      }
      function applySound(){
        video.muted=window.OnyouCampaign?.sound()===false||preferences.muted;
        video.volume=preferences.volume;
      }
      function close(){
        if(closed)return;
        closed=true;controller.abort();remember();
        video.pause();video.removeAttribute('src');video.load();returnTo();
      }
      const track=video.addTextTrack('captions','한국어 장면 설명','ko');
      track.mode='hidden';
      track.addEventListener('cuechange',sync);
      video.addEventListener('loadedmetadata',()=>{
        if(closed)return;
        if(window.VTTCue&&track.cues&&!track.cues.length)list.forEach((ch,i)=>{
          track.addCue(new VTTCue(ch.at,list[i+1]?.at||video.duration,ch.text));
        });
        ready(true);sync();
      });
      video.addEventListener('loadeddata',()=>{loading.hidden=true;});
      video.addEventListener('error',()=>{
        if(!closed){ready(false);error.hidden=false;loading.hidden=true;}
      });
      for(const event of ['timeupdate','seeking','seeked','play','pause','ended'])video.addEventListener(event,sync);
      document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();},{signal:controller.signal});
      document.addEventListener('keydown',e=>{
        if(e.key!=='Escape'||e.defaultPrevented||!screen.isConnected||document.fullscreenElement)return;
        e.preventDefault(); if(restoreView)restoreView();else close();
      },{signal:controller.signal});
      function load(){
        ready(false);error.hidden=true;loading.hidden=false;
        applySound();video.src=source;
        if(!reduced&&starting===undefined)play();
      }
      app.show(screen);sync();heading.focus({preventScroll:true});load();
      if(Number.isInteger(starting))look(starting);
    }
    show(Number.isInteger(initial),back,initial);
  }
  app.redSeaFilmPlayer={open,album};
})();
