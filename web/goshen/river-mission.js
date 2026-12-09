/* 06. 실제 강기슭 사진과 그 사진을 찍을 때 투영한 흙 구덩이를 함께 보존한다. */
(function () {
  'use strict';
  const key='bo_riverbank_v1';
  const tiers={young:'8~10세',middle:'11~13세',older:'14~19세'};
  const reading='모세와 아론이 하나님의 명령대로 하자 나일강 물이 피로 변했어요. 애굽 사람들은 마실 물을 구하려고 강 둘레를 팠어요.';
  const result='애굽 요술사들도 자기들의 요술로 그와 같이 하자, 바로의 마음이 완악하여 모세와 아론의 말을 듣지 않았어요. 여호와께서 말씀하신 대로였어요.';
  const familyQuestion='사람들은 왜 강 옆의 땅을 팠나요?';
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const verses=BO.palaceFirstVerses;
  const choose=(label,run,primary=false)=>({label,run,primary});
  // 물가 기록 (출 7:20–21). 아이는 강물을 바꾸거나 떠 가지 않는다. 사진을 찍고, 짚고, 수첩 견본을 대 볼 뿐이다.
  const facts={
    fish:{label:'물고기',ref:'7:21',phrase:'하수의 고기가 죽고',easy:'강의 물고기가 죽었어요.',found:'휴의 사진에서 짚은 물 위의 물고기',obj:'물 위의 물고기 사진을'},
    tint:{label:'강물',ref:'7:20',phrase:'그 물이 다 피로 변하고',easy:'강물이 피로 변했어요.',found:'견본으로 남긴 붉은 강물',obj:'붉은 견본을'},
    smell:{label:'냄새',ref:'7:21',phrase:'그 물에서는 악취가 나니',easy:'물에서 나쁜 냄새가 났어요.',found:'물가에서 최온이 맡고 돌아선 냄새',obj:'최온이 냄새에 돌아선 기록을'}
  };
  const order=['fish','tint','smell'];
  // 11~13세 낱말 잇기의 네 번째 보기. 같은 7:21에 있지만 세 칸 어느 것의 일도 아니다.
  const drink='애굽 사람들이 하수 물을 마시지 못하며';
  const swatches=[{id:'blue',name:'파란빛',color:'#4f8fa3'},{id:'grass',name:'풀빛',color:'#6f8d4c'},
    {id:'red',name:'붉은빛',color:'#9a3732'},{id:'sand',name:'모랫빛',color:'#e2c48e'}];
  const emptyEdge=()=>({smell:false,shot:null,fish:false,mark:null,tint:null,links:[]});
  const page=hash=>(window.GoshenPacked?'./':'../')+'index.html'+hash;
  function matchesGround(polygon,x,y) {
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const [ax,ay]=polygon[i],[bx,by]=polygon[j];
      if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
    }
    return inside;
  }
  function validShot(shot) {
    return shot && /^data:image\/jpeg;base64,/.test(shot.image) && Array.isArray(shot.outline) &&
      shot.outline.length>=3 && shot.outline.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
  }
  function fresh(tier) {
    return {tier,seen:[],pos:{...RiverScenery.start},phase:'field',translated:false,pouch:false,lookout:false,photo:null,reward:null,edge:emptyEdge()};
  }
  function start({world,ui,sound}) {
    let raw=null, saved=null, conflict=false, full=false, disposed=false;
    try {raw=localStorage.getItem(key); saved=JSON.parse(raw);} catch (_) {}
    if (!saved || !Object.hasOwn(tiers,saved.tier) || !Array.isArray(saved.seen)) saved=null;
    if (saved && !validShot(saved.photo)) {saved.photo=null;saved.phase='field';saved.reward=null;}
    if(saved?.photo && !Array.isArray(saved.photo.refs))saved.photo.refs=[];
    if(saved){
      // 물가 기록이 생기기 전의 저장도 그대로 이어 간다.
      const e=Object.assign(emptyEdge(),saved.edge&&typeof saved.edge==='object'?saved.edge:{});
      if(e.shot && !validShot(e.shot)){e.shot=null;e.fish=false;e.mark=null;}
      if(!Array.isArray(e.mark)||e.mark.length!==2||!e.mark.every(Number.isFinite))e.mark=null;
      if(!e.fish)e.mark=null;
      e.tint=e.tint==='red'?'red':null;
      e.links=Array.isArray(e.links)?order.filter(id=>e.links.includes(id)):[];
      e.smell=Boolean(e.smell);e.fish=Boolean(e.fish&&e.shot);
      saved.edge=e;
    }
    let info=null, panel='', hidden=false, idle=performance.now(), lastSave=0, atWater=false, smellNext=0;
    let feedback='', until=0, lastHud='', grace=0, checkpoint={...RiverScenery.start};
    function save() {
      if (!saved || conflict || disposed) return false;
      try {
        if(localStorage.getItem(key)!==raw) {
          conflict=true;
          show('conflict',{title:'다른 창에 새 수첩이 있어요',choices:[choose('최근 기록 열기',()=>location.reload())]});
          return false;
        }
        const next=JSON.stringify(saved);
        if (raw!==next) localStorage.setItem(key,next);
        raw=next;full=false;
      } catch (_) {full=true;}
      lastSave=performance.now();
      return true;
    }
    function say(text) {feedback=text;until=performance.now()+4500;idle=performance.now();lastHud='';}
    function show(id,options) {
      panel=id;world.setPaused(true);sound.voice.stop();sound.pause(true);
      ui.hud({visible:false});ui.panel(options);
    }
    function back() {
      panel='';ui.closePanel();world.setPaused(false);sound.pause(document.hidden);
      idle=performance.now();lastHud='';paint();
    }
    function scroll(ref,closed) {
      show('scroll',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],
        source:{text:credit,url:'https://www.bskorea.or.kr/bible/korbibReadpage.php?version=HAN&book=exo&chap=7&sec='+ref.split(':')[1]},
        choices:[choose('두루마리 닫기',closed)],onClose:closed});
    }
    function menu() {
      const choices=Object.entries(tiers).map(([tier,label])=>choose(label,()=>{
        saved=fresh(tier);world.setTier(tier);world.restore(saved.pos);grace=performance.now()+1300;
        window.OnyouCampaign?.enter('blood',{tier,sound:!sound.muted});
        if(save())back();
      }));
      choices.push(choose(sound.muted?'소리 켜기':'소리 끄기',()=>{sound.setMuted(!sound.muted);menu();}));
      show('menu',{eyebrow:'『탐험대 이야기』 · 첫째 재앙',title:'항아리 골목에서',body:['출 5:1–2 · 모세와 아론은 백성을 보내 달라는 하나님의 말씀을 전했어요. 바로는 거절했어요.','왼쪽 아래를 밀어 휴와 함께 걸어요. 물항아리를 따라갈까요, 돌계단부터 내려가 볼까요?'],choices});
    }
    function edgeDone() {
      const e=saved.edge;
      return e.fish && e.tint==='red' && e.smell && (saved.tier==='young' || order.every(id=>e.links.includes(id)));
    }
    function edgeTask() {
      const e=saved.edge;
      if(!e.fish)return '물가에서 붉은 강물 사진 찍기';
      if(!e.tint)return '물가에서 수첩 색 견본을 물빛에 대 보기';
      return saved.tier==='middle'?'물가 기록에 말씀 낱말 잇기':'물가 기록에 장절 찾아 넣기';
    }
    function edgeAction() {
      const e=saved.edge;
      if(!e.shot)return '강물 사진 찍기';
      if(!e.fish)return '사진에서 물고기 짚기';
      if(!e.tint)return '물빛 대 보기';
      if(!edgeDone())return saved.tier==='middle'?'말씀 낱말 잇기':'장절 찾아 넣기';
      return '물가 기록 보기';
    }
    function objective() {
      // 물가에 서 있는 동안에는 위쪽 목표도 물가에서 할 일을 알려 준다.
      if((info?.near==='water' || saved.seen.includes('river')) && !edgeDone())return edgeTask();
      if(!saved.seen.length)return '물항아리와 돌계단 사이를 걸어 보세요';
      if(saved.seen.length===1)return saved.seen.includes('bank')?'왼쪽 물항아리 너머 강물 살피기':'오른쪽 돌계단 너머 강기슭 살피기';
      if(saved.tier==='middle'&&!saved.translated)return '골목의 토기장이에게 돌계단 위치 묻기';
      return '오른쪽 강기슭에서 애굽 사람들이 판 땅 찍기';
    }
    function action() {
      if(!info)return '';
      if(info.near==='river')return '강물 바라보기';
      if(info.near==='bank'){
        if(saved.phase!=='revisit' && saved.seen.length===2 && (saved.tier!=='middle'||saved.translated))return '강기슭 사진 찍기';
        return '파낸 땅 살피기';
      }
      if(info.near==='potter')return '토기장이의 손짓 보기';
      if(info.near==='cord')return saved.pouch?'삼실 주머니 살피기':'삼실 주머니 묶기';
      if(info.near==='lookout')return '샛길에서 물결 보기';
      if(info.near==='water')return edgeAction();
      return '';
    }
    function paint() {
      if (!saved || panel || conflict)return;
      const now=performance.now(), label=action();
      window.OnyouCampaign?.note('blood',saved.reward?'':objective(),saved.tier);
      const patch={visible:true,tier:saved.tier,actor:'휴 · 항아리 골목',objective:objective(),action:label||'가까이 가기',
        actionDisabled:!label,near:!!label,hidden,muted:sound.muted,bagGlow:now-idle>={young:20000,middle:25000,older:30000}[saved.tier],
        feedback:full?'이 기기의 저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<until?feedback:'',timing:null};
      const signature=JSON.stringify(patch);
      if(signature!==lastHud){ui.hud(patch);lastHud=signature;}
    }
    function notePlace(place) {
      if(!saved.seen.includes(place))saved.seen.push(place);
      sound.effect('find');
      checkpoint={...saved.pos};saved.checkpoint=checkpoint;
      if(!save())return;
      const river=place==='river';
      const ref=river?'7:21':'7:24';
      let body=river?'최온이 물 위에 떠 있는 물고기를 봤어요.':'휴는 사람들이 판 구덩이 옆에서 물항아리를 발견했어요.';
      const listen=saved.seen.length===2 && saved.tier==='young' ? [choose('출 7:19–24 쉬운 풀이 듣기',()=>sound.voice.say(reading))] : [];
      if(river && !edgeDone())body+=saved.tier==='young'?' 물가로 내려가 사진으로 남겨요.':' 강물 가장자리까지 내려가 물가 기록을 남겨요.';
      show('observe',{eyebrow:'『탐험대 이야기』 · 현장 기록 '+saved.seen.length+'/2',title:river?'피로 변한 나일강':'물을 구하는 강기슭',body,
        choices:[choose('다시 걷기',back),choose('온우의 말씀 · 출 '+ref,()=>scroll(ref,back)),...listen,...(saved.pouch?[choose('주머니의 쪽지 대조',journal)]:[])],onClose:back});
    }
    function hints() {
      show('help',{eyebrow:'『탐험대 이야기』 · 샤론의 가방',title:'길을 같이 볼까요?',body:objective()+'. 왼손 조이스틱을 놓으면 그 자리에 멈춰요.',
        choices:[choose('현장으로',back)],onClose:back});
    }
    function journal() {
      let prior=[];
      try {prior=JSON.parse(localStorage.getItem('bo_demo_v1'))?.palace?.firstMarks || [];} catch (_) {}
      const hasOld=Array.isArray(prior) && (prior.includes('jar') || prior.includes('bank'));
      const labels=saved.seen.map(p=>p==='river'?'피로 변한 강물':'파낸 강기슭');
      const e=saved.edge,edgeCount=[e.fish,e.tint==='red',e.smell].filter(Boolean).length;
      if(edgeCount)labels.push('물가 기록 '+edgeCount+'/3');
      show('notes',{eyebrow:'휴의 탐험 수첩',title:labels.join(' · ')||'항아리 골목',body:saved.pouch?'삼실 주머니에 여행자 기록을 모았어요.':'걸어가 살펴본 장소가 여기에 남아요.',
        choices:[choose('탐사 계속',back),...(edgeCount?[choose('물가 기록 보기',()=>edgeNotes(journal))]:[]),...(hasOld?[choose('이전 왕궁 수첩',()=>location.assign(page('#palace-first')))]:[]),...(saved.reward?[choose('내 가족 카드',family)]:[]),...saved.seen.map(p=>{const ref=p==='river'?'7:21':'7:24';return choose('출 '+ref,()=>scroll(ref,journal));})],onClose:back});
    }
    function askPhoto() {
      const young=saved.tier==='young';
      const choices=[choose('현장에서 다시 찍기',()=>{saved.phase='field';if(save())back();})];
      if(!young){
        for(const ref of ['7:17','7:21','7:24']){
          choices.push(choose('출 '+ref+' 읽기',()=>compare(ref)));
        }
      }
      show('photo',{eyebrow:'휴가 찍은 강기슭',title:young?'사진에서 파낸 땅을 짚어 봐요':saved.tier==='middle'?'사람들은 왜 강 옆을 파서 물을 구했을까?':'표징의 목적을 알려 주는 말씀은?',
        body:young?'사진 안에서 구덩이를 눌러요.':saved.tier==='middle'?'토기장이의 손짓을 따라 찍은 사진에, 마실 물을 구한 까닭이 담긴 두 절을 이어요.':'내 사진에 바로가 알아야 했던 일을 밝히는 말씀을 연결해요.',
        source:saved.tier==='middle' && saved.photo.refs.length ? '연결한 말씀 '+saved.photo.refs.map(ref=>'출 '+ref).join(', ')+' · 두 절 중 한 절을 연결했어요.' : '',
        photo:young?null:saved.photo.image,pickPhoto:young?{src:saved.photo.image,test:(x,y)=>{
          if(!matchesGround(saved.photo.outline,x,y))return false;
          complete();return true;
        }}:null,choices});
    }
    function compare(ref) {
      const middle=saved.tier==='middle',needed=middle?['7:21','7:24']:['7:17'];
      const evidence=saved.photo.refs;
      const attach=()=> {
        if(!needed.includes(ref)){
          show('reread',{title:'다른 대목 살펴보기',body:middle?'강물을 마실 수 없던 일과 물을 찾은 곳을 담은 두 절을 살펴요.':'하나님이 바로에게 무엇을 알리시는지 그 말씀이 있는 절을 찾아요.',
            choices:[choose('사진과 말씀으로',askPhoto)]});return;
        }
        if(!evidence.includes(ref))evidence.push(ref);
        if(!save())return;
        if(needed.every(r=>evidence.includes(r)))complete();else askPhoto();
      };
      show('compare',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],source:credit,
        choices:[choose(evidence.includes(ref)?'연결한 대목 확인':'이 말씀을 사진에 연결',attach),choose('다른 대목 보기',askPhoto)],onClose:askPhoto});
    }
    function complete() {
      saved.phase='family';
      saved.reward={part:'riverbank',entry:'riverbank-digging'};
      if(save()){window.OnyouCampaign?.complete('blood',saved.tier);sound.effect('done');family();}
    }
    function family() {
      const young=saved.tier==='young';
      const choices=[choose('출 7:24 말씀 인장',()=>scroll('7:24',family)),choose('그 뒤 바로의 반응',ending)];
      if(young)choices.push(choose('쉬운 풀이 듣기',()=>sound.voice.say(reading)));
      if(saved.tier==='older')choices.push(choose('도감 보너스 · 표징의 목적',()=>scroll('7:17',family)));
      show('family',{eyebrow:'1분 가족 카드 · 휴의 탐험 수첩',title:'강기슭에 남긴 한 장',photo:saved.photo.image,
        photoAlt:'휴의 사진에 담긴, 애굽 사람들이 파낸 땅',body:'타임머신 부속 조각 1개 · 강기슭 도감 1개'+(edgeDone()?' · 물가 기록 3칸':''),
        verse:young?undefined:verses['7:24'],source:young?'출 7:24 · 애굽 사람들은 마실 물을 찾으려고 강 둘레를 팠어요.':'출애굽기 7:24 · '+credit,
        question:familyQuestion,choices});
    }
    function ending() {
      show('end',{eyebrow:'왕궁의 바로 · 출 7:22–23',title:'왕궁으로 돌아간 바로',body:result,
        choices:[choose('둘째 재앙으로',()=>{
          if(window.OnyouCampaign?.go('frogs',{tier:saved.tier,sound:!sound.muted}))return;
          const next=(window.GoshenPacked?'./':'../')+'river-quay.html';
          location.assign(next+'?tier='+saved.tier+'&sound='+(sound.muted?'off':'on')+'#frogs');
        }),choose('첫째 재앙 왕궁 기록',()=>location.assign(page('#palace-first'))),choose('나일강 부두 잠입 탐험',()=>location.assign((window.GoshenPacked?'./':'../')+'river-quay.html')),choose('내 가족 카드',family),choose('두 장소 다시 걷기',()=>{saved.phase='revisit';if(save())back();})],onClose:family});
    }
    // ── 물가 기록: 찍기 → 사진에서 짚기 → 견본 대 보기 → (11~13세 낱말 잇기 / 14~19세 장절 넣기) → 수첩 ──
    function smellCue() {
      world.cue('smell');smellNext=performance.now()+12000;
      say(saved.tier==='young'?'최온: “윽, 냄새!” 물에서 나쁜 냄새가 나요 · 출 7:21':saved.tier==='middle'?'최온이 강물 냄새에 놀라 돌아섰어요 · 출 7:21 냄새 칸':'최온이 강물 냄새에 놀라 돌아섰어요 · 수첩 냄새 칸');
      if(!saved.edge.smell){saved.edge.smell=true;save();}
    }
    function hitFish(x,y) {
      const outline=saved.edge.shot.outline;
      const cx=outline.reduce((t,v)=>t+v[0],0)/outline.length,cy=outline.reduce((t,v)=>t+v[1],0)/outline.length;
      // 8~10세는 손가락 끝이 조금 비껴도 물고기 무리로 친다.
      const grow=saved.tier==='young'?1.3:1.1;
      return matchesGround(outline.map(([px,py])=>[cx+(px-cx)*grow,cy+(py-cy)*grow]),x,y);
    }
    function edgeStep() {
      const e=saved.edge;
      if(!e.smell)smellCue();
      if(!e.shot){
        sound.effect('shutter');
        e.shot=world.captureEvidence(RiverScenery.nearestFish(info.x),false,{zoom:2.2,hideParty:true});
        e.fish=false;e.mark=null;
        if(!save())return;
        pickFish();return;
      }
      if(!e.fish){pickFish();return;}
      if(!e.tint){matchTint();return;}
      if(!edgeDone()){continueEdge();return;}
      edgeNotes(back);
    }
    function pickFish() {
      const young=saved.tier==='young';
      show('edge-photo',{eyebrow:'『탐험대 이야기』 · 휴의 관찰경 사진',title:young?'사진에서 물고기를 짚어 봐요':'물 위에 뜬 물고기를 사진에서 짚어요',
        body:young?'붉은 물 위에 가만히 떠 있는 물고기를 눌러요.':'휴가 관찰경으로 당겨 찍은 물가예요. 물 위에 가만히 떠 있는 것을 짚어 수첩 칸에 붙여요.',
        pickPhoto:{src:saved.edge.shot.image,label:'내 물가 사진에서 물고기 짚기',alt:'휴가 관찰경으로 당겨 찍은 붉은 강물 사진',
          miss:'다시 살펴봐요. 붉은 물 위에 물고기가 떠 있어요.',test:(x,y)=>{
            if(!hitFish(x,y))return false;
            saved.edge.fish=true;saved.edge.mark=[x,y];
            if(save()){sound.effect('find');afterFish();}
            return true;
          }},
        choices:[choose('현장으로',back),choose('다시 찍기',()=>{saved.edge.shot=null;if(save())back();})],onClose:back});
    }
    function afterFish() {
      if(saved.tier!=='young'){linkPanel('fish');return;}
      show('edge-fish',{eyebrow:'휴의 탐험 수첩 · 물가 기록',title:'물고기 칸을 채웠어요',body:facts.fish.easy+' (출 7:21)',
        choices:[choose('물빛 대 보기',matchTint,true),choose('듣기',()=>sound.voice.say(facts.fish.easy)),choose('현장으로',back)],onClose:back});
    }
    function matchTint(note='') {
      const young=saved.tier==='young';
      show('edge-tint',{eyebrow:'『탐험대 이야기』 · 수첩 색 견본',title:young?'사진의 물빛과 같은 색 견본을 대 봐요':'수첩 색 견본을 사진의 물빛에 대 봐요',
        mount(box){
          const wrap=document.createElement('div');wrap.className='gs-tint';
          const frame=document.createElement('div');frame.className='gs-tint-photo';
          const image=document.createElement('img');image.src=saved.edge.shot.image;image.alt='휴가 찍은 붉은 강물 사진';
          const card=document.createElement('span');card.className='gs-tint-card';card.hidden=true;card.setAttribute('aria-hidden','true');
          frame.append(image,card);
          const row=document.createElement('div');row.className='gs-tint-chips';row.setAttribute('role','group');row.setAttribute('aria-label','수첩 색 견본');
          const status=document.createElement('p');status.className='gs-tint-note';status.setAttribute('role','status');status.textContent=note;
          for(const swatch of swatches){
            const chip=document.createElement('button');chip.type='button';chip.dataset.swatch=swatch.id;
            chip.style.setProperty('--swatch',swatch.color);
            const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');
            chip.append(dot,swatch.name);
            chip.setAttribute('aria-label',swatch.name+' 견본 대 보기');
            chip.addEventListener('click',()=>{
              card.hidden=false;card.style.background=swatch.color;card.textContent=swatch.name;
              if(swatch.id!=='red'){status.textContent=swatch.name+' 견본과 사진의 물빛이 달라요. 다른 견본을 대 봐요.';return;}
              saved.edge.tint='red';
              if(!save())return;
              sound.effect('find');
              if(saved.tier==='young')edgeNotes(back,facts.tint.label+' 칸을 채웠어요. '+facts.tint.easy+' (출 7:20)');
              else linkPanel('tint');
            });
            row.append(chip);
          }
          wrap.append(frame,row,status);box.append(wrap);
        },
        choices:[choose('현장으로',back)],onClose:back});
    }
    function continueEdge() {
      const e=saved.edge;
      if(!e.fish){pickFish();return;}
      if(!e.tint){matchTint();return;}
      const next=order.find(id=>!e.links.includes(id) && (id!=='smell' || e.smell));
      if(saved.tier!=='young' && next){linkPanel(next);return;}
      edgeNotes(back,edgeDone()?'물가 기록 세 칸을 모두 채웠어요.'+(saved.tier==='older'?' 출 7:21 한 절에 물고기와 냄새 두 칸의 일이 함께 적혀 있어요.':''):'');
    }
    function link(id) {
      if(!saved.edge.links.includes(id))saved.edge.links.push(id);
      if(!save())return;
      sound.effect('find');continueEdge();
    }
    function linkPanel(id,note='') {
      const fact=facts[id],middle=saved.tier==='middle';
      if(middle){
        // 11~13세: 출 7:20–21의 세 낱말 가운데 이 칸에 맞는 것을 잇는다.
        show('edge-link',{eyebrow:'휴의 탐험 수첩 · 낱말 잇기 · 출 7:20–21',title:fact.label+' 칸에 맞는 말씀 낱말은?',
          body:[fact.label+' 칸에 '+fact.obj+' 붙였어요. 출애굽기 7:20–21에서 이 칸에 맞는 낱말을 골라 이어요.',...(note?[note]:[])],
          choices:[...[...order.map(other=>facts[other].phrase),drink].map(phrase=>choose(phrase,()=>{
            if(phrase===fact.phrase)link(id);
            else linkPanel(id,'“'+phrase+'”는 '+fact.label+' 칸의 일이 아니에요. 사진과 칸을 다시 보고 골라 봐요.');
          })),choose('현장으로',back)],onClose:back});
        return;
      }
      // 14~19세: 장절을 펴서 읽고, 이 칸의 일이 적힌 절을 찾아 넣는다.
      show('edge-ref',{eyebrow:'휴의 탐험 수첩 · 장절 찾아 넣기',title:fact.label+' 칸의 근거가 되는 장절은?',
        body:[fact.label+' 칸에 '+fact.obj+' 붙였어요. 두루마리를 펴서 이 일이 적힌 절을 찾아 칸에 넣어요.',...(note?[note]:[])],
        choices:[...['7:20','7:21','7:23','7:24'].map(ref=>choose('출 '+ref+' 펴기',()=>openRef(id,ref))),choose('현장으로',back)],onClose:back});
    }
    function openRef(id,ref) {
      const fact=facts[id];
      show('edge-verse',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],source:credit,
        choices:[choose('이 장절을 '+fact.label+' 칸에 넣기',()=>{
          if(ref===fact.ref){link(id);return;}
          const hint=id==='tint'&&ref==='7:21'?'7:21에도 피 이야기가 있어요. 강물이 피로 변한 일은 바로 앞 절에 적혀 있어요.':
            '출 '+ref+'에는 '+fact.label+' 칸의 일이 적혀 있지 않아요. 다른 장절을 펴 봐요.';
          linkPanel(id,hint);
        },true),choose('다른 장절 펴기',()=>linkPanel(id))],onClose:()=>linkPanel(id)});
    }
    function edgeNotes(closed,note='') {
      const e=saved.edge,young=saved.tier==='young';
      const filled=id=>id==='fish'?e.fish:id==='tint'?e.tint==='red':e.smell;
      show('edge-notes',{eyebrow:'휴의 탐험 수첩 · 물가 기록',title:'붉은 강 물가에서',
        mount(box){
          const page=document.createElement('div');page.className='gs-edge';
          if(note){
            const told=document.createElement('p');told.className='gs-edge-note';told.setAttribute('role','status');told.textContent=note;page.append(told);
          }
          if(e.shot){
            const shot=document.createElement('figure');shot.className='gs-edge-shot';
            const image=document.createElement('img');image.src=e.shot.image;image.alt='휴가 관찰경으로 찍은 붉은 강물 사진';
            shot.append(image);
            if(e.mark){
              const ring=document.createElement('i');ring.setAttribute('aria-hidden','true');
              ring.style.left=(100*e.mark[0])+'%';ring.style.top=(100*e.mark[1])+'%';shot.append(ring);
            }
            page.append(shot);
          }
          const list=document.createElement('ul');list.className='gs-edge-slots';
          for(const id of order){
            const fact=facts[id],item=document.createElement('li');
            item.dataset.slot=id;item.dataset.filled=String(filled(id));
            const linked=young?filled(id):e.links.includes(id);
            item.dataset.linked=String(linked);
            const icon=document.createElement('span');icon.className='gs-edge-icon';icon.dataset.icon=id;icon.setAttribute('aria-hidden','true');
            if(id==='tint'&&e.tint)icon.style.background=swatches.find(w=>w.id===e.tint).color;
            const name=document.createElement('b');name.textContent=fact.label;
            const text=document.createElement('span');text.className='gs-edge-text';
            text.textContent=!filled(id)?'아직 비어 있어요':young?fact.easy:linked?'“'+fact.phrase+'”':fact.found;
            const ref=document.createElement('em');ref.textContent=linked?'출 '+fact.ref:young?'':'장절 · ?';
            item.append(icon,name,text,ref);list.append(item);
          }
          page.append(list);box.append(page);
        },
        source:young?'어린이 풀이 · 출 7:20, 7:21':credit,
        choices:[choose(closed===back?'현장으로':'수첩으로',closed),
          ...(!edgeDone()&&e.fish&&e.tint?[choose(saved.tier==='middle'?'말씀 낱말 잇기':'장절 찾아 넣기',continueEdge,true)]:[]),
          ...(young?[choose('듣기',()=>sound.voice.say(order.filter(filled).map(id=>facts[id].easy).join(' ')))]:
            saved.tier==='older'&&!edgeDone()?[]:[choose('출 7:20 읽기',()=>scroll('7:20',()=>edgeNotes(closed))),choose('출 7:21 읽기',()=>scroll('7:21',()=>edgeNotes(closed)))])],
        onClose:closed});
    }
    function act() {
      if(!saved || !info || panel)return;
      idle=performance.now();
      switch(info.near){
        case 'river':notePlace('river');break;
        case 'bank':
          if(action()!=='강기슭 사진 찍기'){notePlace('bank');break;}
          sound.effect('shutter');
          saved.photo={...world.captureEvidence(),refs:[]};
          saved.phase='photo';if(save())askPhoto();break;
        case 'potter':
          saved.translated=true;if(!save())return;
          show('resident',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론의 통역',title:'토기장이가 가리키는 계단',body:'돌계단 아래, 흙더미 곁으로 가요.',
            choices:[choose('손짓을 따라가기',back)],onClose:back});break;
        case 'cord':
          saved.pouch=true;sound.effect('pack');
          if(save())show('pouch',{eyebrow:'『탐험대 이야기』 · 여행 장비',title:'삼실 허리 주머니',body:'휴가 묶은 끈에 관찰 쪽지를 끼웠어요. 수첩에서 두 장소의 기록을 꺼낼 수 있어요.',
            choices:[choose('주머니에 넣은 쪽지 보기',journal),choose('다시 걷기',back)],onClose:back});
          break;
        case 'lookout':
          saved.lookout=true;sound.effect('find');if(save())say('샛길에서 바라본 물결을 수첩에 표시했어요.');break;
        case 'water':edgeStep();break;
      }
    }
    function frame(next) {
      info=next;if(!saved || panel || document.hidden || disposed)return;
      sound.frame(next);
      if(next.moving){idle=performance.now();saved.pos={x:next.x,z:next.z};}
      const water=next.near==='water';
      if(water && !atWater && performance.now()>=smellNext)smellCue();
      atWater=water;
      if(next.seenByGuard && performance.now()>grace) {
        world.restore(checkpoint);saved.pos={...checkpoint};hidden=false;world.hide(false);grace=performance.now()+3000;
        sound.effect('knock');say('앗, 꿀밤! 가까운 엄폐점에서 다시 걸어요.');save();
      }
      if(performance.now()-lastSave>1800)save();
      paint();
    }
    ui.bind({move:(x,y)=>world.move(x,y),hide(value){hidden=value;world.hide(value);},act,notes:journal,hint:hints,
      mute(){sound.setMuted(!sound.muted);paint();}});
    const events=new AbortController(),options={signal:events.signal};
    document.addEventListener('visibilitychange',()=>{world.move(0,0);sound.pause(document.hidden||!!panel);if(document.hidden)save();},options);
    window.addEventListener('pagehide',save,options);
    window.addEventListener('storage',e=>{if(e.key===key && saved)save();},options);
    if(saved) {
      checkpoint=saved.checkpoint||{...RiverScenery.start};world.setTier(saved.tier);world.restore(saved.pos);
      window.OnyouCampaign?.enter('blood',{tier:saved.tier});
      if(saved.reward)window.OnyouCampaign?.complete('blood',saved.tier);
      if(saved.phase==='family')family();
      else if(saved.phase==='photo')askPhoto();
      else back();
    }else menu();
    return {frame,dispose(){save();disposed=true;events.abort();}};
  }
  window.RiverMission={start};
})();
