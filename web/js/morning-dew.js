/* 출 16장 관찰경. 무음 영화는 눌렀을 때만 연다. 그릇은 탐험대 수첩 장식이다. */
(function(){
  'use strict';
  const {el}=BO.app2d;
  const make=(text,click,cls='')=>el('button',{class:cls,type:'button',on:{click}},text);
  const seconds=n=>'0:'+String(Math.floor(n)).padStart(2,'0');
  const notes=[
    '해가 뜨고 장막 사이 이슬이 빛나요.',
    '이슬이 걷히면 땅에 무엇이 남을까요?',
    '땅에 작은 알갱이가 보여요. 그릇의 띠도 살펴봐요.'
  ];
  function mount(controls,book,onStamp){
    const label=()=>book.dewStripe===true?'아침 다시 보기 · 10초':'광야의 아침 · 10초';
    const trigger=make(label(),open,'dew-open');
    controls.append(trigger);
    function open(){
      const parent=trigger.closest('dialog');
      if(!parent?.open||parent.querySelector('.dew-view[open]'))return;
      const d=el('dialog',{class:'dew-view','aria-label':'광야의 아침'});
      // 아이 흉내 28판 (12-17): 8~10세 광야 관찰경에서 연 창은 그릇 무늬를 찾으면 금빛이 '돌아가기' 하나다 (morning-dew.css).
      // 고치기 전에는 봇이 무늬를 찾은 뒤에도 '영상 보기'와 '무늬 찾기'만 오가며 4분 넘게 창에 머물렀다.
      d.toggleAttribute('data-young',parent.classList.contains('wf-young'));
      const found=()=>d.toggleAttribute('data-found',book.dewStripe===true);
      const close=make('돌아가기',()=>d.close(),'dew-exit');
      const header=el('div',{class:'dew-head'},el('strong',{},'탐험대 관찰경 · 출 16장'),close);
      const video=el('video',{playsinline:true,preload:'auto','aria-label':'광야의 아침, 소리 없는 10초 영상','aria-describedby':'dew-description'});
      video.muted=video.defaultMuted=true;
      const description=el('p',{id:'dew-description','aria-live':'polite'},'아침 풍경을 불러오고 있어요.');
      const timer=el('span',{class:'dew-time','aria-hidden':'true'},'0:00 / 0:10');
      const seek=el('input',{type:'range',min:'0',max:'10',step:'0.05',value:'0','aria-label':'아침 영상 위치'});
      let disposed=false,loaded=false,failed=false,chapter=-1,manual=false;
      const play=make('멈추기',()=>video.paused?start():pause(),'dew-toggle');
      const before=make('이슬',()=>go(1.2));
      const after=make('알갱이',()=>{
        if(chapter!==2){go(8.65);return;}
        pause();
        controlsBox.hidden=true;
        stamp.hidden=false;
        patterns[0].focus({preventScroll:true});
      });
      const back=make('영상 보기',()=>{
        stamp.hidden=true;
        controlsBox.hidden=false;
        after.focus({preventScroll:true});
      });
      const strip=el('div',{class:'dew-strip'},play,before,after);
      const meter=el('div',{class:'dew-meter'},seek,timer);
      const controlsBox=el('div',{class:'dew-tools'},meter,strip,description);
      const choices=el('div',{class:'dew-choices',role:'group','aria-label':'그릇에서 본 띠를 골라요'});
      const clue=el('p',{role:'status',class:'dew-clue'});
      const stamp=el('div',{class:'dew-stamp'},el('strong',{},'탐험대가 그린 그릇이에요. 흰 테 바로 밑 무늬는?'),choices,clue,back);
      const panels=el('div',{class:'dew-side'},controlsBox,stamp);
      const card=el('div',{class:'dew-body'},el('div',{class:'dew-film'},video),panels);
      const names=['붉은 점','푸른 두 줄','노란 세모'];
      const patterns=names.map((name,i)=>{
        const b=make(name,()=>choose(i),'dew-option');
        b.prepend(el('span',{class:'dew-swatches dew-swatches-'+i,'aria-hidden':'true'}));
        b.setAttribute('aria-pressed',String(i===1&&book.dewStripe===true));
        return b;
      });
      choices.append(...patterns);
      if(book.dewStripe===true)clue.textContent='수첩의 그릇에 푸른 두 줄이 남아 있어요.';
      stamp.hidden=true;found();
      function choose(i){
        pause();
        patterns.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
        if(i!==1){
          clue.textContent=i===0?'동그란 점 대신 긴 띠를 찾아봐요.':'세모도 있네요! 흰 테 바로 밑은 몇 줄인가요?';
          return;
        }
        if(book.dewStripe!==true){book.dewStripe=true;onStamp();}
        trigger.textContent=label();found();
        clue.textContent=parent.classList.contains('mr-dialog') ?
          '수첩에 담았어요. 광야 본편을 열면 그릇에 두 줄이 생겨요.' :
          '두 줄을 담았어요. 기록을 마치면 지도·놀이의 그릇에 보여요.';
      }
      function update(){
        if(disposed||failed||!loaded)return;
        const n=video.currentTime;
        seek.value=String(n);
        timer.textContent=seconds(n)+' / 0:10';
        seek.setAttribute('aria-valuetext',Math.floor(n)+'초, 총 10초');
        const part=n<4?0:n<7?1:2;
        if(chapter!==part){chapter=part;description.textContent=notes[part];}
        if(after.textContent!==(part===2?'무늬 찾기':'알갱이'))after.textContent=part===2?'무늬 찾기':'알갱이';
        before.setAttribute('aria-pressed',String(part===0));
        after.setAttribute('aria-pressed',String(part===2));
      }
      function sync(){
        if(!disposed&&!failed)play.textContent=video.ended?'다시 보기':video.paused?'계속 보기':'멈추기';
      }
      function pause(){
        manual=true;
        video.pause();sync();
      }
      function go(t){
        if(!loaded||failed)return;
        pause();
        video.currentTime=Math.min(video.duration,Math.max(0,t));
        update();
      }
      function error(){
        if(disposed)return;
        failed=true;
        video.pause();
        controlsBox.hidden=false;stamp.hidden=meter.hidden=before.hidden=after.hidden=true;
        play.textContent='다시 열기';
        description.textContent='영상을 열 수 없어요. 돌아가서 두 기록을 포개 볼 수 있어요.';
      }
      function start(){
        if(disposed)return;
        manual=false;
        if(failed){
          failed=loaded=false;
          chapter=-1;
          meter.hidden=before.hidden=after.hidden=false;
          video.load();
          description.textContent='다시 불러오고 있어요.';
        }else if(video.ended)video.currentTime=0;
        video.play().catch(e=>{
          if(disposed||manual||failed||e.name==='AbortError')return;
          if(e.name==='NotAllowedError'){play.textContent='재생하기';return;}
          error();
        });
      }
      function hold(){if(document.hidden)pause();}
      function dispose(){
        if(disposed)return;
        disposed=true;
        observer.disconnect();
        parent.removeEventListener('close',dismiss);
        document.removeEventListener('visibilitychange',hold);
        window.removeEventListener('pagehide',pause);
        window.removeEventListener('blur',pause);
        video.pause();video.removeAttribute('src');video.load();d.remove();
        if(trigger.isConnected&&parent.open)trigger.focus({preventScroll:true});
      }
      function dismiss(){if(d.open)d.close();dispose();}
      // 해시 이동으로 부모 화면이 통째로 바뀌어도 재생과 창 이벤트를 남기지 않는다.
      const observer=new MutationObserver(()=>{if(!d.isConnected)dispose();});
      observer.observe(document.getElementById('app'),{childList:true,subtree:true});
      d.addEventListener('close',dispose,{once:true});
      parent.addEventListener('close',dismiss);
      window.addEventListener('blur',pause);
      window.addEventListener('pagehide',pause);
      document.addEventListener('visibilitychange',hold);
      seek.addEventListener('input',()=>go(Number(seek.value)));
      for(const key of ['timeupdate','seeked','ended'])video.addEventListener(key,update);
      for(const key of ['play','pause','ended'])video.addEventListener(key,sync);
      video.addEventListener('loadedmetadata',()=>{
        if(disposed||failed)return;
        loaded=true;
        seek.max=String(video.duration);
        before.disabled=after.disabled=seek.disabled=false;
        update();
      });
      video.addEventListener('error',error);
      before.disabled=after.disabled=seek.disabled=true;
      d.append(header,card);parent.append(d);d.showModal();play.focus({preventScroll:true});
      video.src='assets/wilderness/morning-dew.mp4';
      start();
    }
  }
  BO.morningDew={mount};
})();
