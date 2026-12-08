/* 탐험대의 촬영·짐·기록만 바꾼다. 애굽과 고센의 상태는 월드가 처음부터 정한다. */
(function () {
  'use strict';
  const key = 'bo_goshen_v1';
  const tiers = {young:'8~10세', middle:'11~13세', older:'14~19세'};
  const delays = {young:20000, middle:25000, older:30000};
  const windows = {young:.66, middle:.46, older:.30};
  const periods = {young:3000, middle:2300, older:1750};
  const startPoint = {x:-4.4,z:1.1};
  const coverPoint = {x:-3.9,z:1.45};
  const phases = ['scout','load','carry','read','photo','complete'];
  function choice(label, run, primary) { return {label,run,primary:Boolean(primary)}; }
  function point(x,z) { return {x:Number(x.toFixed(2)),z:Number(z.toFixed(2))}; }
  function isPoint(p) { return p && Number.isFinite(p.x) && Number.isFinite(p.z); }
  function isPhoto(p) { return typeof p==='string' && /^data:image\/(jpeg|webp|png);base64,/.test(p); }
  function oldSave(name) {
    try { return JSON.parse(localStorage.getItem(name)); } catch (_) { return null; }
  }
  function oldTier() {
    for (const name of ['bo_demo_v1','bo3d.save.v1']) {
      const old = oldSave(name);
      const value = old?.profile?.age ?? old?.age;
      const age = typeof value==='string' && /^\d{1,2}$/.test(value) ? Number(value) : value;
      if (Number.isInteger(age) && age>=8 && age<=17) return age<=10?'young':age<=14?'middle':'older';
    }
    return null;
  }
  function freshRun() {
    return {phase:'scout',pos:{...startPoint},checkpoint:{...coverPoint},seen:{house:false,field:false},
      elapsedMs:0,timeMs:{explore:0,puzzle:0,reading:0,other:0},events:[],visited:[],misses:0,translated:false,draft:null};
  }
  function start({world,ui,sound,voice,content}) {
    let raw=null;
    try { raw=localStorage.getItem(key); } catch (_) {}
    let saved;
    try { saved=JSON.parse(raw); } catch (_) {}
    if (!saved || saved.v!==1 || !saved.run || !Object.hasOwn(tiers,saved.tier) || !phases.includes(saved.run.phase)) {
      saved={v:1,tier:null,run:freshRun(),gear:{},reward:null};
    }
    let run=saved.run;
    saved.gear ||= {};
    run.events ||= []; run.visited ||= []; run.seen ||= {}; run.elapsedMs ||= 0;
    run.timeMs ||= {explore:0,puzzle:0,reading:0,other:0};
    if (!isPoint(run.pos)) run.pos={...startPoint};
    if (!isPoint(run.checkpoint)) run.checkpoint={...coverPoint};
    if (run.phase==='complete' && !saved.reward) run.phase='photo';
    const oldMarks=oldSave('bo_demo_v1')?.palace?.fliesMarks;
    const hasOldPicture=Boolean(oldMarks?.house && oldMarks?.goshen && content.legacyImage);
    let info=null, panel='', disposed=false, conflict=false, storageWarning=false;
    let lastClock=performance.now(), lastSave=lastClock, lastAction=-Infinity, meaningfulAt=run.elapsedMs, helpLevel=0, bagGlow=false;
    let feedback='',feedbackUntil=0,hidden=false,tensionStart=null,displayedNeedle=0,graceUntil=0;
    let samplesSinceStop=0, stoppedAt=null, lastRegion=null, hudKey='', hiddenRestore=null;
    // 눈금을 그릴 때마다 [그린 시각, 바늘 값]을 3초 치 남긴다. 손가락이 닿은 때 보이던 눈금을 찾는 데 쓴다.
    const shownNeedles=[];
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
        const next=JSON.stringify(saved);
        localStorage.setItem(key,next);
        raw=next;storageWarning=false;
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
      voice.stop();
      world.move(0,0);
      world.setPaused(true);sound.pause(true);
      panel=which;
      ui.hud({visible:false,timing:null});
      ui.panel(options);
    }
    function back() {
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
    function ageMenu() {
      const choices=Object.entries(tiers).map(([tier,label])=>choice(label,()=>begin(tier),tier==='young'));
      choices.push(choice(sound.muted?'소리 켜기':'소리 끄기',()=>{
        sound.setMuted(!sound.muted);ageMenu();
      }));
      if (saved.reward) choices.push(choice('완성한 가족 카드',()=>family()));
      show('age',{eyebrow:'『탐험대 이야기』',title:'휴와 담길을 걸어요',body:'최현 박사의 타임머신에서 휴의 관찰 수첩을 가져왔어요. 왼손으로 걷고, 오른손으로 가까운 곳을 살펴요.',choices});
    }
    function begin(tier) {
      run=saved.run=freshRun();saved.tier=tier;
      info=null;lastRegion=null;stoppedAt=null;samplesSinceStop=0;tensionStart=null;graceUntil=performance.now()+1500;
      run.startedMuted=Boolean(sound.muted);
      hidden=false;world.setTier(tier);world.hide(false);world.restore(run.pos);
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
      window.OnyouCampaign?.enter('flies',{tier:saved.tier});
      if(saved.reward)window.OnyouCampaign?.complete('flies',saved.reward.tier);
      world.setTier(saved.tier);world.restore(run.pos);
      if(run.phase==='complete') { family();return; }
      if(run.phase==='photo' && isPhoto(run.draft?.photo)) { confirmPhoto();return; }
      back();
    }
    function objective() {
      switch(run.phase) {
        case 'scout': return '집과 밭 둘러보기 · '+(Number(!!run.seen.house)+Number(!!run.seen.field))+'/2';
        case 'load': return tensionStart===null?'담길 옆에서 탐험대 짐 찾기':'표식이 밝은 칸에 오면 끈 당기기';
        case 'carry': return '탐험대 짐을 밭 옆으로 옮기기';
        case 'read': return saved.tier==='middle'&&!run.translated?'담 끝의 주민에게 길 묻기':'온우와 기록 읽기';
        case 'photo': return saved.tier==='young'?'두 곳을 살핀 뒤 사진 한 장 찍기':'말씀과 맞는 곳에서 사진 찍기';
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
      if(run.phase==='read') {
        if(saved.tier==='middle'&&!run.translated) return near==='resident'?'주민에게 길 묻기':'';
        return '온우의 말씀 펼치기';
      }
      if(run.phase==='photo' && ['house','field','lookout'].includes(near)) return '사진 찍기';
      if(near==='house' || near==='field') return near==='house'?'집 살펴보기':'밭 살펴보기';
      if(near==='resident') return '주민에게 길 묻기';
      if(near==='pack' && saved.gear.material && !saved.gear.cloak) return '모래 망토 묶기';
      return '';
    }
    function pulse(now) {
      const cycle=(now-tensionStart)/periods[saved.tier];
      return 1-Math.abs((cycle%1)*2-1);
    }
    function tolerance() { return run.misses>=2 ? Math.max(.66,windows[saved.tier]) : windows[saved.tier]; }
    // 화면이 느리면 누름이 몇 장면 뒤에야 도착하고, 그 사이에도 바늘은 움직인다.
    // 손가락이 닿은 시각까지 그려진 마지막 눈금으로 판정한다. 그 시각을 알 수 없으면 지금 보이는 눈금을 쓴다.
    function needleWhenPressed(at,now) {
      if(!Number.isFinite(at) || at>now || !shownNeedles.length) return displayedNeedle;
      let seen=shownNeedles[0][1];
      for(const [time,value] of shownNeedles) { if(time>at) break; seen=value; }
      return seen;
    }
    function paint() {
      if(panel || !saved.tier || disposed) return;
      const now=performance.now(), act=action();
      const timing=tensionStart===null?null:pulse(now);
      if(timing!==null) {
        displayedNeedle=timing;
        shownNeedles.push([now,timing]);
        while(shownNeedles.length>1 && now-shownNeedles[0][0]>3000) shownNeedles.shift();
      }
      const status=now<feedbackUntil?feedback:'';
      const hud={tier:saved.tier,visible:true,objective:objective(),action:act||'살펴보기',actionDisabled:!act,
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
        lastRegion=latest.region;
        if(lastRegion==='goshen') {
          const first=!run.events.some(e=>e.key==='firstGoshenEntry');
          if(first){log('firstGoshenEntry',true);progress();store();}
        }
      }
      if(latest.moving) {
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
        log('detected');message('앗, 꿀밤! 세 친구가 담 뒤에 다시 모였어요.',2600);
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
        store();
      } else message('이미 수첩에 표시한 자리예요.');
    }
    function resident() {
      if(!run.translated) {run.translated=true;log('resident',true);progress();store();}
      const steps=[choice('다시 걷기',stopAsking)];
      if(run.phase==='read')steps.unshift(choice('온우의 말씀 펼치기',study,true));
      show('resident',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론의 통역',title:'담 끝의 갈림길',
        body:'주민이 낮은 담 너머 밭으로 이어지는 길을 가리켜요.',choices:steps});
    }
    function study() {
      const young=saved.tier==='young';
      const verse=young?content.young:content.verse;
      show('scroll',{eyebrow:young?'온우의 말씀 수첩 · 쉬운 풀이':'온우의 말씀 두루마리',title:young?'출애굽기 8:22–24':content.ref,
        verse,source:young?'탐험대의 쉬운 풀이 · 출 8:22–24':content.credit,clue:young,
        choices:[choice('현장에서 확인하기',()=>{
          run.phase='photo';progress();log('read',true);store();
          message(young?'파리 떼가 없던 쪽에서 사진을 찍어요.':'현장에서 사진을 찍어 방금 읽은 말씀과 대조해요.');
          if(!conflict)back();
        },true),...readOptions(verse,young?'샤론에게 다시 듣기':'말씀 듣기')]});
      if(young && !sound.muted && voice.canSay(verse))voice.say(verse);
    }
    function shoot() {
      const p=world.capture();
      if(!isPhoto(p)){message('관찰창이 준비되면 다시 셔터를 눌러요.');return;}
      run.draft={photo:p,place:info.region};sound.effect('shutter');log('shutter');progress();store();
      if(!conflict) confirmPhoto();
    }
    function returnToField(text) {
      run.draft=null;store();if(conflict)return;
      message(text);progress();back();
    }
    function confirmPhoto() {
      const draft=run.draft;
      if(!draft)return;
      const retake=choice('다시 찍기',()=>returnToField('원하는 지점에서 다시 찍을 수 있어요.'));
      if(draft.place!=='goshen') {
        show('camera',{eyebrow:'휴의 사진',photo:draft.photo,title:'다른 쪽도 확인해요',body:'이 사진은 집 쪽에서 찍었어요. 담 너머 밭에서도 살펴보세요.',choices:[retake]});
      } else if(saved.tier==='young') {
        show('camera',{eyebrow:'휴의 사진',photo:draft.photo,title:'내가 살핀 곳',body:'고센에서 찍은 이 사진을 수첩에 담을까요?',
          choices:[choice('도감에 담기',()=>finish(false),true),retake]});
      } else if(saved.tier==='middle') {
        locatedPhoto(false);
      } else {
        annotate(false,false);
      }
    }
    function locatedPhoto(retry) {
      show('locate',{eyebrow:'휴의 사진 · 현장 위치 확인',title:'사진에 장소 붙이기',photo:run.draft.photo,
        body:retry?'주민이 가리킨 담 너머 밭과 사진을 다시 살펴보세요.':'주민이 가리킨 곳과 말씀의 지명을 대조해요.',
        verse:content.verse,source:content.credit,
        choices:[choice('애굽의 집',()=>locatedPhoto(true)),choice('고센',()=>finish(false)),choice('현장 다시 보기',()=>returnToField('담 너머 밭의 위치를 다시 살펴요.'))]});
    }
    function annotate(retry,fromCard) {
      const photo=fromCard?saved.reward.photo:run.draft.photo;
      show('annotation',{eyebrow:'온우의 도감 · 출 8:22',title:'근거를 사진에 붙이기',photo,
        question:content.purpose,body:retry?'방금 고른 부분은 장소를 가리켜요. 바로가 무엇을 알게 되는지 본문에서 찾아요.':'사진 옆에 붙일 본문을 골라요.',
        verse:content.verse,source:content.credit,choices:[
          choice('내 백성의 거하는 고센 땅',()=>annotate(true,fromCard)),
          choice(content.verseEnd,()=>{if(fromCard){saved.reward.bonus=true;log('bonus',true);store();if(!conflict)family();}else finish(true);}),
          choice('기본 기록으로 보기',()=>fromCard?family():finish(false))]});
    }
    function finish(bonus) {
      if(run.phase==='complete'||!isPhoto(run.draft?.photo))return;
      // 재도전 중에도 지난 가족 카드는 보존된다. 완주 시 두 지급 항목과 새 사진을 한 번에 교체한다.
      const previous=saved.reward;
      saved.reward={part:'goshen',entry:'goshen',photo:run.draft.photo,tier:saved.tier,bonus:!!(bonus||previous?.bonus)};
      run.draft=null;run.phase='complete';log('completed',true);if(bonus)log('bonus',true);store();
      if(conflict)return;
      window.OnyouCampaign?.complete('flies',saved.tier);
      sound.effect('done');family(true);
    }
    function family(justFinished=false,parent=false,legacy=false) {
      const reward=saved.reward;
      const young=(legacy?saved.tier:reward?.tier)==='young';
      const photo=legacy?content.legacyImage:reward?.photo;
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
        buttons.push(choice('보호자와 읽기',()=>family(false,true,legacy)));
        if(!legacy) buttons.push(choice('내 도감 열기',journal,!finished));
      }
      if(legacy) buttons.push(choice('탐사로 돌아가기',()=>{if(!saved.tier)ageMenu();else if(run.phase==='complete')family();else back();}));
      else if(finished) buttons.push(...(parent?[onward]:[]),choice('왕궁의 다섯째 재앙 기록',()=>{
        const path=location.pathname.endsWith('/goshen/index.html')?'../index.html':window.GoshenPacked?'./preview.html':'./index.html';
        location.assign(path+'#palace-cattle');
      }),choice('다시 탐사하기',ageMenu));
      else buttons.push(choice('탐사로 돌아가기',back));
      if(!sound.muted) buttons.push(...readOptions(young?content.youngFamily:content.verse,young?'샤론에게 듣기':'말씀 듣기'));
      show('family',{eyebrow:parent?'보호자·교사와 읽기 · 넷째 재앙':'1분 가족 카드 · 넷째 재앙',
        title:legacy?'이전 수첩의 고센':justFinished?'고센 기록 완성':'고센에서 남긴 한 장',
        photo,verse:young?content.youngFamily:content.verse,
        source:young?'출애굽기 8:22 · 쉬운 풀이':content.ref+' · '+content.credit,
        question:content.question,body:[
          legacy?'대표 관찰 그림 · 이전 수첩의 두 장소 기록':justFinished?'타임머신 부속 조각 1개와 도감 기록 1개를 얻었어요.':'휴가 고센에서 직접 찍은 사진',
          parent?'두 곳을 살피고 고센을 기록했어요. 아이에게 사진을 건네고, 아래 말씀에서 장소를 함께 찾아보세요.':'',
          parent||justFinished?content.ending:'',
          storageWarning?'저장 공간이 부족해요. 이 창에서는 사진을 볼 수 있어요.':''
        ].filter(Boolean).join('\n'),choices:buttons});
    }
    function journal() {
      const reward=saved.reward;
      const choices=[];
      if(reward) {
        choices.push(choice('1분 가족 카드',()=>family(),true));
        if(reward.tier==='older' && !reward.bonus)choices.push(choice('근거 주석 붙이기',()=>annotate(false,true)));
      }
      if(hasOldPicture) choices.push(choice('이전 관찰 가족 카드',()=>family(false,false,true)));
      if(run.phase==='complete') choices.push(choice('다시 탐사하기',ageMenu));else choices.push(choice('탐사로 돌아가기',back));
      show('journal',{eyebrow:'탐험대 수첩',title:reward?'고센의 도감 기록':'휴의 관찰 기록',photo:reward?.photo,
        body:[reward?'최현 박사의 타임머신 부속 조각 1개 · 기본 도감 기록 1개':'이번 탐사에서 살핀 곳 '+(Number(!!run.seen.house)+Number(!!run.seen.field))+'/2',
          saved.gear.cloak?'모래 망토 · 짐을 나를 때 평소 걸음으로 이동할 수 있어요.':saved.gear.material?'샛길에서 찾은 망토 천 · 가방 곁에서 묶을 수 있어요.':'',
          saved.gear.lookout?'선택 기록 · 담 너머 전망을 찾았어요.':'',
          reward?.bonus?'근거 주석 · 출 8:22 · '+content.verseEnd:'',reward?content.ending:''].filter(Boolean).join('\n'),
        choices});
    }
    function hint() {
      const hints={
        scout:['집과 밭을 모두 둘러볼 수 있어요.','그릇이 놓인 집과 담 너머 밭을 찾아요.','가까이 가서 오른손의 살펴보기 단추를 눌러요.'],
        load:['여행자 가방을 찾아요.','두 장소 사이 담길에 여행자 짐이 있어요.','가방에 다가가 끈을 당겨요.'],
        carry:['짐을 옮길 곳을 찾아요.','담 너머 밭으로 걸어가요.','밭에 도착하면 짐 내려놓기를 눌러요.'],
        read:['온우와 기록을 읽을 차례예요.','담 끝에서 주민이 가리키는 곳을 살펴요.','말씀을 읽고 현장으로 돌아와요.'],
        photo:['두 곳을 다시 볼 수 있어요.','말씀에서 읽은 곳으로 걸어가요.','가까이 가서 사진 찍기를 눌러요.']
      };
      const set=hints[run.phase];if(!set)return;
      const text=set[Math.min(helpLevel,2)];helpLevel=Math.min(helpLevel+1,2);bagGlow=false;meaningfulAt=run.elapsedMs;
      log('hintOpened',true);store();if(conflict)return;
      const choices=[choice('다시 걷기',back,true),...readOptions(text,'샤론에게 다시 듣기')];
      show('hint',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론',title:'샤론의 길 안내',body:text,choices});
      if(saved.tier==='young' && !sound.muted && voice.canSay(text))voice.say(text);
    }
    function act(pressedAt) {
      if(panel||!info||!action())return;
      const now=performance.now(),near=info.near;lastAction=now;
      if(tensionStart!==null) {
        // 느린 기기에서도 손가락이 닿은 때 보인 눈금에서 입력을 판정한다.
        if(Math.abs(needleWhenPressed(pressedAt,now)-.5)>tolerance()/2) {
          run.misses=(run.misses||0)+1;log('looseStrap');tensionStart=now;
          sound.effect('pack');message('가방끈이 느슨해졌어요. 밝은 칸에서 다시 당겨요.');store();
        } else {
          run.phase='carry';tensionStart=null;progress();log('carrying');sound.effect('pack');
          message('휴가 짐을 들었어요. 담 너머 밭에 내려놓아요.');store();
        }
      } else if(near==='material' && !saved.gear.material) {
        saved.gear.material=true;progress();log('material',true);sound.effect('find');message('모래 망토에 쓸 천을 찾았어요. 가방에서 묶을 수 있어요.');store();
      } else if(near==='lookout' && !saved.gear.lookout) {
        saved.gear.lookout=true;progress();log('lookout',true);sound.effect('find');message('담 너머를 바라보는 전망을 기록했어요.');store();
      } else if(run.phase==='load' && near==='pack') {
        if(saved.gear.material && !saved.gear.cloak) {saved.gear.cloak=true;log('cloak',true);}
        world.move(0,0);tensionStart=now;shownNeedles.length=0;progress();message('표식이 밝은 칸에 들어올 때 끈을 당겨요.');
      } else if(run.phase==='carry' && near==='field') {
        run.phase='read';tensionStart=null;progress();log('delivered');message('탐험대 짐이 밭 곁에 도착했어요.');store();
      } else if(run.phase==='read') {
        if(saved.tier==='middle'&&!run.translated)resident();else study();
      } else if(run.phase==='photo' && ['house','field','lookout'].includes(near)) shoot();
      else if(near==='house'||near==='field')observe(near);
      else if(near==='resident') resident();
      else if(near==='pack' && saved.gear.material) {saved.gear.cloak=true;log('cloak',true);sound.effect('pack');message('모래 망토를 묶었어요.');store();}
      paint();
    }
    function clock() {
      const now=performance.now(),dt=Math.max(0,Math.min(2000,now-lastClock));lastClock=now;
      if(disposed||document.hidden||!saved.tier||run.phase==='complete'||conflict)return;
      run.elapsedMs+=dt;
      // 화면을 읽는 시간과 대기를 실제 이동·퍼즐 조작 시간에 더하지 않는다.
      let category='other';
      if(panel==='scroll' || voice.speaking) category='reading';
      else if(['camera','locate','annotation'].includes(panel)) category='puzzle';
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
      lastClock=performance.now();world.move(0,0);sound.pause(document.hidden||!!panel);
      if(document.hidden) { voice.stop();store(); }
    }
    function pagehide() {store();}
    function storageEvent(e) {if(e.key===key && e.newValue!==raw)store();}
    ui.bind({
      move(x,y){if(panel||disposed||tensionStart!==null)return;const speed=run.phase==='carry'&&!saved.gear.cloak?0.8:1;world.move(x*speed,y*speed);},
      hide(value){if(panel)return;clearTimeout(hiddenRestore);setHidden(value);paint();},
      act,hint,notes:journal,
      mute(){sound.setMuted(!sound.muted);if(sound.muted)voice.stop();hudKey='';paint();}
    });
    const timer=setInterval(clock,100);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pagehide);window.addEventListener('storage',storageEvent);
    restore();
    return {frame,dispose(){
      if(disposed)return;
      store();disposed=true;clearInterval(timer);clearTimeout(hiddenRestore);voice.stop();
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pagehide);window.removeEventListener('storage',storageEvent);
    }};
  }
  window.GoshenMission={start};
})();
