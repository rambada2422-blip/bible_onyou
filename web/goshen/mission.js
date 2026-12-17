/* 탐험대의 촬영·짐·기록만 바꾼다. 애굽과 고센의 상태는 월드가 처음부터 정한다. */
(function () {
  'use strict';
  const key = 'bo_goshen_v1';
  const tiers = window.OnyouCampaign.tierLabels;
  const delays = {young:20000, middle:25000, older:30000};
  const windows = {young:.66, middle:.46, older:.30};
  const periods = {young:3000, middle:2300, older:1750};
  const startPoint = {x:-4.4,z:1.1};
  const coverPoint = {x:-3.9,z:1.45};
  // album: 짐을 내려놓고 꺼낸 휴의 카메라(두 장 사진첩). read: 도장 뒤 온우의 말씀. 'photo'는 예전 저장의 한 장 촬영 단계다.
  const phases = ['scout','load','carry','album','read','complete'];
  const oldPhases = ['photo'];
  const cameraSpots = {egypt:{x:-4.4,z:1.1}, goshen:{x:4.1,z:.9}};
  function choice(label, run, primary) { return {label,run,primary:Boolean(primary)}; }
  function point(x,z) { return {x:Number(x.toFixed(2)),z:Number(z.toFixed(2))}; }
  function isPoint(p) { return p && Number.isFinite(p.x) && Number.isFinite(p.z); }
  function isPhoto(p) { return typeof p==='string' && /^data:image\/(jpeg|webp|png);base64,/.test(p); }
  // 완성한 펼침면만 남긴다. 사진 두 장(애굽·고센의 같은 물건)과 도장이 모두 있어야 한다.
  function isPage(page) {
    const photos=page?.photos;
    return Array.isArray(photos) && photos.length===2 && photos.every(p=>isPhoto(p?.url) && ['egypt','goshen'].includes(p.place) && ['bowl','cord'].includes(p.id))
      && photos[0].id===photos[1].id && photos[0].place!==photos[1].place
      && ['wing','still'].includes(page.stamp?.kind) && ['egypt','goshen'].includes(page.stamp?.place);
  }
  function oldSave(name) {
    try { return JSON.parse(localStorage.getItem(name)); } catch (_) { return null; }
  }
  function oldTier() {
    for (const name of ['bo_demo_v1','bo3d.save.v1']) {
      const old = oldSave(name);
      const value = old?.profile?.age ?? old?.age;
      const tier = window.OnyouCampaign.tierFromAge(value);
      if (tier) return tier;
    }
    return null;
  }
  function freshRun() {
    return {phase:'scout',pos:{...startPoint},checkpoint:{...coverPoint},seen:{house:false,field:false},
      elapsedMs:0,timeMs:{explore:0,puzzle:0,reading:0,other:0},events:[],visited:[],misses:0,translated:false,album:null};
  }
  function start({openWorld,unavailable,ui,sound,voice,content}) {
    let world=null, firstFrame=0;
    let raw=null;
    try { raw=localStorage.getItem(key); } catch (_) {}
    let saved, unread=null;
    try { saved=JSON.parse(raw); } catch (_) {}
    if (!saved || saved.v!==1 || !saved.run || !Object.hasOwn(tiers,saved.tier) || !(phases.includes(saved.run.phase)||oldPhases.includes(saved.run.phase))) {
      // 읽지 못한 원문은 첫 저장 전에 따로 남긴다 (최종판 P2, 12-16).
      unread=raw;
      saved={v:1,tier:null,run:freshRun(),gear:{},reward:null};
    }
    const incoming=new URLSearchParams(location.search).get('tier');
    if(Object.hasOwn(tiers,incoming)&&saved.tier&&saved.tier!==incoming){
      saved=GoshenUI.selectRecord(saved,incoming,()=>({v:1,tier:null,run:freshRun(),gear:{},reward:null}));
    }
    let run=saved.run;
    saved.gear ||= {};
    run.events ||= []; run.visited ||= []; run.seen ||= {}; run.elapsedMs ||= 0;
    run.timeMs ||= {explore:0,puzzle:0,reading:0,other:0};
    if (!isPoint(run.pos)) run.pos={...startPoint};
    if (!isPoint(run.checkpoint)) run.checkpoint={...coverPoint};
    // 예전 저장: 짐을 내려놓은 뒤(read)나 한 장을 찍던 중(photo)이면 이제 카메라를 먼저 연다. 찍던 한 장은 쓰지 않는다.
    if (run.phase==='photo') run.phase='album';
    if (['album','read'].includes(run.phase)) run.album=GoshenAlbum.repair(run.album,saved.tier);
    if (run.phase==='read' && !GoshenAlbum.complete(run.album)) run.phase='album';
    delete run.draft;
    if (saved.reward) {
      const pages={};
      for (const [id,page] of Object.entries(saved.reward.pages||{})) if (isPage(page) && page.photos[0].id===id) pages[id]=page;
      saved.reward.pages=pages;
      if (!pages[saved.reward.active]) saved.reward.active=Object.keys(pages)[0]||null;
      if (!isPhoto(saved.reward.photo)) delete saved.reward.photo;
      if (!saved.reward.active && !saved.reward.photo) saved.reward=null;
    }
    if (run.phase==='complete' && !saved.reward) {run.phase='album';run.album=GoshenAlbum.repair(run.album,saved.tier);}
    const oldMarks=oldSave('bo_demo_v1')?.palace?.fliesMarks;
    const hasOldPicture=Boolean(oldMarks?.house && oldMarks?.goshen && content.legacyImage);
    let info=null, panel='', disposed=false, conflict=false, storageWarning=false,resting=false;
    const album=GoshenAlbum.create({sources:content.albumImages,tier:()=>saved.tier,get:()=>run.album,
      show:view=>show('album',{eyebrow:'『탐험대 이야기』 · 휴의 두 장 사진첩',title:view.title,mount:view.mount,
        onClose:view.onClose?()=>{progress();back();}:null}),
      save:()=>{store();return !conflict;},
      travel,paste});
    let lastClock=performance.now(), lastSave=lastClock, lastAction=-Infinity, meaningfulAt=run.elapsedMs, helpLevel=0, bagGlow=false;
    let feedback='',feedbackUntil=0,hidden=false,tensionStart=null,displayedNeedle=0,graceUntil=0;
    let samplesSinceStop=0, stoppedAt=null, lastRegion=null, hudKey='', hiddenRestore=null;
    function log(name, once) {
      if (once && run.events.some(e=>e.key===name)) return;
      // 측정하는 것은 방문·정지·촬영 조작 시각이다. 아이가 무엇을 이해했는지는 시연 기록에 둔다.
      if (run.events.length<120) run.events.push({key:name,atMs:Math.round(run.elapsedMs)});
    }
    function store() {
      if (disposed || !saved.tier || conflict) return;
      try {
        if(localStorage.getItem(key)!==raw) {
          conflict=true;
          show('conflict',{title:'다른 창에 새 기록이 있어요',body:'저장된 수첩을 다시 열어 이어갈 수 있어요.',
            choices:[choice('새 기록으로 이어가기',()=>location.reload(),true)]});
          return;
        }
        // 원문을 남기지 못하면 원래 저장에 쓰지 않는다.
        if(unread!==null && !window.OnyouCampaign?.keepUnreadable(key,unread,3)) throw Error('읽지 못한 기록 보존');
        const next=JSON.stringify(saved);
        localStorage.setItem(key,next);
        raw=next;storageWarning=false;
        if(unread!==null){unread=null;window.OnyouCampaign?.warnStorage('damaged');}
      } catch (_) { storageWarning=true; }
      lastSave=performance.now();
    }
    function progress() {
      window.OnyouCampaign?.note('flies',run.phase==='complete'?'':objective(),saved.tier);
      meaningfulAt=run.elapsedMs;
      bagGlow=false;helpLevel=0;
    }
    function message(text, ms=3200) {
      feedback=text;feedbackUntil=performance.now()+ms;
    }
    function setHidden(value) {
      hidden=Boolean(value);world.hide(hidden);
    }
    function show(which,options) {
      if(which!=='album')album.stop();
      voice.stop();
      world?.move(0,0);
      world?.setPaused(true);sound.pause(true);
      panel=which;
      ui.hud({visible:false,timing:null});
      ui.panel(options);
    }
    let preferPaper=new URLSearchParams(location.search).get('view')==='map';
    function mapChoice(returnTo){
      if(world?.onlyPaper)return null;
      return choice(preferPaper?'입체로 보기':'가벼운 그림 지도',()=>{
        try{
          preferPaper=world?world.setPaper(!preferPaper):!preferPaper;
        }catch(error){
          console.warn(error);
          show('mapUnavailable',{title:'지도를 바꿀 수 없어요',body:'지금 보던 지도로 계속 걸을 수 있어요.',
            choices:[choice('돌아가기',returnTo,true)]});
          return;
        }
        // 현재 담길에서만 기억한다. 오래된 원정 슬롯과 사진을 쓰지 않는다.
        try{
          const url=new URL(location.href);
          if(preferPaper)url.searchParams.set('view','map');else url.searchParams.delete('view');
          history.replaceState(history.state,'',url.href);
        }catch(_){}
        if(world?.onlyPaper)message('이 기기에서는 그림 지도로 걸어요.');
        returnTo();
      });
    }
    function back() {
      if(!world){
        if(firstFrame||disposed||conflict)return;
        show('loading',{title:'휴와 담길을 펼치고 있어요',body:'집과 밭 사이에 난 길을 따라가 볼까요?'});
        // 선택 직후 조작 결과를 먼저 그린다. 무거운 준비 중에 같은 입력을 다시 받지 않는다.
        firstFrame=requestAnimationFrame(()=>{
          firstFrame=requestAnimationFrame(()=>{
            firstFrame=0;
            if(disposed||conflict||panel!=='loading')return;
            try{
              world=openWorld(preferPaper);
              preferPaper=world.paper;
              if(world.onlyPaper)message('그림 지도에서도 똑같이 걸을 수 있어요.');
              world.setTier(saved.tier);world.hide(hidden);world.restore(run.pos);
              graceUntil=performance.now()+1500;
              back();
            }catch(error){unavailable(error);}
          });
        });
        return;
      }
      album.stop();
      voice.stop();
      panel='';ui.closePanel();world.setPaused(false);sound.pause(document.hidden);
      lastClock=performance.now();hudKey='';
      paint();
    }
    function stopAsking() {
      progress();
      back();
    }
    function readOptions(text,label='샤론에게 듣기') {
      if (!text || !voice.canSay(text)) return [];
      return [choice(label,()=>{if(voice.speaking)voice.stop();else voice.say(text);})];
    }
    function toggleSound(){
      sound.setMuted(!sound.muted);
      window.OnyouCampaign?.enter(null,{sound:!sound.muted});
    }
    function ageMenu() {
      const choices=Object.entries(tiers).map(([tier,label])=>choice(label,()=>begin(tier),tier==='young'));
      choices.push(choice(sound.muted?'소리 켜기':'소리 끄기',()=>{
        toggleSound();ageMenu();
      }));
      const mode=mapChoice(ageMenu);if(mode)choices.push(mode);
      if (saved.reward) choices.push(choice('완성한 가족 카드',()=>family()));
      show('age',{eyebrow:'『탐험대 이야기』',title:preferPaper?'그림 지도로 담길을 걸어요':'휴와 담길을 걸어요',body:'최현 박사의 타임머신에서 휴의 관찰 수첩을 가져왔어요. 왼손으로 걷고, 오른손으로 가까운 곳을 살펴요.',choices});
    }
    function begin(tier) {
      if(saved.tier&&saved.tier!==tier)saved=GoshenUI.selectRecord(saved,tier,()=>({v:1,tier,run:freshRun(),gear:{},reward:null}));
      run=saved.run=freshRun();saved.tier=tier;resting=false;
      info=null;lastRegion=null;stoppedAt=null;samplesSinceStop=0;tensionStart=null;graceUntil=performance.now()+1500;
      run.startedMuted=Boolean(sound.muted);
      hidden=false;if(world){world.setTier(tier);world.hide(false);world.restore(run.pos);}
      lastAction=-Infinity;feedback='';progress();log('start',true);store();
      window.OnyouCampaign?.enter('flies',{tier,sound:!sound.muted});
      if(!conflict) back();
    }
    function restore() {
      // 앞 재앙에서 이어 온 아이는 고른 나이와 소리 설정 그대로 담길에 선다.
      const arrival=new URLSearchParams(location.search), arrived=arrival.get('tier');
      if(arrival.has('sound')) sound.setMuted(arrival.get('sound')==='off');
      if(Object.hasOwn(tiers,arrived)) {
        try { const url=new URL(location.href);url.searchParams.delete('tier');url.searchParams.delete('sound');history.replaceState(history.state,'',url.href); } catch (_) {}
        if(saved.tier!==arrived && saved.reward?.tier!==arrived) { begin(arrived);return; }
      }
      if (!saved.tier) {
        const age=oldTier();
        if(age) begin(age); else ageMenu();
        return;
      }
      if(Object.hasOwn(tiers,arrived))store();
      window.OnyouCampaign?.enter('flies',{tier:saved.tier,sound:!sound.muted});
      if(saved.reward)window.OnyouCampaign?.complete('flies',saved.reward.tier);
      if(run.phase==='complete') { family();return; }
      // 닫았다 연 아이는 하던 사진첩이나 말씀 그 자리로 돌아온다. 찍어 둔 첫 사진과 도장은 그대로다.
      if(run.phase==='album') { album.open();return; }
      if(run.phase==='read' && !(saved.tier==='middle'&&!run.translated)) { study();return; }
      back();
    }
    function objective() {
      switch(run.phase) {
        case 'scout': return '집과 밭 둘러보기 · '+(Number(!!run.seen.house)+Number(!!run.seen.field))+'/2';
        case 'load': return tensionStart===null?'담길 옆에서 탐험대 짐 찾기':'표식이 밝은 칸에 오면 끈 당기기';
        case 'carry': return '탐험대 짐을 밭 옆으로 옮기기';
        case 'album': {
          const shots=run.album?.photos?.length||0;
          return shots<2?'휴의 카메라로 두 곳에서 한 장씩 · '+shots+'/2':'두 사진을 겹쳐 보고 도장 찍기';
        }
        case 'read': return saved.tier==='middle'&&!run.translated?'담 끝의 주민에게 길 묻기':'온우와 기록 읽기';
        default: return '탐험 수첩';
      }
    }
    function action() {
      if(!info) return '';
      const near=info.near;
      if(tensionStart!==null) return '끈 당기기';
      if(near==='material' && !saved.gear.material) return '망토 천 발견';
      if(near==='lookout' && !saved.gear.lookout) return '샛길 전망 기록';
      if(run.phase==='load' && near==='pack') return '짐 들어 올리기';
      if(run.phase==='carry' && near==='field') return '짐 내려놓기';
      // 가방은 애굽 쪽과 고센 쪽에서 한 번씩 살핀다. 이미 살핀 쪽에서는 단추가 '어디로?'로 돌아가 밭을 가리킨다.
      // (12-17 아이 흉내 7판: 짐을 든 동안 어디서나 빛나는 '가방 살피기'·'다시 들기'만 번갈아 눌러 3분 넘게 밭으로 가지 않았다.)
      if(packLook()) return resting?'다시 들기':'가방 살피기';
      if(run.phase==='album') return '휴의 카메라';
      if(run.phase==='read') {
        if(saved.tier==='middle'&&!run.translated) return near==='resident'?'주민에게 길 묻기':'';
        return '온우의 말씀 펼치기';
      }
      // 이미 살핀 집이나 밭 곁에서는 단추가 '어디로?'로 돌아가 남은 곳을 가리킨다.
      // (12-17 아이 흉내 6판: 빛나는 '집 살펴보기'를 다시 눌러도 '이미 표시한 자리'만 나와 1분 넘게 멈췄다.)
      if((near==='house' || near==='field')&&!run.seen?.[near]) return near==='house'?'집 살펴보기':'밭 살펴보기';
      if(near==='resident') return '주민에게 길 묻기';
      if(near==='pack' && saved.gear.material && !saved.gear.cloak) return '모래 망토 묶기';
      return '';
    }
    function pulse(now) {
      // 여러 번 빗나가면(8~10세 세 번, 11세 이상 다섯 번) 바늘이 밝은 칸 가운데에 멈춰 다음 당김이 꼭 맞는다.
      // (12-17 아이 흉내 6판: 빗나가면 바늘이 처음부터 다시 움직여, 아주 빨리 연타하거나 1.5초·3초 박자로 누르는 8~10세는
      //  바늘이 늘 밝은 칸 밖일 때 눌러 끝없이 빗나갔다. 모의 계산은 인계 문서 8-13절.)
      if((run.misses||0)>=(saved.tier==='young'?3:5)) return .5;
      const cycle=(now-tensionStart)/periods[saved.tier];
      return 1-Math.abs((cycle%1)*2-1);
    }
    function tolerance() { return run.misses>=2 ? Math.max(.66,windows[saved.tier]) : windows[saved.tier]; }
    function paint() {
      if(panel || !saved.tier || disposed) return;
      const now=performance.now(), act=action();
      const timing=tensionStart===null?null:pulse(now);
      if(timing!==null) displayedNeedle=timing;
      world.parcel(run.phase,timing,resting);
      const status=now<feedbackUntil?feedback:'';
      const hud={tier:saved.tier,visible:true,objective:objective(),action:act||'어디로?',actionDisabled:false,
        near:Boolean(act),feedback:storageWarning?'기기에 기록을 저장할 공간이 부족해요.':status,
        actor:'휴',bagGlow,muted:sound.muted,hidden,timing,timingMin:(1-tolerance())/2,timingMax:(1+tolerance())/2};
      const signature=JSON.stringify(hud);
      if(signature!==hudKey) {ui.hud(hud);hudKey=signature;}
    }
    function frame(latest) {
      if(disposed || panel || document.hidden || !saved.tier || run.phase==='complete') return;
      info=latest;
      sound.frame(latest);
      if(isPoint(latest)) run.pos=point(latest.x,latest.z);
      if(latest.region!==lastRegion) {
        if(run.phase==='carry'&&lastRegion)message(latest.region==='goshen'?
          '담을 건넜어요. 이제 밭 옆에 가방을 내려놓아요.':'가방끈을 잡고 담 너머 밭으로 가요.');
        lastRegion=latest.region;
        if(lastRegion==='goshen') {
          const first=!run.events.some(e=>e.key==='firstGoshenEntry');
          if(first){log('firstGoshenEntry',true);progress();store();}
        }
      }
      if(latest.moving) {
        resting=false;
        stoppedAt=null;
        if(latest.region==='goshen')samplesSinceStop++;
        else samplesSinceStop=0;
      } else if(latest.region==='goshen' && samplesSinceStop>=2 && !run.events.some(e=>e.key==='firstGoshenStop')) {
        stoppedAt ??= performance.now();
        if(performance.now()-stoppedAt>=1000){log('firstGoshenStop',true);store();}
      }
      if(latest.near && !run.visited.includes(latest.near)) {
        run.visited.push(latest.near);progress();store();
      }
      if(latest.seenByGuard && !latest.concealed && !hidden && performance.now()>graceUntil) {
        graceUntil=performance.now()+3200;world.move(0,0);tensionStart=null;setHidden(true);
        world.restore(run.checkpoint);run.pos={...run.checkpoint};sound.effect('knock');
        log('detected');message('앗, 들킬 뻔했어요! 세 친구가 담 뒤에 다시 모였어요.',2600);
        clearTimeout(hiddenRestore);
        hiddenRestore=setTimeout(()=>{if(!disposed){setHidden(false);paint();}},700);
        progress();store();
      }
      paint();
    }
    function observe(near) {
      if(!run.seen[near]) {
        run.seen[near]=true;log('scout:'+near,true);sound.effect('find');progress();
        message(near==='house'?'최온이 그릇 가장자리에서 움직임을 찾았어요.':'밭에서 본 모습을 수첩에 표시했어요.');
        if(run.phase==='scout' && run.seen.house && run.seen.field) {
          run.phase='load';message('두 곳을 살폈어요. 담길의 가방을 옮겨요.');
        }
        // 살피자마자 다음 갈 곳(남은 집이나 밭, 다 봤으면 가방)에 주황 화살표를 잠깐 띄운다.
        world.pointTo(waypoints[run.phase==='load'?'pack':run.seen.house?'field':'house'],3);
        store();
      } else message('이미 수첩에 표시한 자리예요.');
    }
    function resident() {
      if(!run.translated) {run.translated=true;log('resident',true);progress();store();}
      // 고센을 가리키는 통역은 그대로 두고, 돌아갈 길은 실제로 살핀 곳에 맞춘다.
      const target=run.phase==='load'?'pack':
        run.phase==='scout'&&run.seen.field&&!run.seen.house?'house':'field';
      const next=target==='house'?'밭은 살폈어요. 이번에는 집을 살펴볼까요?':
        target==='pack'?'두 곳을 살폈어요. 이제 담길의 가방을 찾아요.':
        run.phase==='carry'?'밭에 닿으면 가방을 내려놓아요.':'';
      const steps=[choice('다시 걷기',()=>{
        stopAsking();
        if(run.phase!=='read')world.pointTo(waypoints[target],3);
      })];
      if(run.phase==='read')steps.unshift(choice('온우의 말씀 펼치기',study,true));
      show('resident',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론의 통역',title:'담 끝의 갈림길',
        body:next?'주민이 담 너머 밭을 가리켜요. '+next:'주민이 낮은 담 너머 밭으로 이어지는 길을 가리켜요.',choices:steps});
    }
    function travel(place) {
      // 카메라가 옮겨 간 곳에 세 친구도 선다. 사진첩을 닫으면 그 자리에서 다시 걷는다.
      const spot=cameraSpots[place];if(!spot)return;
      world?.restore(spot);run.pos={...spot};
    }
    function openCamera() {
      if(run.phase!=='album')return;
      run.album=GoshenAlbum.repair(run.album,saved.tier);
      album.open();
    }
    function paste() {
      // 두 장과 도장을 수첩에 끼운 다음에 온우의 말씀을 연다.
      if(run.phase!=='album'||!GoshenAlbum.complete(run.album))return;
      // 카메라는 밭 곁에 내려놓은 짐으로 돌아간다. 세 친구도 그 자리에 선다.
      run.phase='read';travel('goshen');log('stamped',true);progress();store();
      if(conflict)return;
      if(saved.tier==='middle'&&!run.translated) {
        message('온우의 말씀을 펼치기 전에 담 끝 주민에게 길을 물어요.',4200);back();return;
      }
      study();
    }
    function pairOf(record) { return box=>box.append(GoshenAlbum.pair(record)); }
    function study() {
      if(run.phase!=='read'||!GoshenAlbum.complete(run.album)) {openCamera();return;}
      const young=saved.tier==='young';
      const verse=young?content.young:content.verse;
      const next=young?choice('가족 카드에 담기',()=>finish(false),true)
        :saved.tier==='middle'?choice('사진에 장소 붙이기',()=>locate(false),true)
        :choice('근거를 사진에 붙이기',()=>annotate(false,false),true);
      log('read',true);
      show('scroll',{eyebrow:young?'온우의 말씀 수첩 · 쉬운 풀이':'온우의 말씀 두루마리',title:young?'출애굽기 8:22–24':content.ref,
        mount:pairOf(run.album),verse,source:young?'탐험대의 쉬운 풀이 · 출 8:22–24':content.credit,
        choices:[next,...readOptions(verse,young?'샤론에게 다시 듣기':'말씀 듣기')]});
      if(young && !sound.muted && voice.canSay(verse))voice.say(verse);
    }
    function locate(retry) {
      show('locate',{eyebrow:'휴의 사진 · 현장 위치 확인',title:'사진에 장소 붙이기',mount:pairOf(run.album),
        body:retry?'주민이 가리킨 담 너머 밭과 사진을 다시 살펴보세요.':'말씀의 ‘고센 땅’은 어느 사진일까요? 주민이 가리킨 곳과 말씀의 지명을 대조해요.',
        verse:content.verse,source:content.credit,answers:true,
        choices:[choice('애굽 집 앞 사진',()=>locate(true)),choice('고센 밭길 사진',()=>finish(false))]});
    }
    function activePage() {
      const reward=saved.reward;
      return reward?.pages?.[reward.active]||null;
    }
    function annotate(retry,fromCard) {
      const record=fromCard?activePage():run.album;
      if(!record)return;
      show('annotation',{eyebrow:'온우의 도감 · 출 8:22',title:'근거를 사진에 붙이기',mount:pairOf(record),
        question:content.purpose,body:retry?'방금 고른 부분은 장소를 가리켜요. 바로가 무엇을 알게 되는지 본문에서 찾아요.':'사진 옆에 붙일 본문을 골라요.',
        verse:content.verse,source:content.credit,choices:[
          choice('내 백성의 거하는 고센 땅',()=>annotate(true,fromCard)),
          choice(content.verseEnd,()=>{if(fromCard){saved.reward.bonus=true;record.bonus=true;log('bonus',true);store();if(!conflict)family();}else finish(true);}),
          choice('기본 기록으로 보기',()=>fromCard?family():finish(false))]});
    }
    function finish(bonus) {
      if(run.phase!=='read'||!GoshenAlbum.complete(run.album))return;
      const a=run.album, id=a.photos[0].id;
      const record={photos:a.photos.map(({place,id,x,y,url})=>({place,id,x,y,url})),stamp:{...a.stamp},
        tier:saved.tier,bonus:Boolean(bonus)};
      // 같은 물건을 다시 완성했으면 아이가 고를 때만 바꾼다.
      if(saved.reward?.pages?.[id]) {keepOrReplace(record);return;}
      commit(record,true);
    }
    function keepOrReplace(record) {
      const old=saved.reward.pages[record.photos[0].id];
      show('replace',{eyebrow:'『탐험대 이야기』 · 휴의 두 장 사진첩',title:'같은 물건을 또 찍었어요',
        mount:box=>{
          box.append(GoshenAlbum.pair(old));box.lastChild.dataset.version='old';
          box.append(GoshenAlbum.pair(record));box.lastChild.dataset.version='new';
          box.querySelectorAll('.ga-pair').forEach((pair,i)=>pair.setAttribute('aria-label',i?'이번 사진':'지난 사진'));
        },
        body:'위는 지난 사진, 아래는 이번 사진이에요. 어느 두 장을 수첩에 끼울까요?',
        choices:[choice('지난 사진',()=>commit(record,false)),choice('이번 사진',()=>commit(record,true),true)]});
    }
    function commit(record,keepNew) {
      if(run.phase!=='read')return;
      // 완성한 두 장·도장과 마친 표시를 한 번에 저장한다. 지난 가족 카드는 아이가 바꾸기로 할 때만 바뀐다.
      const previous=saved.reward, id=record.photos[0].id;
      const pages={...(previous?.pages||{})};
      if(keepNew||!pages[id]) pages[id]=record;
      const bonus=Boolean(record.bonus&&keepNew)||Boolean(previous?.bonus);
      saved.reward={part:'goshen',entry:'goshen',tier:saved.tier,bonus,pages,active:id};
      if(previous?.photo) saved.reward.photo=previous.photo;
      run.album=null;run.phase='complete';log('completed',true);if(record.bonus)log('bonus',true);store();
      if(conflict)return;
      const earned=window.OnyouCampaign?window.OnyouCampaign.complete('flies',saved.tier):!previous;
      sound.effect('done');family(true,false,false,earned!==false);
    }
    function again() {
      // 가족 카드를 지킨 채 카메라만 다시 꺼낸다. 다른 물건은 새 펼침면이 된다.
      run.album=GoshenAlbum.fresh(saved.tier,true);run.phase='album';log('albumAgain');progress();store();
      if(conflict)return;
      travel(run.album.place);album.open();
    }
    function family(justFinished=false,parent=false,legacy=false,earned=true) {
      const reward=saved.reward;
      const young=(legacy?saved.tier:reward?.tier)==='young';
      const page=legacy?null:activePage();
      const pageIds=Object.keys(reward?.pages||{});
      const buttons=[];
      const finished=!legacy && (justFinished || run.phase==='complete');
      // 넷째 재앙 다음은 두 목장의 기록이다. 다음 길이 카드 맨 위에 보이게 하고, 나이와 소리 설정을 그대로 가져간다.
      const onward=choice('다섯째 재앙으로',()=>{
        if(window.OnyouCampaign?.go('livestock',{tier:reward.tier,sound:!sound.muted}))return;
        const path=location.pathname.endsWith('/goshen/index.html')?'../index.html':'./index.html';
        location.assign(path+'#palace-cattle');
      },true);
      if(parent) buttons.push(choice('아이의 가족 카드',()=>family(false,false,legacy),true));
      else {
        if(finished) buttons.push(onward);
        if(finished && pageIds.length<2) buttons.push(choice(page?'다른 물건도 찍기':'두 장 새로 찍기',again));
        if(!legacy && pageIds.length>1) for(const id of pageIds) buttons.push(choice(GoshenAlbum.subjects[id]+' 사진 보기',()=>{
          reward.active=id;store();if(!conflict)family();
        }));
        buttons.push(choice('보호자와 읽기',()=>family(false,true,legacy)));
        if(!legacy) buttons.push(choice('내 도감 열기',journal,!finished));
      }
      if(legacy) buttons.push(choice('탐사로 돌아가기',()=>{if(!saved.tier)ageMenu();else if(run.phase==='complete')family();else back();}));
      else if(finished) buttons.push(...(parent?[onward]:[]),choice('왕궁의 다섯째 재앙 기록',()=>{
        const path=location.pathname.endsWith('/goshen/index.html')?'../index.html':window.GoshenPacked?'./preview.html':'./index.html';
        location.assign(path+'#palace-cattle');
      }),choice('다시 탐사하기',ageMenu));
      else buttons.push(choice('탐사로 돌아가기',run.phase==='album'?openCamera:back));
      if(!sound.muted) buttons.push(...readOptions(young?content.youngFamily:content.verse,young?'샤론에게 듣기':'말씀 듣기'));
      const mount=legacy?null:page?pairOf(page):reward?.photo?box=>box.append(GoshenAlbum.pair(null,{legacy:reward.photo})):null;
      show('family',{eyebrow:parent?'보호자·교사와 읽기 · 넷째 재앙':'1분 가족 카드 · 넷째 재앙',
        title:legacy?'이전 수첩의 고센':justFinished?'고센 기록 완성':page?'두 곳에서 찍은 두 장':'고센에서 찍은 한 장',
        photo:legacy?content.legacyImage:null,mount,verse:young?content.youngFamily:content.verse,
        source:young?'출애굽기 8:22 · 쉬운 풀이':content.ref+' · '+content.credit,
        question:content.question,body:[
          legacy?'대표 관찰 그림 · 이전 수첩의 두 장소 기록':justFinished?(earned?'타임머신 부속 조각 1개와 도감 기록 1개를 얻었어요.':'이 장면의 부속 조각과 도감 기록은 이미 받았어요.'):'',
          page?GoshenAlbum.summary(page):legacy?'':'예전 수첩의 한 장 · 애굽 쪽 칸은 비어 있어요.',
          parent?'두 곳을 살피고 같은 물건을 한 장씩 찍어 견주었어요. 아이에게 사진과 도장을 건네고, 아래 말씀에서 장소를 함께 찾아보세요.':'',
          parent||justFinished?content.ending:'',
          storageWarning?'저장 공간이 부족해요. 이 창에서는 사진을 볼 수 있어요.':''
        ].filter(Boolean).join('\n'),choices:buttons});
    }
    function journal() {
      const reward=saved.reward, page=activePage(), pageIds=Object.keys(reward?.pages||{});
      const choices=[];
      if(reward) {
        choices.push(choice('1분 가족 카드',()=>family(),true));
        if(reward.tier==='older' && !reward.bonus && page)choices.push(choice('근거 주석 붙이기',()=>annotate(false,true)));
        if(pageIds.length>1) for(const id of pageIds) choices.push(choice(GoshenAlbum.subjects[id]+' 사진 보기',()=>{reward.active=id;store();if(!conflict)journal();}));
        if(run.phase==='complete' && pageIds.length<2) choices.push(choice(page?'다른 물건도 찍기':'두 장 새로 찍기',again));
      }
      if(hasOldPicture) choices.push(choice('이전 관찰 가족 카드',()=>family(false,false,true)));
      if(run.phase==='complete') choices.push(choice('다시 탐사하기',ageMenu));
      else choices.push(choice('탐사로 돌아가기',run.phase==='album'?openCamera:back));
      if(!['complete','album'].includes(run.phase)){
        const mode=mapChoice(back);if(mode)choices.push(mode);
      }
      const mount=page?pairOf(page):reward?.photo?box=>box.append(GoshenAlbum.pair(null,{legacy:reward.photo})):null;
      show('journal',{eyebrow:'탐험대 수첩',title:reward?'고센의 도감 기록':'휴의 관찰 기록',mount,
        body:[reward?'최현 박사의 타임머신 부속 조각 1개 · 기본 도감 기록 1개':'이번 탐사에서 살핀 곳 '+(Number(!!run.seen.house)+Number(!!run.seen.field))+'/2',
          pageIds.length?'사진첩 기록 '+pageIds.length+'개 · '+pageIds.map(id=>GoshenAlbum.subjects[id]).join(', '):'',
          saved.gear.cloak?'모래 망토 · 짐을 나를 때 평소 걸음으로 이동할 수 있어요.':saved.gear.material?'샛길에서 찾은 망토 천 · 가방 곁에서 묶을 수 있어요.':'',
          saved.gear.lookout?'선택 기록 · 담 너머 전망을 찾았어요.':'',
          run.packEgypt?'가방 옆에서 본 애굽 마을 · 파리 떼':'',
          run.packGoshen?'가방 옆에서 본 고센 밭길 · 조용한 길':'',
          reward?.bonus?'근거 주석 · 출 8:22 · '+content.verseEnd:'',reward?content.ending:''].filter(Boolean).join('\n'),
        choices});
    }
    function hint() {
      const hints={
        scout:['집과 밭을 모두 둘러볼 수 있어요.','그릇이 놓인 집과 담 너머 밭을 찾아요.','가까이 가서 오른손의 살펴보기 단추를 눌러요.'],
        load:['여행자 가방을 찾아요.','두 장소 사이 담길에 여행자 짐이 있어요.','가방에 다가가 끈을 당겨요.'],
        carry:['짐을 옮길 곳을 찾아요.','담 너머 밭으로 걸어가요.','밭에 도착하면 짐 내려놓기를 눌러요.'],
        album:['휴의 카메라를 다시 꺼낼 수 있어요.','오른손의 휴의 카메라 단추를 눌러요.','그릇이나 가방끈을 골라 두 곳에서 한 장씩 찍어요.'],
        read:['온우와 기록을 읽을 차례예요.','담 끝에서 주민이 가리키는 곳을 살펴요.','온우의 말씀 펼치기를 눌러요.']
      };
      const set=hints[run.phase];if(!set)return;
      const text=set[Math.min(helpLevel,2)];helpLevel=Math.min(helpLevel+1,2);bagGlow=false;meaningfulAt=run.elapsedMs;
      log('hintOpened',true);store();if(conflict)return;
      const choices=[choice('다시 걷기',back,true),...readOptions(text,'샤론에게 다시 듣기')];
      show('hint',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론',title:'샤론의 길 안내',body:text,choices});
      if(saved.tier==='young' && !sound.muted && voice.canSay(text))voice.say(text);
    }
    const places=[
      {id:'house',x:-4.7,z:-1.51,y:2.2,rx:1.26,rz:.78},
      {id:'house',x:-5.6,z:-1.58,height:1.5},{id:'house',x:-4.8,z:-1,rx:1.5,rz:1.45,y:.5},
      {id:'field',x:5.25,z:2.56,rx:2.4,rz:1.35},{id:'field',x:4.38,z:1.57,height:.9},
      {id:'material',x:-6.15,z:2.64,height:.6},{id:'lookout',x:6.6,z:-2.45,rx:.86,rz:.66},
      {id:'resident',x:2.28,z:-2.06,height:1.5}
    ];
    const waypoints={
      house:{x:-4.8,z:0,label:'집'},field:{x:4.5,z:0,label:'밭'},pack:{x:0,z:1.4,label:'가방'},
      material:{x:-6,z:2.5,label:'천'},lookout:{x:6.5,z:-2.3,label:'전망'},resident:{x:2.2,z:-1.8,label:'주민'}
    };
    function guide(id){
      // 이미 살핀 집이나 밭을 짚으면 그 자리 대신 아직 남은 곳을 가리킨다.
      const target=(!run.seen?.[id]&&waypoints[id])||waypoints[run.phase==='load'?'pack':run.phase==='read'?'resident':
        run.phase==='scout'&&!run.seen.house?'house':'field'];
      world.pointTo(target,3);
      message(target.label+' 쪽으로 걸어가서 다시 눌러요.');
    }
    // 짐을 든 채 가방을 살필 수 있는 때: 멈춰 살피는 중이거나, 지금 선 쪽(애굽·고센)에서 아직 가방을 살피지 않았을 때.
    function packLook(){
      if(run.phase!=='carry'||!info||info.near==='field'||info.near==='resident')return false;
      return resting||!(info.region==='egypt'?run.packEgypt:run.packGoshen);
    }
    function lookAtPack(){
      resting=!resting;world.move(0,0);sound.effect('pack');
      if(!resting){world.pointTo(waypoints.field,3);message('다시 들었어요. 담 너머 밭으로 가요.');}
      else{
        const egypt=info.region==='egypt';
        if(egypt)run.packEgypt=true;else run.packGoshen=true;
        message((egypt?'애굽 마을 · 가방 곁에 파리가 보여요.':'고센 밭길 · 가방 곁이 조용해요.')+
          (run.packEgypt&&run.packGoshen?' 두 곳을 수첩에 남겼어요.':' 걸으면 짐을 들어요.'),4100);
        progress();store();
      }
      paint();
    }
    function inspect(event){
      if(panel||!info||tensionStart!==null)return;
      const id=world.pick(event,places)?.id;
      if(id==='guard'){message('숨기를 눌러 담 뒤로 지나가요.');return;}
      if(id==='onwoo')return journal();
      if(id==='hyu')return act();
      if(id==='pack'&&run.phase==='carry'){
        if(info.near==='field')return act();
        return lookAtPack();
      }
      if(id==='pack'&&run.phase==='scout'){guide();message('집과 밭을 살핀 뒤 가방끈을 당겨요.');return;}
      if(id&&id===info.near&&action())return act();
      if(!id&&action()){message('가까이 왔어요. ‘'+action()+'’를 눌러요.');return;}
      guide(id);
    }
    function act() {
      if(panel||!info)return;
      if(!action()){guide();return;}
      const now=performance.now(),near=info.near;lastAction=now;
      if(tensionStart!==null) {
        // 느린 휴대폰에서도 마지막으로 보인 눈금에서 입력을 판정한다.
        if(Math.abs(displayedNeedle-.5)>tolerance()/2) {
          run.misses=(run.misses||0)+1;log('looseStrap');tensionStart=now;
          sound.effect('pack');message('가방끈이 느슨해졌어요. 밝은 칸에서 다시 당겨요.');store();
        } else {
          run.phase='carry';tensionStart=null;progress();log('carrying');sound.effect('pack');
          world.pointTo(waypoints.field,3);message('휴가 짐을 들었어요. 담 너머 밭에 내려놓아요.');store();
        }
      } else if(near==='material' && !saved.gear.material) {
        saved.gear.material=true;progress();log('material',true);sound.effect('find');message('모래 망토에 쓸 천을 찾았어요. 가방에서 묶을 수 있어요.');store();
      } else if(near==='lookout' && !saved.gear.lookout) {
        saved.gear.lookout=true;progress();log('lookout',true);sound.effect('find');message('담 너머를 바라보는 전망을 기록했어요.');store();
      } else if(run.phase==='load' && near==='pack') {
        if(saved.gear.material && !saved.gear.cloak) {saved.gear.cloak=true;log('cloak',true);}
        world.move(0,0);tensionStart=now;progress();message('표식이 밝은 칸에 들어올 때 끈을 당겨요.');
      } else if(run.phase==='carry' && near==='field') {
        // 짐을 내려놓으면 가방에서 휴의 카메라가 나온다. 말씀은 두 장을 견주고 도장을 찍은 다음에 읽는다.
        run.phase='album';run.album=GoshenAlbum.fresh(saved.tier);tensionStart=null;
        progress();log('delivered');log('camera',true);message('탐험대 짐이 밭 곁에 도착했어요.');store();
        if(!conflict){travel(run.album.place);album.open();}
      } else if(packLook())lookAtPack();
      else if(run.phase==='album') openCamera();
      else if(run.phase==='read') {
        if(saved.tier==='middle'&&!run.translated)resident();else study();
      }
      else if(near==='house'||near==='field')observe(near);
      else if(near==='resident') resident();
      else if(near==='pack' && saved.gear.material) {saved.gear.cloak=true;log('cloak',true);sound.effect('pack');message('모래 망토를 묶었어요.');store();}
      paint();
    }
    function clock() {
      const now=performance.now(),dt=Math.max(0,Math.min(2000,now-lastClock));lastClock=now;
      if(disposed||document.hidden||!saved.tier||run.phase==='complete'||conflict||panel==='loading')return;
      run.elapsedMs+=dt;
      // 화면을 읽는 시간과 대기를 실제 이동·퍼즐 조작 시간에 더하지 않는다.
      let category='other';
      if(panel==='scroll' || voice.speaking) category='reading';
      else if(['album','locate','annotation','replace'].includes(panel)) category='puzzle';
      else if(!panel && (info?.moving || tensionStart!==null || now-lastAction<350)) {
        category=run.phase==='scout'?'explore':'puzzle';
      }
      run.timeMs[category]+=dt;
      if(panel||voice.speaking)meaningfulAt+=dt;
      if(!panel&&!bagGlow&&run.elapsedMs-meaningfulAt>=delays[saved.tier]) {
        bagGlow=true;log('bagGlow',true);store();
      }
      if(now-lastSave>=4000 && !panel)store();
      paint();
    }
    function visibility() {
      lastClock=performance.now();world?.move(0,0);sound.pause(document.hidden||!!panel);
      if(document.hidden) { voice.stop();store(); }
    }
    function pagehide() {store();}
    function storageEvent(e) {if(e.key===key && e.newValue!==raw)store();}
    ui.bind({
      move(x,y){if(!world||panel||disposed||tensionStart!==null)return;const speed=run.phase==='carry'&&!saved.gear.cloak?0.8:1;world.move(x*speed,y*speed);},
      hide(value){if(!world||panel)return;clearTimeout(hiddenRestore);setHidden(value);paint();},
      act,inspect,hint,notes:journal,
      mute(){toggleSound();if(sound.muted)voice.stop();hudKey='';paint();}
    });
    const timer=setInterval(clock,100);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pagehide);window.addEventListener('storage',storageEvent);
    restore();
    return {frame,refreshSound(){if(panel==='age')ageMenu();else if(!panel)paint();},dispose(){
      if(disposed)return;
      store();disposed=true;cancelAnimationFrame(firstFrame);clearInterval(timer);clearTimeout(hiddenRestore);voice.stop();
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pagehide);window.removeEventListener('storage',storageEvent);
    }};
  }
  window.GoshenMission={start};
})();
