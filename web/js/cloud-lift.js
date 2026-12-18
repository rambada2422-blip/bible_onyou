/* 출 40장. 영상 속 두 때를 따로 찍어 견준다. 조작은 탐험대의 카메라에만 적용한다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const make=(cls,text,click)=>el('button',{type:'button',class:cls,on:{click}},text);
  const phases=['머물 때','떠오른 뒤'];
  function phase(t){
    if(!Number.isFinite(t)||t<0||t>6)return -1;
    // 렌더링한 지붕선을 기준으로 초반은 맞닿고 3초부터는 구름 아래가 뚜렷하게 보인다.
    return t<1.8?0:t>=3?1:-1;
  }
  // toMap: '지도에서 두 때 찾기'로 닫을 때 부른다 (성막의 마지막 장이 지도의 지금 할 일을 보여 준다).
  function entry(saved,fx,toMap){
    // 저장에는 시각 두 개만 남긴다. 사진을 다시 볼 때 같은 원본에서 그린다.
    const times=phases.map((_,i)=>{
      const t=saved.cloudCuts?.[i];
      return phase(t)===i?t:null;
    });
    const count=()=>times.filter(t=>t!==null).length;
    const trigger=make('cl-open','',show);
    trigger.setAttribute('aria-haspopup','dialog');
    function label(){
      trigger.textContent='구름 관찰경 · 6초'+(count()?' · 사진 '+count()+'/2':'');
    }
    label();
    function show(){
      if(!trigger.isConnected||document.querySelector('.cl-view[open]'))return;
      const d=el('dialog',{class:'cl-view','aria-label':'성막 위의 구름 관찰경'});
      const close=make('cl-close','지도 보기',()=>d.close());
      const bar=el('div',{class:'cl-bar'},el('strong',{},'탐험대 카메라 · 출 40장'),close);
      const video=el('video',{playsinline:true,preload:'auto','aria-label':'성막과 구름의 움직임을 담은 소리 없는 모형 영상'});
      video.muted=video.defaultMuted=true;
      const next=el('p',{class:'cl-prompt',role:'status'});
      const clock=el('span',{class:'cl-time','aria-hidden':'true'});
      const timeline=el('input',{type:'range',min:0,max:6,step:.05,value:0,'aria-label':'구름 영상 위치'});
      const play=make('cl-play','재생',toggle);
      const earlier=make('','1초 전',()=>seek(video.currentTime-1));
      const later=make('','1초 뒤',()=>seek(video.currentTime+1));
      const snap=make('cl-snap','지금 찍기',capture);
      const head=el('div',{class:'cl-film'},video,clock);
      const strip=el('div',{class:'cl-control'},earlier,play,later);
      const photos=el('div',{class:'cl-cuts',role:'group','aria-label':'내가 찍은 두 때'});
      const cells=phases.map((name,i)=>{
        const canvas=el('canvas',{width:256,height:144,'aria-hidden':'true'});
        const note=el('span',{},name),button=make('cl-print','',()=>seek(times[i]));
        button.append(canvas,note);photos.append(button);
        return {button,canvas,note};
      });
      const side=el('div',{class:'cl-side'},timeline,strip,next,snap,photos);
      d.append(bar,el('div',{class:'cl-body'},head,side));
      let failed=false,ready=false,disposed=false,stamp=0,restore=[],pending=0,toward=false;
      // 끝 시각 그 자체에는 다음 프레임이 없다. 마지막 한 장 안쪽에서 멈춘다.
      const target=t=>Math.min(6-1/48,Math.max(0,t));
      const supportsFrames=typeof video.requestVideoFrameCallback==='function';
      let displayed=null,frameId=0,deadline=0;
      const hasPicture=()=>!supportsFrames||displayed!==null&&Math.abs(displayed-video.currentTime)<.055;
      function watch(){
        if(!supportsFrames||disposed||failed)return;
        frameId=video.requestVideoFrameCallback((_,info)=>{
          displayed=info.mediaTime;
          if(!ready)recover();
          if(video.paused)draw();
          watch();
        });
      }
      const listeners=new AbortController();
      const bind=(node,key,fn)=>node.addEventListener(key,fn,{signal:listeners.signal});
      const young=app.state.tier==='t1';
      function direction(){
        if(count()===2)return '두 장을 눌러 견줘 보세요. 사람들이 길을 떠난 때는 어느 쪽일까요?';
        if(young)return times[0]===null?'구름이 지붕에 닿아 보일 때 한 장 찍어요.':'구름과 지붕 사이로 산이 보일 때 한 장 더 찍어요.';
        if(count()===0)return '지붕을 기준으로 구름이 머물 때와 떠오른 뒤를 한 장씩 찍어요.';
        return times[0]===null?'처음에 지붕은 어떻게 보였나요?':'구름 아래로 멀리 보이는 풍경이 달라져요.';
      }
      function draw(){
        if(disposed)return;
        const t=Math.min(6,video.currentTime||0);
        clock.textContent=t.toFixed(1)+' / 6초';
        timeline.value=t;
        const scene=phase(t)===0?'구름이 지붕을 덮은 모습':phase(t)===1?'구름 아래 산이 보이는 모습':'지붕에서 구름이 떠오르는 중';
        timeline.setAttribute('aria-valuetext',t.toFixed(1)+'초 · '+scene);
        for(const b of [earlier,later,snap])b.disabled=!ready||video.seeking;
        if(video.paused&&!hasPicture())snap.disabled=true;
        // 길게 끄는 동안에도 손잡이는 잡은 채로 둔다.
        timeline.disabled=!ready;
        play.disabled=!failed&&!ready;
        snap.textContent=count()===2?'지도에서 두 때 찾기':'지금 찍기';
        play.textContent=failed?'재시도':video.ended||t>=5.97?'다시 보기':video.paused?'재생':'멈춤';
        cells.forEach(({button,note},i)=>{
          button.disabled=!ready||times[i]===null;
          const filled=times[i]!==null;
          button.dataset.photo=String(filled);
          note.textContent=phases[i]+(filled?' · '+times[i].toFixed(1)+'초':'');
        });
        // 8~10세 이야기(나이를 고른 게임): 지금 할 일 하나만 금빛이다 (cloud-lift.css). 아이 흉내 33판은 첫 사진 뒤에도
        // 늘 금빛인 '지금 찍기'를 구름이 뜨기 전에 거듭 눌러 (누를 때마다 영상이 멈춘다) 두 번째 사진까지 96초를 맴돌았다.
        // 남은 사진의 때가 화면에 있으면 '지금 찍기', 뒤에 있으면 '1초 뒤', 앞에 있으면 '1초 전'. 아이가 '재생'을 누르면 흐르는 동안 기다린다.
        // 34판은 금빛 '재생'을 누른 뒤 구름이 뜨기(3초) 전 금빛이 없는 동안 찍은 사진 칸을 눌러 처음으로 되감기를 되풀이했다.
        // '1초 뒤'는 누를 때마다 멈춰서 바로 다음 할 일을 보여 준다 (세 번이면 구름이 뜬다).
        if(young){
          const want=count()===2?-1:times[0]===null?0:1,here=phase(displayed===null?t:Math.min(6,displayed));
          const todo=failed?'play':!ready?'wait':want<0||here===want?'snap':want===0?'back':video.paused?'later':'wait';
          d.dataset.todo=todo;
          play.toggleAttribute('data-todo',todo==='play');
          earlier.toggleAttribute('data-todo',todo==='back');
          later.toggleAttribute('data-todo',todo==='later');
        }
      }
      function print(i){
        const canvas=cells[i].canvas;
        canvas.getContext('2d')?.drawImage(video,0,0,canvas.width,canvas.height);
      }
      function pause(){
        stamp++;
        video.pause();
        draw();
      }
      function seek(t){
        if(!ready||t===null)return;
        pause();
        video.currentTime=target(t);
        next.textContent=direction();draw();
      }
      function toggle(){
        if(failed){load();return;}
        if(!ready)return;
        if(!video.paused){pause();return;}
        if(video.currentTime>=5.97)video.currentTime=0;
        const attempt=++stamp;
        video.play().catch(()=>{
          if(disposed||failed||attempt!==stamp)return;
          next.textContent='재생을 한 번 더 누르거나 시간 막대를 움직여 보세요.';draw();
        });
      }
      function capture(){
        if(!ready||video.seeking||video.readyState<2)return;
        if(count()===2){toward=!!toMap;d.close();return;}
        pause();
        const t=target(displayed===null?video.currentTime:displayed),i=phase(t);
        if(i<0){
          const move=count()===0?'1초 전이나 1초 뒤를 살펴봐요.':
            times[0]===null?'1초 전을 눌러 지붕을 덮은 구름을 찾아요.':'1초 뒤를 눌러 구름 아래를 살펴봐요.';
          next.textContent='두 모습 사이예요. '+move;
          return;
        }
        if(times[i]!==null){
          next.textContent=count()===2?direction():'같은 때를 이미 찍었어요. '+direction();
          return;
        }
        print(i);times[i]=t;
        saved.cloudCuts=times.slice();app.save();label();fx('found');
        next.textContent=phases[i]+' 사진을 남겼어요. '+direction();
        draw();
      }
      function recover(){
        if(disposed||failed||ready||pending||video.seeking||video.readyState<2)return;
        if(!Number.isFinite(video.duration)||Math.abs(video.duration-6)>.08){error();return;}
        if(restore.length){
          const i=restore[0],t=target(times[i]);
          if(Math.abs(video.currentTime-t)>.003){
            video.currentTime=t;return;
          }
          if(!hasPicture())return;
          // 같은 이벤트에서 앞 장을 그린 직후 다음 장을 그리면 디코더가 앞 장을 한 번 더 반환할 수 있다.
          pending=requestAnimationFrame(()=>{
            pending=0;
            if(disposed||failed||video.seeking||video.readyState<2)return;
            print(i);restore.shift();recover();
          });
          return;
        }
        ready=true;clearTimeout(deadline);next.textContent=direction();draw();
      }
      function error(){
        if(disposed)return;
        failed=true;ready=false;cancelAnimationFrame(pending);pending=0;
        if(frameId)video.cancelVideoFrameCallback(frameId);
        clearTimeout(deadline);pause();
        next.textContent='영상을 열지 못했어요. 다시 시도하거나 지도에서 두 기록을 살펴보세요.';
      }
      function load(){
        failed=false;ready=false;
        restore=[0,1].filter(i=>times[i]!==null);
        next.textContent='모형 영상을 열고 있어요.';draw();
        video.src='assets/wilderness/cloud-lift.mp4';video.load();
        displayed=null;watch();
        deadline=setTimeout(()=>{if(!ready&&!document.hidden)error();},25000);
      }
      function dispose(){
        if(disposed)return;
        disposed=true;cancelAnimationFrame(pending);listeners.abort();observer.disconnect();
        clearTimeout(deadline);if(frameId)video.cancelVideoFrameCallback(frameId);
        pause();video.removeAttribute('src');video.load();d.remove();
        if(trigger.isConnected){
          // 고침 87 (12-18, 아이 흉내 99판): '지도에서 두 때 찾기'를 누르면 관찰경 단추가 아니라 지도의 지금 할 일로 간다.
          // 전에는 관찰경 단추로 돌아와, 14~19세 봇은 그 단추로 관찰경을 네 번 다시 열고 지도의 ＋는 찾지 못한 채 선택 장면으로 갔다.
          // '지도 보기'로 닫을 때는 전과 같다.
          if(toward)toMap();
          else {trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest'});}
        }
      }
      const observer=new MutationObserver(()=>{if(!d.isConnected)dispose();});
      bind(timeline,'input',()=>seek(Number(timeline.value)));
      for(const key of ['play','pause','timeupdate','seeking','ended'])bind(video,key,draw);
      for(const key of ['seeked','loadeddata','canplay'])bind(video,key,()=>{recover();draw();});
      bind(video,'error',error);
      bind(document,'visibilitychange',()=>{if(document.hidden)pause();});
      bind(window,'blur',pause);bind(window,'pagehide',pause);bind(d,'close',dispose);
      trigger.closest('.tent-ending').append(d);d.showModal();
      observer.observe(document.body,{subtree:true,childList:true});
      close.focus({preventScroll:true});load();
    }
    return trigger;
  }
  BO.cloudLift={entry};
})();
