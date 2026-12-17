// 출 14:22의 관찰용 모형. 기록에는 가족을 찍은 프레임 번호만 남긴다.
// 본편·대행렬은 새로 만들지 않고 원래 영상과 같은 위치로 돌아간다.
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const moments=[
    ['꾸러미를 안은 손','파란 옷의 아이가 천을 고쳐 안아요.','손에 안은 짐이 보여요.'],
    ['모래를 딛는 발','물벽 옆 마른 땅을 걸어요.','발밑을 살펴봐요.'],
    ['뒤돌아본 아이','아이가 곁에 있는 어른을 바라봐요.','아이가 어디를 보나요?'],
    ['긴 줄과 만난 가족','건너편을 향하는 긴 줄에 합류해요.','멀리서 본 길을 찾아요.']
  ];
  const shot=f=>f<60?0:f<120?1:f<192?2:3;
  const ranges=[[0,3],[0,1,3],[0,1,2,3]];
  const order=[[3,0],[1,3,0],[2,0,3,1]];
  const tier=()=>app.state.tier==='t1'?0:app.state.tier==='t3'?2:1;
  function read(k){
    const raw=app.state.seaSnapshots?.[k];
    const valid=f=>Number.isInteger(f)&&f>=0&&f<288;
    const photos=moments.map((m,i)=>{
      const f=raw?.photos?.[i];
      return ranges[k].includes(i)&&valid(f)&&shot(f)===i?f:null;
    });
    const full=ranges[k].every(i=>photos[i]!==null);
    const index=full&&Number.isInteger(raw?.index)&&raw.index>=0&&raw.index<=ranges[k].length?raw.index:0;
    return {photos,at:valid(raw?.at)?raw.at:0,index};
  }
  function entry(start){
    const k=tier();
    const refresh=()=>{
      const {photos,index}=read(k),n=ranges[k].length;
      node.textContent='한 가족을 따라 찍기'+(index===n?' ✓':photos.some(f=>f!==null)?' · '+photos.filter(f=>f!==null).length+'/'+n:'');
    };
    const node=app.tapAfterDrag(el('button',{class:'sf-enter',type:'button',on:{click:()=>{
      if(document.querySelector('dialog.sf-dialog[open]'))return;
      const {muted,leave}=start();
      open(node,k,muted,()=>{refresh();return leave();});
    }}}));
    refresh();return node;
  }
  function open(trigger,k,muted,leave){
    const record=read(k),targets=ranges[k],n=targets.length;
    const ctr=new AbortController(),sig=ctr.signal;
    const signal=BO.redSeaPlay.instrument();
    const sound=()=>!muted&&window.OnyouCampaign?.sound()!==false&&signal.hit('step');
    const album=new Map();
    let viewing=false,loading=false,failed=false,closing=false,settling=false;
    let described=false,shown=-1,skipBack=record.at,watched=-1,waitForPicture=0;
    const btn=(text,fn,cls)=>app.tapAfterDrag(el('button',{type:'button',class:'sf-'+cls,on:{click:fn}},text));
    const root=el('dialog',{class:'sf-dialog','aria-labelledby':'sf-title'});
    // 아이 흉내 21판 (12-17), 8~10세: 지금 할 일 하나만 금빛 (찍기 → 사진을 다 모으면 '이어 보기' → 다 이으면 '닫기').
    if(k===0)root.dataset.young='';
    const back=btn('닫기',()=>root.close(),'back');
    const frame=el('video',{class:'sf-view',playsinline:true,preload:'auto',muted:true,'aria-label':'홍해의 마른 길을 걷는 가족 모형'});
    frame.muted=frame.defaultMuted=true;
    const caption=btn('장면 읽기',()=>{
      if(frame.seeking||failed||settling)return;
      if(!frame.paused)frame.pause();
      described=!described;display();
    },'caption');
    const status=el('p',{class:'sf-tip',role:'status'});
    const play=btn('재생',toggle,'play'),snap=btn('찍기',capture,'snap');
    const rail=el('input',{type:'range',min:0,max:287,step:1,value:record.at,'aria-label':'영상을 앞뒤로 돌리기'});
    const count=el('strong',{class:'sf-count'}),gallery=el('div',{class:'sf-grid',hidden:true});
    const collected=el('span',{class:'sf-collected'},'모은 사진 ',count);
    const linked=el('strong',{class:'sf-linked',hidden:true});
    const preview=el('div',{class:'sf-preview'},frame,caption);
    const menu=btn('내 사진',switchPage,'menu');
    const tools=el('div',{class:'sf-tools'},play,snap,menu);
    const head=el('header',{},el('div',{},el('small',{},'『탐험대 이야기』 · 출 14:22'),
      el('h2',{id:'sf-title'},'물벽 사이의 한 가족')),back);
    root.append(head,preview,gallery,el('section',{},el('div',{class:'sf-track'},rail,collected,linked),status,tools));
    const savedCount=()=>targets.filter(i=>record.photos[i]!==null).length;
    const mark=()=>{root.dataset.step=record.index===n?'done':savedCount()===n?'link':'shoot';};
    const position=()=>Math.max(0,Math.min(287,Math.floor((frame.currentTime||0)*24+.0001)));
    const name=i=>moments[i][0];
    const clock=f=>Math.floor(f/24)+'초';
    function store(){
      if(!Array.isArray(app.state.seaSnapshots))app.state.seaSnapshots=[];
      app.state.seaSnapshots[k]=record;app.save();
    }
    function display(){
      if(viewing||closing)return;
      const ready=!failed&&frame.readyState>=2&&!frame.seeking&&!settling;
      rail.disabled=failed||!frame.duration;
      play.disabled=!failed&&!frame.duration;
      play.textContent=failed?'다시 열기':frame.ended?'다시 보기':frame.paused?'재생':'멈춤';
      snap.disabled=!ready;
      caption.disabled=!ready;
      const seeking=!failed&&!settling&&frame.seeking;
      preview.setAttribute('aria-busy',String(seeking));
      if(seeking){
        caption.textContent='장면을 찾고 있어요.';
        rail.setAttribute('aria-valuetext',clock(position())+' · 이동 중');
      }
      if(!frame.paused||seeking)described=false;
      menu.disabled=failed||!savedCount()||!ready;
      menu.textContent=record.index===n?'내 사진 ✓':savedCount()===n?'이어 보기':'내 사진';
      mark();
      count.textContent=savedCount()+' / '+n;
      if(!ready)return;
      const f=position(),i=shot(f);
      rail.value=f;
      if(i!==shown){shown=i;described=false;}
      // 영상 위에는 때와 정답을 알려 주는 표시가 없다. 설명을 요청하면 멈추고 읽는다.
      rail.setAttribute('aria-valuetext',clock(f)+(described?' · '+name(i):' / 12초'));
      const label=described?moments[i][1]:frame.paused?'장면 읽기':'멈추고 장면 읽기';
      if(caption.textContent!==label)caption.textContent=label;
      caption.setAttribute('aria-pressed',String(described));
    }
    function prompt(){
      const missing=targets.find(i=>record.photos[i]===null);
      if(missing===undefined){
        status.textContent=record.index===n?'사진을 다시 찍어도 돼요.':'영상에 나온 순서로 이어요.';
      }else{
        status.textContent=k===0?(missing?'긴 줄에 합류한 가족을 찍어요.':'꾸러미를 안은 손을 찍어요.'):
          k===1?['꾸러미를 든 손을 찾아요.','모래 위에 발자국을 남길 때 찍어요.',null,'긴 줄과 만난 가족을 찍어요.'][missing]:
          moments[missing][2]+' 그때를 찍어요.';
      }
    }
    function seek(f){
      if(!Number.isFinite(frame.duration))return;
      frame.pause();frame.currentTime=(f+.35)/24;rail.value=f;
      if(!viewing&&!settling){prompt();display();}
    }
    function toggle(){
      misses=0;
      if(failed){load();return;}
      if(!frame.paused){frame.pause();return;}
      if(frame.ended||position()>=287)frame.currentTime=0;
      frame.play().catch(()=>{
        if(!closing&&!frame.seeking&&!viewing&&frame.paused)status.textContent='재생을 누르면 다시 볼 수 있어요.';
      });
    }
    function picture(i){
      const canvas=el('canvas',{width:352,height:198,'aria-hidden':'true'});
      canvas.getContext('2d').drawImage(frame,0,0,352,198);
      album.set(i,canvas);
    }
    // 아이 흉내 21판 (12-17): 글을 읽지 않는 아이는 영상을 옮기지 않고 금빛 '찍기'만 거듭 눌러 같은 사진만 바꿔 찍었다.
    // 남은 장면이 있는데 8~10세 세 번, 11세 이상 다섯 번 헛찍으면 (다른 장면이나 찍은 장면을 다시) 영상을 남은 장면 한가운데로 옮긴다.
    // 재생·막대를 쓰면 처음부터 다시 센다. 영상은 옮기기만 하고 저절로 찍지 않는다.
    let misses=0;
    const middle=[30,90,156,240];
    function missed(){
      const goal=targets.find(j=>record.photos[j]===null);
      if(goal===undefined||++misses<(k===0?3:5))return;
      misses=0;seek(middle[goal]);
    }
    function capture(){
      if(frame.seeking||frame.readyState<2||viewing||settling)return;
      frame.pause();
      described=false;
      const f=position(),i=shot(f);
      if(!targets.includes(i)){
        const goal=targets.find(j=>record.photos[j]===null)??targets[0];
        status.textContent=name(i)+' · '+(goal<i?'막대를 왼쪽으로 옮겨요.':'막대를 오른쪽으로 옮겨요.');
        missed();
        return;
      }
      const again=record.photos[i]!==null;
      record.photos[i]=record.at=f;picture(i);store();display();sound();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        preview.animate([{opacity:.6},{opacity:1}],{duration:220});
      prompt();
      status.textContent=(again?'바꿔 찍었어요. ':'찍었어요. ')+status.textContent;
      if(again)missed();
    }
    // 새로 연 사진판에서는 같은 영상에서 보관한 프레임만 다시 그린다.
    function develop(){
      if(!viewing||closing||failed)return;
      const next=order[k].find(i=>record.photos[i]!==null&&!album.has(i));
      clearTimeout(waitForPicture);
      if(next===undefined){
        watched=-1;loading=false;gallery.removeAttribute('aria-busy');
        showGrid();return;
      }
      if(!frame.seeking&&frame.readyState>=2&&position()===record.photos[next]){
        picture(next);develop();return;
      }
      // 브라우저가 같은 위치의 화면을 되돌려 주지 않아도 빠져나올 수 있다.
      if(watched===next){unavailable();return;}
      watched=next;loading=true;
      waitForPicture=setTimeout(unavailable,15000);
      gallery.setAttribute('aria-busy','true');status.textContent='찍어 둔 장면을 모으고 있어요.';
      seek(record.photos[next]);
    }
    function showGrid(){
      mark();
      const done=record.index===n;
      const full=savedCount()===n;
      count.textContent=savedCount()+' / '+n;
      linked.hidden=!full;
      linked.textContent=full?'이은 순서 '+record.index+' / '+n:'';
      function captionText(){
        if(done)return '출 14:22 · 양쪽에 물이 벽처럼 서 있는 사이로, 이스라엘 백성이 마른 바닥을 밟고 바다 한가운데를 지나갔다.';
        if(!full)return '남은 장면도 찍어 와요. 찍은 사진을 누르면 그때로 돌아가요.';
        return record.index?'다음으로 본 장면은 무엇이었나요?':'먼저 본 장면부터 차례로 눌러요.';
      }
      const pending=[];
      for(const i of done?targets:order[k]){
        if(!album.has(i))continue;
        const rank=targets.indexOf(i),checked=rank<record.index;
        const tile=btn('',()=>pick(i,tile),'photo');
        tile.dataset.shot=String(i);
        tile.append(album.get(i),el('span',{},(checked?(rank+1)+' · ':'')+name(i)));
        tile.setAttribute('aria-pressed',String(checked));
        pending.push(tile);
      }
      gallery.replaceChildren(...pending);
      status.textContent=captionText();
      const next=pending.find(b=>b.getAttribute('aria-pressed')==='false');
      (next||menu).focus({preventScroll:true});
    }
    function pick(i,node){
      if(!viewing||loading)return;
      if(savedCount()!==n||record.index===n){
        skipBack=record.photos[i];switchPage();return;
      }
      if(i!==targets[record.index]){
        const repeat=targets.indexOf(i)<record.index;
        status.textContent=repeat?'여기까지 이었어요. 이어질 사진을 찾아요.':
          k===0?'꾸러미가 먼저 보였어요.':k===1?'이 장면보다 앞선 모습을 살펴봐요.':
          '가까운 곳에서 시작해 멀리서 본 길로 이어요.';
        if(!repeat)node.classList.add('sf-missed');
        return;
      }
      sound();record.index++;store();showGrid();
    }
    function switchPage(){
      if(failed||loading)return;
      viewing=!viewing;
      preview.hidden=play.hidden=snap.hidden=rail.hidden=viewing;
      linked.hidden=true;
      gallery.hidden=!viewing;
      root.classList.toggle('sf-album',viewing);
      frame.pause();
      if(viewing){
        skipBack=position();record.at=skipBack;store();menu.textContent='영상으로';
        gallery.replaceChildren();develop();
      }else{
        seek(skipBack);record.at=skipBack;
        display();prompt();play.focus({preventScroll:true});
      }
    }
    function remember(){
      if(!failed&&!viewing&&!settling&&frame.readyState>=2&&!frame.seeking){
        record.at=position();store();
      }
    }
    function load(){
      failed=false;settling=true;loading=described=false;shown=watched=-1;
      gallery.removeAttribute('aria-busy');
      status.textContent='가족을 따라갈 준비를 해요.';
      caption.textContent='홍해를 건너는 모습 · 12초';
      frame.src='./assets/red-sea/family.mp4';
      display();
    }
    rail.addEventListener('input',()=>{misses=0;seek(+rail.value);});
    rail.addEventListener('change',()=>{record.at=+rail.value;store();});
    frame.addEventListener('loadedmetadata',()=>{
      if(closing)return;
      if(record.at)seek(record.at);
      display();
    });
    function ready(){
      if(frame.seeking||frame.readyState<2||closing||failed)return;
      if(settling){settling=false;prompt();}
      if(viewing&&loading)develop();
      else display();
    }
    frame.addEventListener('seeked',ready);
    frame.addEventListener('loadeddata',ready);
    frame.addEventListener('canplay',ready);
    function unavailable(){
      if(closing)return;
      clearTimeout(waitForPicture);
      failed=true;viewing=settling=loading=false;gallery.hidden=true;
      root.classList.remove('sf-album');
      preview.hidden=play.hidden=snap.hidden=rail.hidden=false;
      caption.textContent='영상이 열리지 않았어요.';
      status.textContent='다시 열거나 원래 화면으로 돌아가요.';display();
    }
    frame.addEventListener('error',unavailable);
    for(const ev of ['play','pause','timeupdate','ended','seeking'])frame.addEventListener(ev,display);
    frame.addEventListener('pause',()=>{if(!closing)remember();});
    function suspend(){frame.pause();remember();}
    window.addEventListener('pagehide',suspend,{signal:sig});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();},{signal:sig});
    // 영상 화면도 Escape를 받는다. 안쪽 창부터 한 번에 하나씩만 닫는다.
    window.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!root.open||document.fullscreenElement)return;
      e.preventDefault();e.stopPropagation();
      if(e.repeat)return;
      if(viewing&&!loading)switchPage();else root.close();
    },{capture:true,signal:sig});
    root.addEventListener('close',()=>{
      closing=true;ctr.abort();clearTimeout(waitForPicture);remember();frame.pause();frame.removeAttribute('src');frame.load();
      album.clear();signal.close();root.remove();
      // 돌아간 뒤 움직이는 영상이 있으면 그 영상과 멈춤 단추를 함께 보여 준다.
      const target=leave()||trigger;
      if(target.isConnected){
        target.focus({preventScroll:true});
        target.scrollIntoView({block:target===trigger?'nearest':'end',inline:'nearest',behavior:'instant'});
      }
    },{once:true});
    document.body.append(root);root.showModal();load();back.focus({preventScroll:true});
  }
  // 행렬 화면이 '다 마침'을 알 수 있게 (아이 흉내 22판): 이 나이의 사진을 영상 순서대로 다 이었는가.
  BO.familyFilm={entry,done:()=>{const k=tier();return read(k).index===ranges[k].length;}};
})();
