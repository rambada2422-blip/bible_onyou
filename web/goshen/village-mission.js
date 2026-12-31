/* 고센 마을 탐험 (최종판 P4·P5, 12-16).
   마을 입구 → 골목 걷기 → 짐을 진 사람 보기 → 모퉁이 단서 → 벽돌 마당 → 수첩 모형 펴기 → (원정 지도의 수레 퍼즐)
   → 마을로 돌아와 기록 → 다음 현장 준비. 관찰은 모두 고를 수 있고, 건너뛰어도 퍼즐과 P1 도움으로 끝까지 간다.
   세 친구는 보기만 한다. 마을 사람은 이름이 없고 말을 주고받지 않는다 (규칙서 3.3·11장). */
(function () {
  'use strict';
  const key = 'onyou.goshen-village.v1';
  const roadKey = 'onyou.exodus.road.v1';
  const choose = (label, run) => ({label, run});
  const V = () => window.VillageScenery;
  const bandOf = () => {
    const tier = window.OnyouCampaign?.tier?.();
    return tier === 0 ? 'young' : tier === 2 ? 'older' : 'middle';
  };
  function fresh() {
    return {v: 1, step: 'explore', pos: {x: V().start.x, z: V().start.z}, seen: [], at: Date.now()};
  }
  // 원정 지도의 수레 퍼즐이 끝났는지 (같은 기기의 원정 저장을 읽기만 한다).
  function kilnDone() {
    try {
      const road = JSON.parse(localStorage.getItem(roadKey));
      if (!road || !Array.isArray(road.entries)) return null;
      if (road.i > 0 || road.entries.length > 0) return {steps: null, past: true};
      if (road.s && road.s.delivered) return {steps: Number.isFinite(road.s.steps) ? road.s.steps : road.s.turn, past: false};
    } catch (_) {}
    return null;
  }
  // 아이가 '누가 되어 탐험할까요?'에서 고른 친구 (GPT 최종 품질 검증 P2-1). 같은 기기의 2D 기록을 읽기만 한다.
  // 원정 나이와 2D 나이가 다르면 그 나이에 고른 친구를 모르므로 두지 않는다 (원정 화면 머리글과 같은 규칙).
  // 초상은 2D 처음 화면과 같은 그림. 묶은 판은 data 주소, 원본 폴더에서는 그림 파일을 쓴다.
  function faceOf(id) {
    const packed = window.GoshenFriendFaces?.[id];
    return packed || (window.GoshenPacked ? '' : '../assets/char/nile-1213/' + id + '-avatar.webp');
  }
  function start({world, ui, sound, embedded, post}) {
    let raw = null, saved = null, conflict = false, full = false, disposed = false, unread = null;
    try { raw = localStorage.getItem(key); saved = JSON.parse(raw); } catch (_) {}
    if (!saved || saved.v !== 1 || !Array.isArray(saved.seen) || !['explore', 'puzzle', 'return', 'done'].includes(saved.step)) {
      if (raw !== null) unread = raw;
      saved = fresh();
    }
    const band = bandOf();
    world.setTier(band);
    // 들판에서는 휴가 앞장선다 (원정 화면의 '휴가 앞장서요'와 같은 설정). 고른 친구의 초상을 안내 상자에 두고, 처음 걸을 때 한 번 알린다.
    // ('내가 고른 휴가'는 쉬는 '휴가'로 읽히므로 휴를 고른 아이에게는 붙이지 않는다. 별도 검증 12-17.)
    const friend = window.OnyouCampaign?.selectedFriend(), me = friend?.id, meFace = me ? faceOf(me) : '';
    const portrait = meFace ? {id: me, name: friend.name, src: meFace} : null;
    const lead = !me ? '' : me === 'hyu' ? '휴가 앞장서요. 최온과 온우가 뒤따라요.' : '휴가 앞장서요. 내가 고른 ' + friend.name + '도 함께 걸어요.';
    let leadShown = false;
    // 처음 마을에서만 (아직 아무 곳도 보지 않음). 새 게임은 '누른 채 밀기' 안내와 겹치지 않게 실제로 첫걸음을 뗀 순간에 띄운다.
    function showLead() {
      if (leadShown || !lead || saved.step !== 'explore' || saved.seen.length) return;
      leadShown = true; say(lead, 6500); paint();
    }
    let recordFirst = false, info = null, panel = '', lastSave = 0, feedback = '', until = 0, lastHud = '', goalKey = '', idle = performance.now(), nextNudge = 0;
    function save() {
      if (conflict || disposed) return false;
      try {
        if (localStorage.getItem(key) !== raw) {
          conflict = true;
          show('conflict', {title: '다른 창에 새 마을 기록이 있어요', body: '다시 열면 가장 최근 기록으로 이어져요.', choices: [choose('최근 기록 열기', () => location.reload())]});
          return false;
        }
        // 읽지 못한 예전 기록은 따로 남긴 뒤에만 새로 쓴다 (P2와 같은 방식).
        if (unread !== null && !window.OnyouCampaign?.keepUnreadable(key, unread, 3)) throw Error('읽지 못한 기록 보존');
        // Idle frames, opening a second tab, and closing a stationary village all
        // leave the original timestamp alone. Only real changes own a new revision.
        if (JSON.stringify(saved) !== raw) {
          saved.at = Date.now();
          const next = JSON.stringify(saved);
          localStorage.setItem(key, next);
          raw = next;
        }
        full = false;
        if (unread !== null) { unread = null; window.OnyouCampaign?.warnStorage('damaged'); }
      } catch (_) { full = true; }
      lastSave = performance.now();
      return true;
    }
    function say(text, ms = 4200) { feedback = text; until = performance.now() + ms; idle = performance.now(); lastHud = ''; }
    function show(id, options) {
      panel = id; world.setPaused(true); sound.voice?.stop?.(); sound.pause?.(true);
      ui.hud({visible: false}); ui.panel(options);
    }
    function back() {
      panel = ''; ui.closePanel(); world.setPaused(false); sound.pause?.(document.hidden);
      idle = performance.now(); lastHud = ''; paint();
    }
    // 탐험대 수첩 속 퍼즐. 마을 3~7열, 3~5행을 본뜬 5×3 그림이며 청록 천 집(8)은 항상 막혀 있다.
    // 짐을 진 사람이 가는 실제 골목은 첫 판이다. 다음 판들은 친구들이 그린 다른 길이다.
    const trails = [
      {id:'choeon', name:'최온', cells:[5,6,7,2,3,4], turns:[0,1,3,3,0,0]},
      {id:'hyu', name:'휴', cells:[5,10,11,6,7,2,3,4], turns:[0,3,2,0,3,0,1,0]},
      {id:'onwoo', name:'온우', cells:[5,0,1,6,11,12,7,2,3,4], turns:[0,2,3,1,3,1,0,2,1,0]}
    ];
    // 방향 비트는 위에서부터 시계 방향. 배열과 별도로 이웃 타일 양쪽이 맞닿는지 검사한다.
    const steps = [-5,1,5,-1];
    const rotate = (mask,n) => ((mask << n) | (mask >> (4-n))) & 15;
    function layTrail({cells, turns}) {
      const ports = Array(15).fill(0);
      for (let i=1; i<cells.length; ++i) {
        const dir = steps.indexOf(cells[i]-cells[i-1]);
        ports[cells[i-1]] |= 1 << dir;
        ports[cells[i]] |= 1 << ((dir+2)%4);
      }
      const angles = Array(15).fill(0);
      cells.forEach((cell,i) => { angles[cell] = turns[i]; });
      return {ports, angles};
    }
    const trailState = trails.map(layTrail);
    function traceTrail({ports, angles}) {
      const current = ports.map((mask,i) => rotate(mask,angles[i]%4));
      const connected = new Set([5]);
      for (const id of connected) {
        for (let dir=0; dir<4; dir++) {
          if (!(current[id] & (1 << dir))) continue;
          if ((dir===1 && id%5===4) || (dir===3 && id%5===0)) continue;
          const next = id+steps[dir];
          if (current[next] & (1 << ((dir+2)%4))) connected.add(next);
        }
      }
      return {current, connected, won:connected.has(4)};
    }
    // 기존 v1 저장에서 고른 나이의 도장 수만 보관한다. 본편 단계·사진·관찰 위치에는 손대지 않는다.
    const medalKey = 'routeStamps_' + band;
    const trophies = () => Number.isInteger(saved[medalKey]) ? Math.max(0,Math.min(trails.length,saved[medalKey])) : 0;
    let lastRound = null, earned = false, repeat = 0;
    function trailExit() {
      back();
      if (!earned) return;
      earned=false;
      sound.effect?.('done');
      if (!full) say(trophies()===3 ? '세 친구의 길잡이 도장을 모두 모았어요!' : '골목 잇기 도장을 수첩에 담았어요!', 3000);
    }
    function playTrail(round, exit = back) {
      if (disposed || conflict) return;
      round ??= lastRound ?? trophies()%trails.length;
      lastRound = round;
      const state = trailState[round], trail = trails[round];
      const status = () => traceTrail(state);
      function turn(id) {
        if (disposed || conflict || panel !== 'trail' || !state.ports[id] || id===4 || id===5 || status().won) return;
        ++state.angles[id];
        const next = status();
        if (next.won && trophies() < round+1) {
          saved[medalKey] = round+1; earned=true;
          if (!save()) return;
        }
        return {...next, stamps:trophies(), unsaved:full};
      }
      function hint() {
        const {current} = status();
        return trail.cells.find(id => current[id] !== state.ports[id]);
      }
      function next() {
        if (!status().won || panel!=='trail') return;
        const upcoming = (round+1)%trails.length;
        if (upcoming===0) {
          // 새 판은 전과 다르게 섞되, 시작 길이 처음부터 완성되지 않게 한다.
          repeat++;
          trails.forEach((path,i) => {
            const fresh=layTrail(path);
            path.cells.slice(1,-1).forEach((id,k) => {
              fresh.angles[id] = k===0 ? 1 : (fresh.angles[id]+repeat*(1+k%3))%4;
            });
            trailState[i]=fresh;
          });
        }
        playTrail(upcoming, exit);
      }
      const leave=exit===back?trailExit:exit;
      show('trail', {
        eyebrow:tale + ' · 선택 놀이',
        title:'골목 잇기 · ' + (round+1) + ' / ' + trails.length,
        mount:box => ui.trailBoard(box, {state, round, name:trail.name, portrait:faceOf(trail.id),
          initial:{...status(),stamps:trophies(),unsaved:full}, turn, hint, next, final:round===trails.length-1}),
        choices:[choose(exit===back?'마을로':'수첩으로',leave)], onClose:leave
      });
    }
    const words = {
      objective: {
        young: '짐을 진 사람을 따라 벽돌 마당까지 가 보자',
        middle: '짐을 진 사람이 가는 길을 따라 벽돌 마당을 찾아가자',
        older: '짐을 진 사람들이 어느 길로 도는지 보며 벽돌 마당까지 가자'
      },
      atYard: {young: '수첩 모형을 펴서 수레를 밀어 보자', middle: '벽돌 마당에서 수첩 모형을 펴 보자', older: '벽돌 마당에서 수첩 모형을 펴 보자'},
      back: {young: '수첩 기록을 보고 다음 현장을 준비하자', middle: '마당에서 수첩 기록을 보고 다음 현장을 준비하자', older: '마당에서 수첩 기록을 보고 다음 현장을 준비하자'},
      // 첫걸음 안내 (GPT 최종 품질 검증 P1-5). 조이스틱 위에 도형과 함께 뜬다.
      coach: '누른 채 밀기'
    };
    // 실제로 한 몸길이(세 친구의 키 1.55×1.12 ≈ 1.7)를 걸으면 안내를 거두고 기록에 남긴다. 탭만 해서는 걷지 않으므로 안내가 남는다.
    // 예전 기록(walked 없음)도 이미 걸은 흔적(다른 단계·본 장소·입구에서 먼 자리)이 있으면 다시 띄우지 않는다.
    const BODY = 1.7;
    let walked = true, travelled = 0, from = null;
    // 선택 놀이. 마을 기록이나 원정 진도에는 어떤 보상도 쓰지 않는다.
    const garden=V().garden, gardenKey='bo:goshen:butterflies:v1';
    const destinations=garden.flowers.map(spot=>({...spot,guide:V().yardGuide({c:spot.c,r:spot.row})}));
    const badge=document.createElement('button');
    badge.id='gs-wings';badge.type='button';badge.setAttribute('aria-haspopup','dialog');
    const mark='<svg aria-hidden="true" viewBox="0 0 40 34"><g fill="#ffbe26" stroke="#fff3b2" stroke-width="1.6" stroke-linejoin="round"><path d="M20 16C6-2 -3 0 4 13L10 18C0 26 10 38 20 22C30 38 40 26 30 18L36 13C43 0 34-2 20 16Z"/></g><path stroke="#68341b" stroke-width="2.7" stroke-linecap="round" d="M20 14V25M5 8L10 11M35 8L30 11M12 25L14 23M28 25L26 23"/><path stroke="#ffecaa" fill="none" stroke-width="1.7" d="M20 15Q18 6 13 5M20 15Q22 6 27 5"/></svg>';
    document.querySelector('#gs-stick').after(badge);
    let guiding=false, ephemeral=false;
    const target=()=>guiding&&destinations.find(s=>!(s.bit&garden.found));
    const score=()=>destinations.filter(s=>s.bit&garden.found).length;
    const readGarden=()=>{
      const data=JSON.parse(localStorage.getItem(gardenKey));
      return Number.isInteger(data?.mask)&&data.mask>=0&&data.mask<=7?data:null;
    };
    try{
      const data=readGarden();garden.found=data?.mask||0;garden.still=data?.still===true;
    }catch(_){ephemeral=true;}
    function refreshBadge(){
      if(garden.found===7)guiding=false;
      badge.dataset.guide=String(guiding);badge.dataset.done=String(garden.found===7);
      badge.innerHTML=mark+'<span><b>'+(garden.found===7?'꽃등':'나비')+'</b> '+score()+'/3</span>';
      badge.setAttribute('aria-label','황금 나비 찾기 · '+score()+'마리 발견');
      document.documentElement.classList.toggle('gs-garden-still',garden.still);
      lastHud='';goalKey='';
    }
    function saveGarden(){
      try{
        garden.found|=readGarden()?.mask||0;
        localStorage.setItem(gardenKey,JSON.stringify({mask:garden.found,still:garden.still}));ephemeral=false;
      }catch(_){ephemeral=true;}
      refreshBadge();
    }
    function openGarden(){
      const done=garden.found===7;
      const resume=enabled=>{guiding=enabled; refreshBadge(); back();};
      show('garden',{eyebrow:'『탐험대 이야기』 · 선택 놀이',title:done?'마을에 꽃등이 켜졌어요!':'황금 나비 찾기 · '+score()+'/3',
        mount:box=>{
          const list=document.createElement('div');list.className='gs-garden-list';
          for(const s of destinations){
            const row=document.createElement('div');row.className=s.bit&garden.found?'found':'';
            row.innerHTML=mark+'<span>'+s.name+'</span><b>'+(s.bit&garden.found?'찾았어요':'찾아봐요')+'</b>';list.append(row);
          }
          box.append(list);
          para(box,done?'세 곳에 꽃이 피었어요. 골목과 천막에 켜진 꽃등을 찾아보세요.':'나비 가까이 걸어가면 꽃이 피어요. 세 마리를 모두 찾으면 마을에 꽃등이 켜져요!');
          if(ephemeral)para(box,'이 기기에서는 지금 찾은 나비를 저장할 수 없어요.');
          const label=document.createElement('label'),toggle=document.createElement('input');
          label.className='gs-garden-still-choice';toggle.type='checkbox';toggle.checked=garden.still;
          toggle.addEventListener('change',()=>{garden.still=toggle.checked;saveGarden();});
          label.append(toggle,'나비와 불빛 움직임 줄이기');box.append(label);
        },
        choices:done?[choose('마을 둘러보기',back)]:[choose(guiding?'계속 찾기':'나비 길 안내',()=>resume(true)),choose('마을 탐험하기',()=>resume(false))],onClose:back});
    }
    badge.addEventListener('click',()=>{if(!panel&&!conflict&&!disposed)openGarden();});
    refreshBadge();
    function collect(next){
      if(!next.moving||garden.found===7)return;
      for(const s of destinations){
        if((garden.found&s.bit)||Math.hypot(next.x-s.x,next.z-s.z)>.9)continue;
        garden.found|=s.bit;garden.lit|=s.bit;saveGarden();
        const done=garden.found===7;
        sound.effect?.(done?'done':'find');
        say((done?'세 마리를 다 찾았어요! 마을에 꽃등이 켜졌어요.':s.name+'에 꽃이 피었어요! 나비 '+score()+'/3')+(ephemeral?' 이번에만 기억해요.':''),4500);
        break;
      }
    }
    function objective() {
      const next=target();
      if(next)return next.name+' 나비에게 걸어가요. ('+score()+'/3)';
      if (saved.step === 'return') return words.back[band];
      if (info?.near === 'yard') return words.atYard[band];
      return words.objective[band];
    }
    const goalList = [V().goalSpots.yard];
    const guide = V().yardGuide();
    function nextTurn() {
      const spot=target();
      if(spot&&info)return spot.guide(info.x,info.z)||spot;
      return info && band === 'young' ? guide(info.x,info.z) : goalList[0];
    }
    function showWay(seconds) {
      const goal = nextTurn();
      if (!goal) return false;
      world.pointTo(goal, seconds); nextNudge = performance.now() + 9000;
      return true;
    }
    function action() {
      if (!info) return '';
      switch (info.near) {
        case 'family': return '문 앞 가족 보기';
        case 'corner': return '모퉁이 살피기';
        case 'cloth': return '청록 천 살피기';
        case 'yard': return saved.step === 'return' ? '수첩 기록 보기' : '수첩 모형 펴기';
      }
      return '';
    }
    function paint() {
      if (panel || conflict) return;
      const now = performance.now(), label = action();
      const spot=target(),list=spot?[spot]:goalList;
      if (!goalKey) { goalKey = spot?'garden':'yard'; world.setGoals(list); }
      const turn = info && (spot || (band === 'young' && saved.step === 'explore' && info.near !== 'yard')) ? nextTurn() : null;
      const edges = info?.pointing ? [] : (turn ? [turn] : list).map(g => world.project(g.x, g.z)).filter(v => v.x < .05 || v.x > .95 || v.y < .14 || v.y > .86).map(v => ({x: +v.x.toFixed(2), y: +v.y.toFixed(2)}));
      const patch = {visible: true, edges, trailStamps:trophies(), tier: band, actor: '고센 마을', objective: objective(),
        coach: walked || saved.step !== 'explore' ? '' : words.coach,
        way: turn ? Math.round(world.stickAngle(turn) / 3) * 3 : null,
        action: label || '어디로?', actionDisabled: false, near: !!label, muted: sound.muted,
        bagGlow: now - idle >= {young: 20000, middle: 25000, older: 30000}[band],
        feedback: full ? '이 기기의 저장 공간이 부족해요. 지금 탐험은 계속할 수 있어요.' : now < until ? feedback : '', timing: null};
      // 첫걸음: 기존 길 찾기의 다음 모퉁이까지만 발자국을 그린다. 집으로 곧장 가로지르지 않는다.
      if (turn && !info.pointing) {
        const dx=turn.x-info.x, dz=turn.z-info.z, d=Math.hypot(dx,dz);
        if (d > .8) {
          const v=world.project(info.x,info.z,.04);
          const dest=world.project(info.x+dx/d*Math.min(2.05,d),info.z+dz/d*Math.min(2.05,d),.04);
          ui.trailFeet(v, dest);
        } else ui.trailFeet();
      } else ui.trailFeet();
      const signature = [patch.way,label,patch.objective,patch.coach,patch.feedback,+patch.muted,+patch.bagGlow,patch.trailStamps,
        ...edges.map(e=>e.x+' '+e.y)].join('|');
      if (signature !== lastHud) { ui.hud({...patch, me: portrait}); lastHud = signature; }
    }
    function note(id) {
      snap(id);
      if (!saved.seen.includes(id)) {
        saved.seen.push(id);
        sound.effect?.('find');
      }
      saved.pos = info ? {x: info.x, z: info.z} : saved.pos;
      save();
    }
    const tale = '『탐험대 이야기』 · 고센 마을';
    // 세 관찰 장소의 이름과 글. 살펴볼 때와 수첩 사진을 다시 볼 때 같은 글을 쓴다.
    const placeTitle = {family: '문 앞의 가족', corner: '집 앞에서 꺾인 길', cloth: '청록 천이 걸린 집'};
    const seenText = {
      family: {
        young: ['문 앞에 엄마와 두 아이가 있어요.', '집 앞 골목으로 짐을 진 사람이 지나가요.'],
        middle: ['엄마와 두 아이가 문 앞에 서 있어요.', '집 앞 골목으로 둥근 짐을 진 사람이 지나가요.'],
        older: ['엄마와 두 아이가 문 앞에 서 있어요. 집 앞 골목으로 짐을 진 사람들이 오가요.', '출 1:12 · 이스라엘 자손은 괴롭힘을 받을수록 수가 더 늘어났어요.']
      },
      corner: {
        young: ['짐을 진 사람이 청록 천이 걸린 집 앞에서 옆길로 돌아가요.', '집 너머에서 다시 보여요.'],
        middle: ['동쪽으로 곧장 가면 청록 천이 걸린 집에 막혀요.', '짐을 진 사람은 집 앞에서 북쪽 줄로 돌아 벽돌 자리로 가요.'],
        older: ['동쪽 길은 청록 천이 걸린 집에서 끊겨요. 짐은 집 앞에서 북쪽 줄로 돌아 벽돌 자리에 닿아요.', '수첩 모형에도 같은 집이 같은 자리에서 길을 막아요.']
      },
      cloth: {
        young: ['이 집에는 청록 천이 걸려 있어요.', '수첩 모형에서도 청록 천이 걸린 집을 찾아봐요.'],
        middle: ['청록 천 덕분에 이 집을 쉽게 알아볼 수 있어요.', '수첩 모형에도 같은 집이 같은 자리에 있어요. 그 집이 수레 길을 막아요.'],
        older: ['청록 천이 걸린 집은 마을과 수첩 모형에서 같은 자리에 있어요.', '집 바로 앞 칸과 그 아래 칸을 기억해 두면 모형에서 수레를 어느 쪽에서 밀지 정하기 쉬워요.']
      }
    };
    function visit(id, caption, onward) {
      note(id);
      if (conflict) return;
      const photo = album()?.[id];
      show(id, {eyebrow: tale + ' · ' + caption, title: placeTitle[id], body: seenText[id][band],
        mount: box => {
          ui.observation(box, ['family','corner','cloth'].filter(k=>saved.seen.includes(k)).length);
          if (!picture(photo)) return;
          const receipt = document.createElement('figure');
          receipt.className = 'gs-field-photo';
          const image = document.createElement('img');
          image.src = photo; image.alt = placeTitle[id];
          const label = document.createElement('figcaption');
          label.textContent = '내 수첩에 담긴 사진';
          receipt.append(image, label); box.append(receipt);
        },
        choices: [choose(onward, back), choose('골목 잇기', () => playTrail())], onClose: back});
    }
    // 내가 본 장소의 작은 사진 (GPT 최종 품질 검증 P1-4, 12-17). 살펴보기를 누른 순간의 장면을 오려 마을 기록과 다른 열쇠에 둔다.
    // 장소마다 처음 한 번만 찍는다. 못 읽는 사진 기록은 덮어쓰지 않고, 저장 공간이 모자라면 사진 없이 이름만 남는다.
    const photoKey = 'onyou.goshen-village.photos.v1';
    const picture = value => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(value);
    function album() {
      try {
        const raw = localStorage.getItem(photoKey);
        if (raw === null) return {v: 1};
        const value = JSON.parse(raw);
        return value && typeof value === 'object' && value.v === 1 ? value : null;
      } catch (_) { return null; }
    }
    function snap(id) {
      if (!placeTitle[id] || typeof world.snapshot !== 'function') return;
      const book = album();
      if (!book || picture(book[id])) return;
      const spot = V().goalSpots[id];
      let url = null;
      try { url = world.snapshot(spot.x, spot.z); } catch (_) { url = null; }
      if (!picture(url)) return;
      try { localStorage.setItem(photoKey, JSON.stringify({...book, [id]: url})); } catch (_) {}
    }
    function para(box, text) { const line = document.createElement('p'); line.textContent = text; box.append(line); }
    // 본 장소만 작은 그림 단추로 펼친다. 사진이 없는 예전 기록은 빈 틀과 이름만 보인다.
    function stamps(box, reopen) {
      const list = ['family', 'corner', 'cloth'].filter(id => saved.seen.includes(id));
      if (!list.length) return;
      const book = album() || {}, tray = document.createElement('div');
      tray.className = 'gs-stamps';
      for (const id of list) {
        const url = picture(book[id]) ? book[id] : null, button = document.createElement('button');
        button.type = 'button'; button.className = 'gs-stamp'; button.dataset.place = id;
        const frame = document.createElement(url ? 'img' : 'span');
        frame.className = 'gs-stamp-photo';
        if (url) { frame.src = url; frame.alt = ''; } else frame.setAttribute('aria-hidden', 'true');
        const name = document.createElement('span');
        name.textContent = placeTitle[id];
        button.append(frame, name);
        button.addEventListener('click', () => look(id, url, reopen));
        tray.append(button);
      }
      box.append(tray);
    }
    function look(id, url, reopen) {
      show('look', {eyebrow: '『탐험대 이야기』 · 탐험 수첩', title: placeTitle[id], photo: url || undefined, photoAlt: url ? '내가 본 ' + placeTitle[id] : undefined,
        body: seenText[id][band][0], choices: [choose('수첩으로 돌아가기', reopen)], onClose: reopen});
    }
    function yard() {
      if (saved.step === 'return') return record();
      const body = {
        young: ['출애굽기 1장 · 이스라엘 사람들은 억지로 힘든 일을 해야 했어요.', '이제 수첩 속 모형에서 수레를 밀어 봐요.'],
        middle: ['짐이 모이는 벽돌 마당이에요.', '출 1:14 · 이스라엘 자손은 흙을 이기고 벽돌을 굽는 고된 일을 했어요.', '수첩 속 모형으로 같은 마을의 길을 풀어 봐요. 모형의 수레와 작업대는 탐험대가 만든 것이에요.'],
        older: ['출 1:11 · 애굽 사람들이 세운 감독들 아래에서 이스라엘 자손은 고된 일을 했어요. 흙을 이기고 벽돌을 굽는 일도 있었어요(출 1:14).',
          '수첩 속 모형의 수레와 작업대는 탐험대가 만든 것이에요. 실제 마당에는 없어요.']
      }[band];
      show('yard', {eyebrow: tale + ' · 벽돌 마당', title: '벽돌 마당', body,
        choices: [choose('수첩 모형 펴기', openModel), choose('마을 더 둘러보기', back)], onClose: back});
    }
    function openModel() {
      saved.step = 'puzzle'; note('yard');
      if (!save()) return;
      sound.effect?.('pack');
      if (embedded) { post({step: 'puzzle'}); return; }
      location.assign((window.GoshenPacked ? './' : '../') + 'expedition.html#road-goshen');
    }
    function record() {
      const done = kilnDone();
      const steps = done && Number.isFinite(done.steps) ? done.steps : null;
      const body = {
        young: ['수첩 속 모형에서 수레가 ' + (steps ? steps + '걸음 만에 ' : '') + '벽돌 자리에 닿았어요.', '마당에서는 사람들이 오늘도 짐을 날라요.'],
        middle: ['수첩 속 모형의 수레가 벽돌 자리에 닿았어요.' + (steps ? ' ' + steps + '걸음이었어요.' : ''), '모형에서 바뀐 것은 탐험대의 수첩뿐이고, 마당의 일은 그대로 이어져요.'],
        older: ['수첩 모형의 수레가 벽돌 자리에 닿았어요.' + (steps ? ' ' + steps + '걸음 기록이에요.' : ''),
          '탐험대가 바꾼 것은 수첩 속 모형뿐이에요.', '출 1:13–14 · 이스라엘 자손은 애굽 사람들이 시키는 고된 일에 시달렸어요.']
      }[band];
      const seen = ['family', 'corner', 'cloth'].filter(id => saved.seen.includes(id)).length;
      if (seen) body.push('마을에서 남긴 기록 ' + seen + '개가 수첩에 함께 있어요.');
      show('record', {eyebrow: '『탐험대 이야기』 · 수첩 기록', title: '수첩 모형과 벽돌 마당',
        mount: box => {
          body.forEach(line => para(box, line)); stamps(box, record);
          if (trophies()) ui.trailLink(box,trophies(),()=>playTrail(undefined,record));
        },
        choices: [choose('다음 현장 준비하기', nextSite), choose('마을 다시 둘러보기', trailExit)], onClose: trailExit});
    }
    function nextSite() {
      saved.step = 'done';
      if (!save()) return;
      if (embedded) { post({step: 'gear'}); return; }
      location.assign((window.GoshenPacked ? './' : '../') + 'expedition.html#road-goshen');
    }
    function notes() {
      const any = saved.seen.some(id => placeTitle[id] || id === 'yard');
      show('notes', {eyebrow: '탐험 수첩 · 고센 마을', title: any ? '마을에서 남긴 기록' : trophies() ? '내가 모은 길잡이 도장' : '아직 기록이 없어요',
        mount: box => {
          stamps(box, notes);
          if (saved.seen.includes('yard')) para(box, '벽돌 마당에서 수첩 모형을 폈어요.');
          ui.trailLink(box, trophies(), () => playTrail(undefined,notes));
        },
        body: any ? undefined : ['가까이 가면 오른쪽 아래 단추가 바뀌어요. 눌러서 기록해요.'],
        choices: [choose('현장으로', trailExit)], onClose: trailExit});
    }
    function hints() {
      show('help', {eyebrow: '『탐험대 이야기』 · 샤론의 가방', title: '길을 같이 볼까요?',
        body: objective() + '. 바닥의 금빛 고리로 가요.' + (band === 'young' ? '' : ' 조이스틱에서 손을 떼면 멈춰요.'),
        choices: [choose('화살표 보며 가기', () => { back(); showWay(3); }), choose('현장으로', back)], onClose: back});
    }
    function act() {
      if (!info || panel) return;
      idle = performance.now();
      switch (info.near) {
        case 'family': return visit('family', '입구', '골목으로 걷기');
        case 'corner': return visit('corner', '모퉁이 기록', '계속 걷기');
        case 'cloth': return visit('cloth', '집 기록', '계속 걷기');
        case 'yard': return yard();
      }
      if (showWay(2.2)) say(band === 'young' ? '화살표 쪽 금빛 고리로 걸어가요.' : '화살표가 가리키는 금빛 고리까지 걸어가요.');
    }
    function inspect(event) {
      if (!info || panel || conflict) return;
      const hit = world.pick(event);
      if (!hit) { showWay(2); say('금빛 고리를 따라가요. 문 앞 가족이나 청록 천도 짚어 보세요.'); return; }
      if (info.near === hit.id) return act();
      if (['hyu', 'choeon', 'onwoo'].includes(hit.id)) { showWay(3); say(objective()); return; }
      const spot = V().goalSpots[hit.id];
      if (spot) { world.pointTo(hit.id === 'yard' ? nextTurn() : spot, 3); nextNudge = performance.now() + 9000; say({family: '문 앞 가족', cloth: '청록 천이 걸린 집', yard: '벽돌 마당'}[hit.id] + ' 쪽으로 걸어가서 다시 눌러 봐요.'); }
    }
    function frame(next) {
      info = next; V().follow(next.x, next.z);
      // 퍼즐을 풀고 돌아온 첫 화면: 마당 곁 자리를 한 번 그려 자리·소리 구역을 정한 뒤 기록 창을 연다.
      if (recordFirst) { recordFirst = false; if (!disposed) record(); return; }
      if (panel || document.hidden || disposed) return;
      collect(next);
      if (next.moving) { idle = performance.now(); saved.pos = {x: next.x, z: next.z}; }
      if (!walked) {
        // 실제로 움직인 프레임의 거리만 더한다 (한 프레임 최대 0.5: 자리 옮김은 걸음이 아니다).
        if (from && next.moving) travelled += Math.min(.5, Math.hypot(next.x - from.x, next.z - from.z));
        from = {x: next.x, z: next.z};
        if (travelled >= BODY) { walked = true; saved.walked = true; save(); showLead(); }
      }
      if (!next.near && !next.moving && performance.now() - idle > 9000 && performance.now() > nextNudge) showWay(2.2);
      if (performance.now() - lastSave > 1800) save();
      paint();
    }
    function home() {
      save();
      if (embedded) { post({step: 'close'}); return; }
      location.assign((window.GoshenPacked ? './' : '../') + 'expedition.html#road-goshen');
    }
    ui.bind({trail:()=>playTrail(),inspect, move: (x, y) => world.move(x, y), hide() {}, act, notes, hint: hints, home,
      mute() { sound.setMuted(!sound.muted); window.OnyouCampaign?.enter(null, {sound: !sound.muted}); paint(); }});
    const events = new AbortController(), options = {signal: events.signal};
    document.addEventListener('visibilitychange', () => { world.move(0, 0); sound.pause?.(document.hidden || !!panel); if (document.hidden) save(); }, options);
    window.addEventListener('pagehide', save, options);
    window.addEventListener('storage', e => { if (e.key === key) save(); }, options);
    // 원정 지도에서 수레를 이미 날랐으면 마당에서 기록을 본다 (퍼즐을 풀고 돌아온 경우).
    const done = kilnDone();
    // 돌아온 자리: 벽돌 마당 바로 서쪽 (집 (6,4) 모서리에 걸리지 않는 칸 안쪽). 마당 행동 단추가 바로 보인다.
    const besideYard = {x: V().goalSpots.yard.x - .75, z: V().goalSpots.yard.z + .1};
    if (done && (saved.step === 'puzzle' || saved.step === 'explore')) {
      saved.step = 'return';
      saved.pos = besideYard;
    }
    // 저장된 자리가 지금 마을에서 막힌 곳이면 (예전 판의 기록 등) 단계에 맞는 자리에서 다시 시작한다.
    if (!saved.pos || !Number.isFinite(saved.pos.x) || !Number.isFinite(saved.pos.z) || !V().allows(saved.pos.x, saved.pos.z))
      saved.pos = saved.step === 'return' || saved.step === 'done' ? besideYard : {x: V().start.x, z: V().start.z};
    world.restore(saved.pos);
    walked = saved.walked === true || saved.step !== 'explore' || saved.seen.length > 0 ||
      Math.hypot(saved.pos.x - V().start.x, saved.pos.z - V().start.z) > BODY;
    save();
    recordFirst = saved.step === 'return';
    if (recordFirst) ui.hud({visible: false});
    else back();
    // 이미 걸어 본 마을 기록(첫걸음 안내가 없음)이면 들어오자마자 알린다.
    if (!recordFirst && walked) showLead();
    return {frame, refreshSound() { if (!panel && !recordFirst) paint(); }, dispose() { save(); disposed = true; badge.remove(); events.abort(); }, get step() { return saved.step; }};
  }
  window.VillageMission = {start, key};
})();
