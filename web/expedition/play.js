// 현장 조작. 게임 진행과 수첩 저장은 app.js에서 맡는다.
const fieldGames = {};
// 같은 사물에 대해 끌어 놓기와 단추 두 번(키보드 포함)을 모두 지원한다.
function carryAcross(g, object, destinations, onDrop) {
  let selected = false, drag = null, moved = false;
  object.classList.add('guide-object');
  function select(value) {
    selected = value;
    object.setAttribute('aria-pressed', String(value));
  }
  select(false);
  object.addEventListener('click', (e) => {
    if (moved && e.detail) { moved = false; return; }
    select(!selected);
    g.tell(selected ? '잡았다. 놓을 곳을 짚자.' : '원래 자리에 놓았다.');
  });
  function drop(target) {
    if (!selected) { g.tell(object.textContent + '부터 잡아 보자.'); return; }
    select(false);
    onDrop(target);
  }
  destinations.forEach((b,i) => b.addEventListener('click', () => drop(i)));
  object.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    drag = {x:e.clientX,y:e.clientY,id:e.pointerId};
    object.setPointerCapture(e.pointerId);
  });
  object.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!moved && Math.hypot(dx,dy)<6) return;
    moved = true;
    select(true);
    object.style.translate = dx+'px '+dy+'px';
  });
  object.addEventListener('pointerup', e => {
    if (!drag || drag.id !== e.pointerId) return;
    object.style.translate = '';
    drag = null;
    if (!moved) return;
    let target = destinations.findIndex(b => {
      const r = b.getBoundingClientRect();
      return e.clientX >= r.left-7 && e.clientX <= r.right+7 &&
        e.clientY >= r.top-7 && e.clientY <= r.bottom+7;
    });
    if (target<0 && object.closest('.guide-stand')) {
      const r=g.stage.querySelector('.guide-block').getBoundingClientRect();
      if (e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom)
        target=Math.min(2,Math.floor(3*(e.clientX-r.left)/r.width));
    }
    if (target >= 0) drop(target);
    else g.tell(object.dataset.miss || '손이 조금 빗나갔다. 내려놓을 자리를 짚자.');
  });
  object.addEventListener('lostpointercapture', () => {
    if (!drag) return;
    drag = null;
    object.style.translate = '';
    select(false);
  });
}
function pairOnStage(g, source, targets, match) {
  const pin = a => g.pin(a[0], a[1], a[2], () => {});
  const piece = pin(source), places = targets.map(pin);
  if (source[0] === '물통') {
    piece.prepend(guideDrawing('0 0 50 66', [
      ['#ae6141','M17 5h16v12q13 11 11 31c-1 17-37 17-38 0Q4 29 17 17Z'],
      ['#edb567','M13 13V6h24v7Z M8 31l34 2 2 10-38-1Z'],
      ['#66a99c','M25 26q-17 21 0 21t0-21Z'],
      ['#ffdfa3','M17 3h16v4H17Z']
    ]));
  }
  if (source[0] === '짐') {
    const bag = document.createElement('img');
    bag.src = assets.basket;
    bag.alt = '';
    piece.prepend(bag);
  }
  if (source[0] === '관찰창') {
    piece.classList.add('guide-lens');
    piece.prepend(guideDrawing('0 0 50 50',[
      ['#c48942','M30 29L47 41 42 47 26 33Z'],
      ['#edc279','M38 20a18 18 0 1 1-36 0 18 18 0 1 1 36 0'],
      ['#91d4cb','M33 20a13 13 0 1 1-26 0 13 13 0 1 1 26 0']
    ]));
  }
  if (source[0] === '망원경') {
    piece.classList.add('guide-lens');
    piece.prepend(guideDrawing('0 0 52 50',[
      ['#74402c','M5 30L38 11 48 28 10 41Z'],
      ['#eab452','M16 22L24 19 32 34 23 37ZM31 13L38 9 49 29 41 33Z'],
      ['#84d1c0','M38 10Q48 4 51 22Q51 28 47 26Z']
    ]));
  }
  carryAcross(g, piece, places, match);
  return piece;
}
function guideDrawing(viewBox, parts) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox',viewBox);
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('stroke','#613b26');
  svg.setAttribute('stroke-width','1.6');
  svg.setAttribute('stroke-linejoin','round');
  for (const [fill,d] of parts) {
    const path = document.createElementNS(ns,'path');
    path.setAttribute('fill',fill);
    path.setAttribute('d',d);
    svg.append(path);
  }
  return svg;
}
// 탐험대가 따로 만드는 작은 받침. 사건 그림 속 물건과 성경 기록은 그대로 둔다.
const pressNames = ['왼쪽','가운데','오른쪽'];
function hasNotch(i) { return Number.isInteger(i) && i>=0 && i<3; }
function fieldModel(kind, slot) {
  const pieces={
    straw:[
      ['#c98425','M5 17L99 5 93 14 111 12 104 23 115 28 13 44 16 36 4 34 12 25Z'],
      ['#f9cd68','M9 15L108 7 21 23ZM19 34L106 17 96 24 10 42Z'],
      ['#7b9a59','M47 12L61 10 67 36 53 38Z'],
      ['#b5cd71','M46 18L64 21 63 28 49 25Z']
    ],
    clay:[
      ['#7d4029','M5 38Q2 28 26 19T49 10Q59 1 78 13 105 12 116 34L112 40Q56 54 5 38Z'],
      ['#ca824f','M8 30Q9 23 26 21Q44 7 59 11Q83 9 109 26L103 33Q40 44 8 30Z'],
      ['#f2cf73','M12 23L82 7 85 10 15 26ZM36 34L92 11 94 14 38 37ZM47 17L112 18 110 22 51 21Z']
    ],
    mixed:[
      ['#88472b','M8 16Q47 2 104 12L116 26 105 43 32 47 5 37Z'],
      ['#c57b45','M8 16Q51 4 99 11L112 25 102 31 26 35 6 29Z'],
      ['#eaca85','M17 22L42 16 44 19 17 25ZM35 26L50 28 49 31 34 29ZM55 23L86 14 87 17 56 26ZM84 25L103 22 104 25 86 28Z']
    ],
    mould:[
      ['#824d32','M3 16L18 4 116 4 117 32 104 45 3 45Z'],
      ['#d79d5e','M3 16L18 4 116 4 103 21 3 21Z'],
      ['#5a301e','M16 16L25 8 103 8 96 16Z'],
      ['#ae693b','M4 21H103V45H4Z'],
      ['none','M9 28H98 M22 35H89']
    ],
    brick:[
      ['#8c4328','M3 18L20 4H116V30L100 45H3Z'],
      ['#e7a96a','M3 18L20 4H116L100 20H3Z'],
      ['#c67543','M3 20H100V45H3Z'],
      ['#efd49b','M9 24L26 28 25 30 9 26ZM56 35L76 29 77 32 56 38ZM76 11L86 9 87 11 77 13ZM12 39L27 37 28 40 12 42ZM83 35L95 39 94 41 84 38Z']
    ]
  };
  if(kind==='brick' && hasNotch(slot)){
    const x=[26,59,92][slot];
    pieces.brick.push(['#fff3a5','M'+(x-6)+' 6h15l-8 12h-16Z'],['#44281e','M'+(x-3)+' 8h8l-5 8h-9Z']);
  }
  const fig=guideDrawing('0 0 120 50',kind==='earth' ? pieces.clay.slice(0,2) : pieces[kind]);
  fig.classList.add('guide-model',kind);
  return fig;
}
// 옛 수첩은 원경이다. 현재 벽돌을 바꾸어도 먼저 붙인 그림의 초점은 옮기지 않는다.
function bankPlate(spot,slot,wide=false) {
  const crop = hasNotch(slot) ? (spot===2 ?
    [[5,10,79,46],[33,24,75,44],[64,8,76,45]] :
    [[11,38,75,44],[31,16,80,47],[57,2,83,49]])[slot] : null;
  const pic=document.createElement('span');
  pic.className='guide-plate '+(spot===2?'reeds':'ridge');
  // 배경 사진과 그림을 같은 사각형으로 잘라야 원경의 금빛 틀과 근경이 일치한다.
  const backdrop=document.createElement('span');
  backdrop.className='guide-focus-back';
  backdrop.style.backgroundImage='url("'+assets.nile+'")';
  pic.setAttribute('aria-hidden','true');
  const view = crop && !wide ? crop.join(' ') : '0 0 140 82';
  const drawing=guideDrawing(view,spot===2 ? [
    ['#85532d','M35 30Q67 20 107 29L104 60Q72 76 38 63Z'],
    ['#c48c51','M35 29L55 19Q80 16 108 28L100 36Q60 31 35 36Z'],
    ['#e6bb75','M34 33Q66 28 109 33L108 38Q63 34 35 39Z'],
    ['none','M38 44Q70 40 106 43 M39 51Q65 47 104 50 M41 57Q75 55 101 57 M53 40L54 64 M73 39L72 65 M94 40L92 62'],
    ['#4e7637','M21 84L7 3Q22 30 27 84ZM20 84Q28 45 44 11L28 84ZM116 84L131 3 122 84ZM112 84Q98 46 97 18Q111 37 117 84Z'],
    ['#bbbd66','M8 84L1 38 15 84ZM114 84Q122 52 139 36L121 84ZM33 84Q38 72 63 50L38 84Z']
  ] : [
    ['#aa8655','M0 67Q70 35 140 50V82H0Z'],
    ['#673b2d','M71 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0M60 16Q68 13 71 22L76 52 50 55Z'],
    ['#f1ce96','M64 17L73 24 72 49 65 50Z'],
    ['#895f46','M93 17a5 5 0 1 1-10 0 5 5 0 1 1 10 0M84 23L91 23 100 50H79Z'],
    ['#f2dcc0','M54 57l6 1-2 3-6-1Zm14 4 5 1-2 3-5-1Zm-26 7 7 1-2 4-7-1Z']
  ]);
  if (crop && wide) {
    const frame=document.createElementNS(drawing.namespaceURI,'rect');
    ['x','y','width','height'].forEach((key,i)=>frame.setAttribute(key,crop[i]));
    frame.setAttribute('class','guide-focus-box');
    drawing.append(frame);
  } else if (crop) {
    const [x,y,w,h]=crop;
    backdrop.style.left=-100*x/w+'%';
    backdrop.style.top=-100*y/h+'%';
    backdrop.style.width=100*140/w+'%';
    backdrop.style.height=100*82/h+'%';
  }
  pic.append(backdrop,drawing);
  return pic;
}
function recordPlate(g,spot,slot) {
  const p=g.p;
  (p.bankPlates ||= []).push(spot);
  if(hasNotch(slot)) (p.bankFits ||= {})[spot]=slot;
  p.stand=true;
  g.tone('tap');
  saveAndShow(g,'관찰대가 멈췄다. 수첩에 그림을 그렸다.');
}
function modelStand(g,spot) {
  const { p, prop, task, action, level }=g;
  const fitting=spot!==undefined;
  const slot=fitting ? g.records[0]?.brickSlot : p.brickSlot;
  const chosen=hasNotch(slot), notch=chosen ? slot : 1;
  const origin=chosen ? '내 모형' : '연습용 받침';
  const name=spot===2?'갈대 틈의 상자':'높은 둑의 발걸음';
  g.stage.classList.add('guide-stand');
  function leave(){
    delete p.stand;
    saveAndShow(g,'탐험대로 돌아왔다.');
  }
  if (fitting && p.bankPlates?.includes(spot)) {
    const fit=p.bankFits?.[spot];
    if (hasNotch(fit)) {
      const focus=(spot===2 ? ['상자 모서리','엮은 무늬','오른쪽 갈대'] : ['발자국','옷자락','뒤쪽 사람'])[fit];
      let wide=false;
      const card=g.pin('전체 그림 보기',50,50,()=>{wide=!wide; draw();});
      card.classList.add('guide-view-card','guide-view-toggle');
      const tag=document.createElement('span');
      function draw() {
        task(name,wide ? '노란 선 안이 '+pressNames[fit]+' 홈에서 본 부분이다. 다시 누르면 커진다.' :
          pressNames[fit]+' 홈 · '+focus+' 확대. 그림을 눌러 전체와 견줘 보자.');
        tag.textContent=wide ? focus+' 확대' : '전체 그림 보기';
        card.replaceChildren(bankPlate(spot,fit,wide),tag);
      }
      draw();
    } else {
      task(name,'받침으로 관찰창을 받쳤다. 이 그림은 탐험 수첩에 남는다.');
      prop('guide-view-card',50,52).append(bankPlate(spot));
    }
    action('강둑 길로 돌아가기',leave);
    return;
  }
  task(fitting ? origin+'으로 관찰대 받치기' : '탐험대의 모형 벽돌',
    fitting ? (level===1 ? '관찰대 다리를 '+pressNames[notch]+'에 놓아요.' :
      '벽돌 윗면에 있는 노란 테두리의 홈을 찾아 관찰대 다리를 끼우자.') :
      '강가에서 가까이 볼 곳을 고르자. 짚대를 눌러 관찰대 홈을 내면 된다.');
  const base=prop('guide-block',50,58);
  base.append(fieldModel('brick',fitting ? notch : slot));
  const tool=g.pin(fitting?'관찰대 다리':'짚대',50,fitting?16:21,()=>{});
  const places=pressNames.map((name,i)=>g.pin(name,25+25*i,86,()=>{}));
  base.addEventListener('click',e=>{
    const r=base.getBoundingClientRect();
    places[Math.min(2,Math.floor(3*(e.clientX-r.left)/r.width))]?.click();
  });
  if (fitting) tool.classList.add('guide-tripod');
  else {
    tool.prepend(fieldModel('straw'));
    places.forEach((b,i)=>{
      b.dataset.view=['모서리','무늬','갈대'][i];
      b.setAttribute('aria-label',pressNames[i]);
      b.setAttribute('aria-description','강가에서 '+b.dataset.view+' 확대');
      b.classList.add('guide-pick-view');
    });
  }
  carryAcross(g,tool,places,i=>{
    if (!fitting) {
      p.brickSlot=i;
      delete p.stand;
      saveAndShow(g,pressNames[i]+'에 홈을 냈다. 벽돌을 말림터로 옮기자.');
    } else if (i!==notch) {
      base.classList.add('wobble');
      places[notch].classList.add('visited');
      g.tell('다리가 미끄러졌다. '+pressNames[notch]+' 홈에 끼워 보자.');
    } else recordPlate(g,spot,slot);
  });
  action(fitting?'강둑 길로 돌아가기':'말림터 작업으로',leave,true);
}

function brick(g) {
  const { p, stage, art, prop, pin, task, action, step, finish, tell, tone } = g;
  const guide = [
    ['짚을 흙으로 가져오기', '짚단을 집어 흙더미까지 끌어 보자.'],
    ['흙을 골고루 이기기', '반죽을 오른쪽으로 밀어 짚을 섞자. 반죽과 이기기를 차례로 짚어도 된다.'],
    ['나무틀에 채우기', '이긴 흙을 친구가 잡은 빈 틀에 옮겨 담자.'],
    ['말림터로 옮기기', '틀에서 나온 모형 벽돌을 오른쪽 말림터로 옮기자.']
  ];
  const n = p.step;
  art(n ? 'clay' : 'yard');
  prop('floor');
  if (g.level && n===3 && p.supported && p.stand) return modelStand(g);
  if (n === 3) {
    const hand = prop('guide-arm', 80, 49);
    hand.append(guideDrawing('0 0 192 90',[
      ['#efb47c','M188 26 90 45Q79 46 67 37L52 20Q44 15 42 23L53 41 34 39 14 22Q5 18 6 27L5 27Q-1 28 3 37L16 56Q30 71 66 74L187 76Z'],
      ['#cf8754','M4 38Q23 55 40 57L67 65Q80 67 110 56L110 74 66 74Q24 71 16 56Z'],
      ['none','M7 27L21 44 43 50 M3 33L18 49 40 56 M55 42Q70 45 75 54'],
      ['#1e675c','M99 38Q106 58 101 80L190 83V14Z'],
      ['#efa75b','M99 38Q106 58 101 80L113 81Q117 56 111 35Z'],
      ['#e5a453','M120 32L125 31Q131 56 128 81H123Q126 54 120 32Z'],
      ['#114138','M133 61Q157 63 190 50V83L130 81Z']
    ]));
    if (p.supported) hand.classList.add('lowered');
    if (g.level && !p.supported) {
      task('친구 손에 건네기', g.level === 1 ? '나무틀을 잡고 친구 손을 짚어요.' :
        '젖은 벽돌은 휘기 쉽다. 틀을 어디로 기울이면 두 사람이 함께 받칠까?');
      const clay=document.createElement('span');
      clay.className='guide-fresh';
      clay.append(fieldModel('brick'));
      const frame=pairOnStage(g, ['나무틀 기울이기',24,70], [['친구 손',61,61],['맨땅',80,33]], i => {
        if (i) {
          hand.classList.add('helping');
          clay.classList.add('crumbling');
          tell('모서리가 빠졌다. 친구가 한쪽을 받쳐 준다. 이번엔 손 쪽으로 기울이자.');
          return;
        }
        p.supported = true;
        p.trailNote = '기울인 틀을 친구가 두 손으로 받쳤다.';
        saveAndShow(g, '무게에 친구 팔이 내려갔다. 둘이서 말림터로 옮기자.');
      });
      frame.append(clay);
      return;
    }
  }
  if (!g.level) prop(n === 3 ? 'brick-prop' : 'brick-prop mould', n === 3 ? 51 : 70, 75);
  const spots = [
    [22, 72, 55, 68],
    [g.level ? 29 : 48, 67, 66, 67],
    [35, 70, 70, 75],
    [51, 75, 85, 61]
  ];
  const [x, y, tx, ty] = spots[n];
  const names = [
    ['짚단', '흙더미'],
    ['반죽', '이기기'],
    ['이긴 흙', '나무틀'],
    ['벽돌', '말림터']
  ];
  const [source, dest] = names[n];
  if (g.level && n===3 && hasNotch(p.brickSlot)) {
    task(guide[n][0], pressNames[p.brickSlot]+' 홈에서는 '+['상자 모서리가','엮은 무늬가','갈대 잎이'][p.brickSlot]+' 잘 보인다. 모형 벽돌을 오른쪽 말림터로 옮기자.');
  } else task(...guide[n]);
  const moved = () => {
    tone('tap');
    if (n === 3) {
      p.handoff = p.supported ? '틀째 함께 받침' : '한 장 옮김';
      finish();
    }
    else step(['짚이 흙 속에 들어갔다.', '흙에 짚이 고루 섞였다.', '친구가 틀을 들어 올렸다.'][n]);
  };
  let selected = false, missed = false;
  const choose = () => {
    if (missed) { missed = false; return; }
    selected = true;
    piece.classList.add('visited');
    tell(dest + ' 쪽으로 옮겨 보자.');
  };
  const piece = pin(source, x, y, choose);
  const target = pin(dest, tx, ty, () => (selected ? moved() : tell(source + '부터 잡아 보자.')));
  if (g.level) {
    piece.classList.add('guide-object','guide-load');
    piece.append(fieldModel(['straw','clay','mixed','brick'][n],p.brickSlot));
    target.classList.add('guide-bed');
    target.append(fieldModel(['earth','mixed','mould','brick'][n]));
    if (n===3) action(hasNotch(p.brickSlot)?'내 모형의 홈 바꾸기':'강가에서 쓸 홈 파기',()=>{
      p.stand=true;
      saveAndShow(g,'짚대를 잡고 자리를 골라 보자.');
    });
  }
  // 화면 위 끌기와 두 번 눌러 옮기기가 같은 작업을 수행한다.
  piece.style.touchAction = 'none';
  let drag;
  // 금빛 테두리와 손을 놓는 판정을 같은 좌표에서 확인한다.
  function ready(e) {
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (Math.hypot(dx,dy)<=10 || dx<=0) return false;
    const inside=(box,margin=0)=>!!box && e.clientX>=box.left-margin && e.clientX<=box.right+margin &&
      e.clientY>=box.top-margin && e.clientY<=box.bottom+margin;
    if (n===1 && dx>35 && dx>=Math.abs(dy) && inside(stage.getBoundingClientRect())) return true;
    return inside(target.getBoundingClientRect(),14) || inside(target.querySelector('svg')?.getBoundingClientRect(),14);
  }
  piece.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    missed = false;
    drag = { x: e.clientX, y: e.clientY };
    piece.setPointerCapture(e.pointerId);
  });
  piece.addEventListener('pointermove', (e) => {
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    const r = stage.getBoundingClientRect();
    if (g.level) {
      const progress=Math.max(0,Math.min(1,(e.clientX-drag.x)/(r.width*(tx-x)/100)));
      piece.style.setProperty('--lift',progress);
      target.classList.toggle('ready',ready(e));
    }
    piece.style.left = Math.max(6, Math.min(94, x+100*(e.clientX-drag.x)/r.width)) + '%';
    piece.style.top = Math.max(g.level?32:12, Math.min(88, y+100*(e.clientY-drag.y)/r.height)) + '%';
  });
  piece.addEventListener('pointerup', (e) => {
    if (!drag) return;
    piece.style.removeProperty('--lift');
    target.classList.remove('ready');
    const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    const lifted=drag.y-e.clientY>Math.abs(e.clientX-drag.x);
    const placed=ready(e);
    drag = null;
    if (placed) {
      moved();
      return;
    }
    if (distance > 10) {
      missed = true;
      if (n === 3) stage.querySelector('.guide-arm').classList.add('helping');
      tell(n===1 ? (lifted?'위로 말고 오른쪽으로 밀어 보자.':'반죽을 오른쪽으로 더 밀어 보자.') :
        n === 3 ? '벽돌이 기울자 친구가 한쪽을 받쳤다. 오른쪽으로 옮기자.' : '조금 빗나갔다. 두 자리를 차례로 짚어도 된다.');
    }
    piece.style.left = x + '%';
    piece.style.top = y + '%';
  });
  piece.addEventListener('pointercancel', () => {
    piece.style.removeProperty('--lift');
    target.classList.remove('ready');
    drag = null;
    piece.style.left = x + '%';
    piece.style.top = y + '%';
  });
  action('손동작 도움말', () => tell(source + ' 먼저, 그다음 ' + dest + ' 단추를 짚어도 된다.'), true);
}
fieldGames.brick = brick;

function saveAndShow(g, text) {
  g.save();
  g.render(text);
}

const bankPoints = [
  [12, 77],
  [27, 44],
  [35, 80],
  [49, 55],
  [69, 80],
  [69, 35],
  [88, 60]
];
const bankEdges = [
  [1, 2],
  [0, 3],
  [0, 3],
  [1, 2, 4, 5],
  [3, 6],
  [3, 6],
  [4, 5]
];
function trail(g, points, visited, edges) {
  const canvas = document.createElement('canvas');
  canvas.className = 'track';
  canvas.width = 800;
  canvas.height = 450;
  canvas.setAttribute('aria-hidden', 'true');
  g.stage.append(canvas);
  const c = canvas.getContext('2d');
  function line(a, b) {
    c.beginPath();
    c.moveTo(points[a][0] * 8, points[a][1] * 4.5);
    c.lineTo(points[b][0] * 8, points[b][1] * 4.5);
    c.stroke();
  }
  c.lineCap = 'round';
  c.setLineDash([6, 8]);
  c.lineWidth = 3;
  c.strokeStyle = '#ffefc5cc';
  edges.forEach((neighbors, i) => neighbors.filter((j) => j > i).forEach((j) => line(i, j)));
  c.strokeStyle = '#183f3b';
  c.lineWidth = 8;
  c.setLineDash([]);
  visited.slice(1).forEach((j, i) => line(visited[i], j));
  c.strokeStyle = '#ffd780';
  c.lineWidth = 4;
  visited.slice(1).forEach((j, i) => line(visited[i], j));
}
function river(g) {
  const { p, task, pin, prop, tell, save, render, finish, meter } = g;
  const path = p.path || [0],
    at = path.at(-1);
  const names = ['강둑', '높은 둑', '갈대 틈', '굽은 길', '모래턱', '그늘길', '누이 곁'];
  const high = at === 1, low = at === 2;
  let reuse=false;
  if (g.level && (low || high) && p.stand && p.views?.includes(at)) return modelStand(g,at);
  if (low || high) {
    g.stage.classList.add(high ? 'high-bank' : 'low-bank');
    if (high && (!g.level || !p.views?.includes(at))) prop('guide-silhouette',77,30);
    if (low) {
      const leaves=prop('guide-reeds',59,53);
      leaves.append(guideDrawing('0 0 150 214',[
        ['#4c6633','M28 215Q12 77 2 46Q31 95 36 214ZM55 214Q50 105 94 14Q81 73 61 214ZM97 215Q80 105 109 40L102 215ZM118 215Q122 122 148 73L126 215Z'],
        ['#b2b45a','M39 215Q54 124 12 26Q32 90 31 215ZM74 215L61 18Q62 162 68 214ZM123 215L124 20 115 215Z'],
        ['#9b6438','M50 33Q47 3 55 2Q64 0 65 32Z M118 25Q116 0 125 1Q134 0 130 25Z']
      ]));
    }
  }
  if (g.level && (low || high) && !p.views?.includes(at)) {
    task(high ? '둑 위에서 시선 옮기기' : '갈대 사이 들여다보기',
      high ? '멀리 다가오는 발걸음이 있다. 망원경을 발걸음 쪽으로 옮기자.' :
        '누이가 지켜보는 곳이다. 관찰창을 왼쪽으로 밀어 갈대 틈을 살피자.');
    const lens=pairOnStage(g, [high ? '망원경' : '관찰창',high ? 24 : 62,60],
      [[high ? '발걸음' : '왼쪽 틈',high ? 74 : 21,50]], () => {
        (p.views ||= []).push(at);
        p.trailNote = p.views.length > 1 ? '갈대 속 상자와 둑에서 본 발걸음을 이어 봤다.' :
          high ? '높은 둑에서 물가로 오는 사람을 먼저 봤다.' : '갈대 틈으로 상자가 보였다.';
        saveAndShow(g, p.trailNote);
      });
    lens.append(bankPlate(at));
    lens.dataset.miss=high ? '오른쪽 발걸음에 조금 더 가까이 가자.' : '왼쪽 틈에 관찰창을 맞춰 보자.';
    g.action('강둑으로 돌아가기', () => {
      p.path = path.slice(0,-1);
      saveAndShow(g,'다른 자리에서도 관찰해 보자.');
    },true);
    return;
  }
  if (low) g.stage.classList.add('bank-view');
  if (g.level && (high || low)) {
    const here=p.bankPlates?.includes(at) ? '관찰 그림 다시 보기' :
      hasNotch(g.records[0]?.brickSlot) ? '내 벽돌로 크게 보기' : '받침으로 크게 보기';
    const view=g.action(here,()=>{
      p.stand=true;
      saveAndShow(g,'탐험대의 관찰창으로 살펴보자.');
    });
    view.classList.add('guide-board');
    view.prepend(bankPlate(at,p.bankFits?.[at]));
    // 다른 자리에서 실제로 맞춘 홈이 지금 쓰는 모형과 같을 때만 설치를 재사용한다.
    const slot=g.records[0]?.brickSlot, other=high?2:1;
    const fits=record=>record?.bankPlates?.includes(other) && record.bankFits?.[other]===slot;
    if(hasNotch(slot) && p.views?.includes(other) && !p.bankPlates?.includes(at) &&
        (fits(p) || fits(g.records[1]))) {
      const use=g.action(pressNames[slot]+' 홈으로 바로 보기',()=>recordPlate(g,at,slot),true);
      use.prepend(fieldModel('brick',slot));
      view.parentElement.classList.add('guide-fit');
      reuse=true;
    }
  }
  if (at === 6) {
    const scenes = [
      [
        '갈대 사이의 울음',
        '바로의 딸이 상자를 열어 우는 아기를 보고 불쌍히 여겼다. 누가 아기에게 젖을 먹일 수 있을까?',
        '누이가 데려온 어머니',
        '출 2:5–9',
        'nile'
      ],
      [
        '아이가 자란 뒤',
        '친어머니가 아기를 길렀다. 자란 아이를 데려간 곳에서 그를 아들로 삼은 사람이 누구인지 확인하자.',
        '바로의 딸',
        '출 2:9–10',
        'court'
      ]
    ];
    const [heading, words, name, ref, photo] = scenes[p.step];
    g.art(photo);
    task(heading, words);
    meter(ref);
    if (!p.step) prop('basket', 66, 58);
    pin(name, 61, 68, () => (p.step === 0 ? g.step('시간이 흘렀다. 모세가 자란 뒤의 기록이다.') : finish()));
    pin(p.step === 0 ? '궁의 신하' : '바로', 23, 55, () =>
      tell(
        p.step === 0
          ? '누이가 어머니를 부르러 갔다. 출 2:8을 확인해 보자.'
          : '출 2:10에서 아이에게 이름을 준 사람을 찾아보자.'
      )
    );
    return;
  }
  task('강둑을 따라가기', reuse ? '직접 끼우거나 맞춘 홈을 쓰자. 점선을 따라가도 된다.' :
    '점선으로 이어진 옆 자리를 눌러 가자. 높은 둑과 갈대 틈에서 보이는 모습이 다르다.');
  if (!g.level) prop('basket', 59, 45);
  else if (p.views?.length) {
    const view=(high || low) ? at : p.views.at(-1);
    prop('guide-window',12,17).append(bankPlate(view,p.bankFits?.[view]));
  }
  trail(g, bankPoints, path, bankEdges);
  const details = [
    '강둑에서 출발했다.',
    '높은 둑 너머, 갈대 사이의 상자가 보인다.',
    '물가를 바라보니 갈대 사이에 작은 틈이 보인다.',
    '물소리를 따라 굽은 길에 닿았다.',
    '물에서 한 걸음 물러선 모래턱이다.',
    '그늘 사이로 누이가 지켜보는 자리가 보인다.'
  ];
  bankPoints.forEach(([x, y], i) => {
    const b = pin(names[i], x, y, () => {
      if (!bankEdges[at].includes(i)) {
        tell(i === at ? '지금 서 있는 자리다.' : '먼저 점선으로 이어진 옆 자리를 골라 보자.');
        return;
      }
      if (i === 6 && g.level === 3 && (p.views?.length || 0)<2) {
        tell('두 시선이 모두 필요하다. 굽은 길로 돌아가 ' + (p.views?.includes(1) ? '갈대 틈' : '높은 둑') + '에서 나머지를 확인하자.');
        return;
      }
      const back = path.indexOf(i);
      p.path = back >= 0 ? path.slice(0, back + 1) : [...path, i];
      save();
      render(i === 6 ? '물가에 닿았다. 바로의 딸이 상자를 발견한다.' : details[i]);
    });
    b.classList.toggle('visited', i === at);
    if (i === at) b.setAttribute('aria-current', 'step');
  });
  meter('발자국  ' + path.map((i) => names[i]).join(' › '));
  if (g.level===3) g.status('두 자리에서 관찰하기 · '+(p.views?.length||0)+'/2');
}
fieldGames.river = river;

// 몸을 접고 펴는 뒷다리와 땅 위 그림자를 따로 그려 도약 높이를 읽게 한다.
function drawFrog(c, x, y, size, height, direction) {
  c.save();
  c.translate(x, y);
  c.scale(direction * size, size);
  function oval(x, y, rx, ry, fill, rotation = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  function leg(points, width, color) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const [x, y] of points.slice(1)) c.lineTo(x, y);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();
  }
  oval(0, 2, 18 - height * 5, 4, 'rgba(30,30,20,.36)');
  c.translate(0, -height * 46);
  leg(
    [
      [-3, -3],
      [-14, -6],
      [-18 - height * 13, 3 + height * 5],
      [-24 - height * 15, 3 + height * 7]
    ],
    4,
    '#514b2c'
  );
  leg(
    [
      [5, -4],
      [12, 0],
      [16 + height * 6, 2 - height * 4]
    ],
    3,
    '#718542'
  );
  oval(-2, -7, 13, 8, '#354b30', -0.17);
  oval(0, -9, 12, 6, '#899647', -0.17);
  oval(9, -11, 8, 6, '#667e3e', -0.15);
  oval(10, -15, 3.4, 3, '#b3ba64');
  oval(11, -15, 1.6, 1.6, '#1e2d22');
  oval(-5, -8, 3.5, 1.7, '#5e673a');
  oval(0, -11, 2, 1.3, '#a9a755');
  c.restore();
}
function frogs(g) {
  const { p, art, stage, task, action, tell, step, finish, dispose, tone, prop, meter, save } = g;
  if (!p.called) {
    art('bush');
    task(
      '호렙에서 들린 부르심',
      '세월이 흘러 모세는 미디안에서 양 떼를 돌보고 있다. 가시떨기가 불타는데도 사라지지 않는다. 가까이에서 그 자리의 말씀을 찾아보자.'
    );
    g.meter('호렙 · 출 3:1–10');
    if (!p.heardCall) {
      g.pin('떨기 곁에서 듣기', 50, 66, () => {
        p.heardCall = true;
        save();
        g.render();
      });
      return;
    }
    g.evidence(
      '출 3:7–10',
      '하나님은 백성의 고통과 부르짖음을 아셨고, 모세를 바로에게 보내 백성을 이끌어 내게 하셨다.'
    );
    action('모세가 돌아간 애굽으로', () => {
      p.called = true;
      save();
      g.render('바로는 백성을 보내라는 말을 거절했다. 이제 둘째 재앙의 현장을 살펴보자.');
    });
    return;
  }
  const n = p.step;
  if (p.album !== undefined) {
    const places = ['강가','마당','부엌'];
    art('kitchen');
    task('사진으로 이동선 잇기',g.level === 1 ? '강가부터 마당, 부엌 순으로 사진을 짚어요.' :
      '처음 찍은 곳부터 순서대로 세 장을 이어 보자.');
    meter('이동선  ' + (places.slice(0,p.album).join(' → ') || '첫 사진을 찾아요'));
    const spots = [[18,52],[50,44],[82,52]];
    trail(g,spots,[2,0,1].slice(0,p.album),[[1,2],[0],[0]]);
    [1,2,0].forEach((v,i) => {
      const photo = g.pin(places[v]+' 사진',...spots[i],() => {
        if (v !== p.album) {
          tell('도약 순서가 다르다. ' + (p.album ? places[p.album-1]+' 다음으로 간 곳을' : '강가 사진을')+' 찾아보자.');
          return;
        }
        if (++p.album === 3) {
          p.trailNote = '세 장의 이동선 · 강가 → 마당 → 부엌';
          finish();
        } else saveAndShow(g,'사진이 이어졌다.');
      });
      photo.classList.add('guide-print');
      if (v<p.album) photo.classList.add('visited');
      const img = document.createElement('img');
      img.src = p.snapshots?.[v]?.startsWith('data:image/jpeg;base64,') ? p.snapshots[v] : assets[['frogBank','frogs','kitchen'][v]];
      img.alt = '';
      photo.prepend(img);
    });
    return;
  }
  art(['frogBank', 'frogs', 'kitchen'][n]);
  task(
    ['강가의 첫 도약', '마당으로 뛰어든 개구리', '부엌에서의 마지막 한 장'][n],
    g.level ? '그림을 눌러 관찰창을 옮기고, 개구리가 들어오면 사진을 찍자.' :
      '그림을 눌러 관찰창을 옮기고, 안으로 뛰어든 개구리를 찍자. 느리게 보고 싶으면 ‘한 동작씩’을 누르자.'
  );
  const scope = prop('scope', 50, 59);
  const canvas = document.createElement('canvas');
  canvas.className = 'frogview';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  let aim = 1,
    aimX = 0.5,
    aimY = 0.59,
    frame = 0,
    manual = matchMedia('(prefers-reduced-motion: reduce)').matches,
    raf = 0;
  const stamp = performance.now(),
    centers = [0.24, 0.5, 0.76],
    names = ['왼쪽', '가운데', '오른쪽'];
  const goal = [0,1,2][n];
  if (g.level) {
    const shadow = prop('guide-landing',centers[goal]*100,69);
    shadow.setAttribute('aria-hidden','true');
    g.status((g.level === 1 ? names[goal]+' 노란 고리로 옮겨요.' : '노란 고리 위를 지나는 개구리가 목표다.') +
      ' 한 동작씩 멈춰서 찍어도 된다.');
  }
  let visibleFrogs = [],
    lastLanding = 0;
  const meterEl = meter('');
  if (p.snapshots?.length) {
    const prev = prop('photo', 78, 8, 'img');
    prev.src = p.snapshots.at(-1);
    prev.alt = '직전에 찍은 개구리 사진';
  }
  function paint(now) {
    const r = stage.getBoundingClientRect(),
      w = Math.round(r.width),
      h = Math.round(r.height);
    if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    const c = canvas.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    const t = manual ? frame / 2 : (now - stamp) / 1250;
    const landing = Math.floor(t);
    if (landing !== lastLanding) {
      lastLanding = landing;
      if (!document.getElementById('records').open) tone('croak');
    }
    visibleFrogs = [];
    function jump(t, level, scale) {
      const cycle = ((t % 4) + 4) % 4,
        part = Math.floor(cycle),
        a = Math.max(0, Math.min(1, (cycle - part - 0.15) / 0.72));
      const stops = [0, 1, 2, 1, 0],
        left = centers[stops[part]],
        right = centers[stops[part + 1]],
        x = left + (right - left) * a;
      const height = Math.sin(a * Math.PI),
        size = scale * Math.min(w / 360, 1.6);
      visibleFrogs.push({ x: x * w, y: level * h - (height * 46 + 8) * size, r: 8 * size });
      drawFrog(c, x * w, level * h, size, height, right >= left ? 1 : -1);
    }
    jump(t + 0.85, 0.77, 0.49);
    jump(t + 2.15, 0.48, 0.4);
    jump(t, 0.68, 0.94);
    meterEl.textContent = '관찰창  ' + names[aim] + '   ·   사진 ' + n + '/3';
  }
  function loop(t) {
    paint(t);
    raf = requestAnimationFrame(loop);
  }
  if (manual) paint(stamp);
  else raf = requestAnimationFrame(loop);
  dispose(() => cancelAnimationFrame(raf));
  const resizer = new ResizeObserver(() => paint(performance.now()));
  resizer.observe(stage);
  dispose(() => resizer.disconnect());
  function target(i, x = centers[i], y = 0.59) {
    aim = i;
    aimX = x;
    aimY = y;
    scope.style.left = x * 100 + '%';
    scope.style.top = y * 100 + '%';
    paint(performance.now());
    tell(names[i] + (i === 1 ? '로' : '으로') + ' 관찰창을 옮겼다.');
  }
  names.forEach((name, i) => action(name, () => target(i), true));
  if (!n && g.level && g.records[1]?.bankPlates?.length) {
    const spot=g.records[1].bankPlates[0];
    const stand=action('강가 받침에 관찰창 놓기',()=>{
      target(goal);
      const old=stage.querySelector('.guide-compare');
      if (!old) prop('guide-compare',78,17).append(bankPlate(spot,g.records[1]?.bankFits?.[spot]));
      tell('강가에서 쓴 받침을 놓았다. 개구리가 고리 위로 뛰면 찍자.');
    },true);
    stand.classList.add('guide-board');
    stand.prepend(bankPlate(spot,g.records[1]?.bankFits?.[spot]));
  }
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const r = stage.getBoundingClientRect(),
      x = Math.max(0.08, Math.min(0.92, (e.clientX - r.left) / r.width)),
      y = Math.max(0.08, Math.min(0.92, (e.clientY - r.top) / r.height));
    target(Math.max(0, Math.min(2, Math.round((x - 0.24) / 0.26))), x, y);
  });
  const shutter = () => {
    paint(performance.now());
    const sw = stage.clientWidth,
      sh = stage.clientHeight,
      radius = scope.offsetWidth / 2;
    if (g.level && (Math.abs(aimX-centers[goal])>.12 || !visibleFrogs.some(f =>
      Math.abs(f.x/sw-centers[goal])<.12 && Math.hypot(f.x-aimX*sw,f.y-aimY*sh)<=radius+f.r))) {
      tell('목표에서 벗어났다. '+names[goal]+' 고리 위에 개구리가 올 때 한 장 찍자.');
      return;
    }
    if (!visibleFrogs.some((f) => Math.hypot(f.x - aimX * sw, f.y - aimY * sh) <= radius + f.r)) {
      tell('개구리가 관찰창에서 벗어났다. 다음 착지 자리를 기다려 보자.');
      return;
    }
    const picture = document.createElement('canvas');
    picture.width = 196;
    picture.height = 128;
    const shot = picture.getContext('2d'),
      back = stage.querySelector('.backdrop');
    if (!back.complete || !back.naturalWidth) {
      tell('풍경이 나타나면 다시 셔터를 눌러 보자.');
      return;
    }
    {
      const sw = stage.clientWidth,
        sh = stage.clientHeight,
        k = Math.max(sw / back.naturalWidth, sh / back.naturalHeight);
      const patch = sw * 0.46,
        left = Math.max(0, Math.min(sw - patch, aimX * sw - patch / 2)),
        top = Math.max(0, Math.min(sh - (patch * 128) / 196, sh * aimY - (patch * 128) / 196 / 2));
      shot.scale(196 / patch, 196 / patch);
      shot.translate(-left, -top);
      shot.drawImage(
        back,
        (sw - back.naturalWidth * k) / 2,
        (sh - back.naturalHeight * k) / 2,
        back.naturalWidth * k,
        back.naturalHeight * k
      );
      shot.drawImage(canvas, 0, 0, sw, sh);
      try {
        (p.snapshots ||= []).push(picture.toDataURL('image/jpeg', 0.8));
      } catch {
        /* 이 브라우저에서 사진 저장이 제한되면 위치를 기록한다. */
      }
    }
    p.photos = [...(p.photos || []), names[aim]];
    tone('photo');
    if (n === 2 && g.level) {
      p.album = 0;
      saveAndShow(g, '이제 내가 찍은 사진을 이어 보자.');
    } else if (n === 2) finish();
    else step('한 장 기록했다. 다음 장소의 발소리를 따라가자.');
  };
  const camera = g.pin('사진 찍기', 83, 85, shutter);
  camera.classList.add('shutter');
  camera.addEventListener('click', (e) => e.stopPropagation());
  action(
    '한 동작씩',
    () => {
      if (!manual) {
        manual = true;
        cancelAnimationFrame(raf);
      }
      frame = (frame + 1) % 8;
      paint(performance.now());
      tell('도약을 한 동작에서 멈췄다. 다시 눌러 다음 모습을 보자.');
    },
    true
  );
}
fieldGames.frogs = frogs;

function sea(g) {
  const { p, art, task, pin, step, finish, tell, tone, prop, action } = g;
  const n = p.step;
  if (!p.departed) {
    art(p.sawDoor ? 'departing' : 'door');
    if (!p.sawDoor) {
      task(
        '유월절 밤, 집에서 길을 준비하기',
        '개구리 재앙 뒤에도 바로는 계속 거절했다. 마지막 재앙을 앞두고 이스라엘 가족들이 하나님의 말씀대로 문설주와 인방에 표를 한 집에 머물렀다.'
      );
      g.meter('유월절 밤 · 출 12:21–28');
      pin('집 안에서 기다리기', 49, 65, () => {
        p.sawDoor = true;
        g.save();
        g.render();
      });
    } else {
      task(
        '떠나는 일행 따라잡기',
        '밤중에 바로가 모세와 아론을 불러 백성과 함께 떠나라고 했다. 길 위의 일행을 찾아 애굽에서 출발하자.'
      );
      g.meter('애굽을 나서다 · 출 12:31–42');
      pin('일행과 출발', 59, 66, () => {
        p.departed = true;
        g.save();
        g.render();
      });
    }
    return;
  }
  if (n === 0) {
    art('sea');
    task(
      '밤바람의 방향 찾기',
      '추격대의 소리가 뒤에서 들린다. 그림에서 바람이 거세게 부는 물가를 짚어 보자.'
    );
    pin('뒤쪽 진영', 24, 68, () => tell('뒤에는 추격대가 있다. 앞의 바닷가를 살펴보자.'));
    pin('바람 부는 물가', 74, 56, () => step('밤새 동풍이 불었다. 앞에 마른 길이 보인다.'));
  } else if (n <= 3) {
    art('walls');
    task('마른 땅을 건너기', '물벽 사이로 이어진 발자국을 따라 일행과 건너자.');
    const coords = [
      [21, 79],
      [48, 65],
      [71, 49]
    ];
    trail(
      g,
      coords,
      Array.from({ length: n - 1 }, (_, i) => i),
      [[1], [0, 2], [1]]
    );
    coords.forEach(([x, y], i) => {
      const b = pin('발자국 ' + (i + 1), x, y, () => {
        if (i !== n - 1) { tell('지금 선 자리와 가까운 발자국부터 따라가자.'); return; }
        const now = Date.now();
        if (p.lastFoot) (p.stride ||= []).push(Math.max(280, Math.min(1100, now - p.lastFoot)));
        p.lastFoot = now;
        tone('tap');
        step('일행과 함께 한 걸음 더 건넜다.');
      });
      if (g.level >= 2) {
        b.setAttribute('aria-label', '발자국 ' + (i + 1));
        b.textContent = i === 1 ? '오른발' : '왼발';
        b.classList.add('guide-step');
      }
      if (i < n - 1) b.classList.add('visited');
    });
  } else {
    art('song');
    const short = t => t < 600;
    const show = beats => beats.map(t => short(t) ? '짧게' : '길게').join(' · ');
    let timers = [], lights;
    function listen(beats, isDrum) {
      if (!lights) {
        lights=prop('guide-song-lights',72,13);
        lights.setAttribute('aria-hidden','true');
      }
      timers.forEach(clearTimeout);
      timers = [0,beats[0],beats[0]+beats[1]].map((ms,i) => setTimeout(() => {
        const signal=(isDrum ? '소고 ' : '걸음 ') + ['● ○ ○','○ ● ○','○ ○ ●'][i];
        lights.textContent=signal;
        const row=g.stage.querySelector('.guide-rhythm');
        if (row) row.dataset.beat=isDrum ? String(i) : '';
        tell(signal);
        tone(isDrum ? 'drum' : 'tap');
      },ms));
    }
    g.dispose(()=>timers.forEach(clearTimeout));
    if (g.level && p.reply && p.rhythm?.length===2 && p.stride?.length===2) {
      const echo=p.stride.map((t,i)=>short(t)===short(p.rhythm[i]));
      const matched=echo.every(Boolean);
      const first=echo.indexOf(false);
      task('친구에게 보낼 답장단','번호를 눌러 장단을 바꿔 보자.');
      g.meter('발걸음  '+show(p.stride)+'\n내 소고  '+show(p.rhythm));
      g.status((matched?'친구와 나란히!':(first+1)+'번 걸음은 '+(short(p.stride[first])?'짧게':'길게')+'!')+' 광야 걸음도 바뀐다.');
      const row = prop('guide-rhythm',50,32);
      for (const [i,d] of p.rhythm.entries()) {
        const span = document.createElement('span');
        span.style.flexGrow = short(d) ? 1 : 2.4;
        span.className = echo[i] ? 'matched' : '';
        row.append(span);
        const b=pin((i+1)+'번 · '+(short(d)?'짧게':'길게'),28+44*i,56,()=>{
          p.rhythm[i]=short(d)?900:360;
          tone('drum');
          saveAndShow(g,(i+1)+'번째 간격을 바꿨다.');
        });
        b.setAttribute('aria-label',(i+1)+'번 간격 바꾸기');
        b.classList.toggle('visited',echo[i]);
      }
      action('발걸음 다시 듣기',()=>listen(p.stride,false),true).classList.add('guide-audition');
      action('내 장단 듣기',()=>listen(p.rhythm,true),true).classList.add('guide-audition');
      action('친구에게 답장단 보내기',()=>{
        p.trailNote=(matched?'걸음을 맞춘 답장단':'친구에게 보낸 내 장단')+' · '+show(p.rhythm);
        finish();
      });
      return;
    }
    task(
      '건너편에서 소고 울리기',
      '방금까지 들리던 바람 대신 소고가 울린다. 원하는 간격으로 세 번 두드려 일행과 기쁨을 나누자.'
    );
    const drum = prop('drum', 51, 65, 'img');
    drum.src = assets.drum;
    drum.alt = '';
    if (p.stride?.length === 2) {
      g.meter('발걸음  ' + show(p.stride));
      if (g.level) {
        g.status('발걸음을 따라 치거나 내 가락을 만들자. ' + (p.rhythm?.length ? '내 소고 '+show(p.rhythm) : ''));
        action('발걸음 다시 듣기', () => listen(p.stride,false),true);
      }
    }
    const beat = () => {
      const now = Date.now();
      if (p.lastBeat) (p.rhythm ||= []).push(Math.max(160, Math.min(1400, now - p.lastBeat)));
      p.lastBeat = now;
      tone('drum');
      if (n === 6) {
        if (p.stride?.length === 2 && p.rhythm?.length === 2) {
          if (g.level) {
            p.reply=true;
            saveAndShow(g,'세 번 울린 소고를 발걸음과 나란히 놓았다.');
            return;
          }
          const echo = p.stride.every((v,i) => (v<600)===(p.rhythm[i]<600));
          p.trailNote = echo ? '발걸음의 두 간격을 소고로 옮겼다.' : '발걸음과 다른 나만의 장단을 만들었다.';
        }
        finish();
      }
      else step('둥! ' + (n - 3) + '/3');
    };
    const beatControl = pin('소고 치기', 51, 72, beat);
    if (n > 4) beatControl.classList.add('pulse-beat');
  }
}
fieldGames.sea = sea;

// 장막에 맡긴 짐과 탐험대가 보관하는 쪽표에 같은 무늬를 남긴다.
const hasKnot=k=>Number.isInteger(k) && k>=0 && k<3;
function knotMark(level,k) {
  return (level===3 ? ['●◆','◆●','◆◆'] : ['●','◆','■'])[k];
}
function knotName(level,k) {
  return (level===3 ? ['원 다음 마름모','마름모 다음 원','마름모 둘'] : ['원','마름모','네모'])[k];
}
function tagBag(bag,level,k) {
  bag.setAttribute('aria-label','짐');
  const seal=document.createElement('span');
  seal.className='guide-knot';
  seal.setAttribute('aria-hidden','true');
  seal.textContent=knotMark(level,k);
  bag.append(seal);
  return seal;
}
// 등불은 선택 도구다. 장막을 기억하면 곧바로 짚어도 된다.
function knotLamp(g,tents,target,mark,practice=false) {
  const list=tents.slice().sort((a,b)=>parseFloat(a.style.left)-parseFloat(b.style.left));
  const flags=list.map(b=>b.dataset.flag);
  const source=list.indexOf(tents[target]);
  const friend=g.level===2?'휴':'온우';
  const brief=k=>knotName(g.level,k);
  const ticket=g.prop('guide-ticket',15,34);
  const label=practice?'연습용':'내 표';
  ticket.textContent=label;
  const seal=document.createElement('b');
  seal.textContent=knotMark(g.level,mark);
  ticket.append(seal);
  ticket.setAttribute('aria-label',label+' · '+brief(mark));
  ticket.setAttribute('role','img');
  let current=-1,drag=null,skipClick=false;
  const lamp=g.pin('등불',84,32,e=>{
    if(skipClick && e.detail) {skipClick=false;return;}
    shine((current+1)%3);
  });
  lamp.classList.add('guide-knot-lamp');
  lamp.prepend(guideDrawing('0 0 32 36',[
    ['none','M10 10V7a6 6 0 0 1 12 0v3'],
    ['#ffe495','M5 12h22l-3 17H8Z'],
    ['#bc6c34','M3 12L9 7H23L29 12Z M5 34l3-5h16l3 5Z'],
    ['#ff993e','M16 15c-2 6-7 8-3 12q3 3 6 0c4-4 0-9-3-12Z']
  ]));
  function shine(index) {
    current=index;
    const k=(mark+index-source+3)%3;
    list.forEach((b,i)=>{
      b.classList.toggle('lit',i===index);
      b.dataset.flag=i===index?knotMark(g.level,k):flags[i];
    });
    const name=list[index].getAttribute('aria-label');
    g.tell(friend+'의 등불 · '+name+'은 '+brief(k)+'. 내 표는 '+brief(mark)+'.');
  }
  lamp.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
    e.preventDefault();
    shine(((current<0 && e.key==='ArrowLeft'?0:current)+(e.key==='ArrowLeft'?2:1))%3);
  });
  lamp.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    skipClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    lamp.setPointerCapture(e.pointerId);
  });
  lamp.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
    skipClick=true;
    const r=g.stage.getBoundingClientRect();
    const index=Math.max(0,Math.min(2,Math.floor((e.clientX-r.left)*3/r.width)));
    if(index!==current) shine(index);
  });
  lamp.addEventListener('lostpointercapture',()=>{drag=null;});
  return tent=>{
    const i=list.indexOf(tent);
    shine(i);
    const k=(mark+i-source+3)%3;
    return '내 표는 '+brief(mark)+', 여기는 '+brief(k)+'. 다른 곳을 비춰 보자.';
  };
}

// 네 야영은 40년을 돌아보는 탐험대 수첩이다. 사진·장단·짐이 없는 옛 수첩도 이어진다.
function guidedCampMemory(g) {
  const { p, level, records, stage, art, prop, meter, status, action, task, tell, pin, tone } = g;
  const next = p.memories?.length || 0, id = [0,2,3,7][next];
  const entry = records[id] || {};
  const close = (p.easySteps || 0) >= 2;
  const who = ['','최온','휴','온우'][level];
  art('tents');
  stage.classList.add('night');
  prop('stars');
  meter('40년을 돌아보며 · 야영 '+(next+1)+' / 4');
  function help(clue,brief=clue) {
    const message = who+'의 메모 · '+clue;
    if (level===1 || close) status(who+'의 메모 · '+brief);
    else status('두 번 천천히 걸으면 친구가 먼저 메모를 펼쳐 줘요.');
    action('야영 수첩 보기',()=>tell(message),true);
  }
  function remember(note) {
    (p.memories ||= []).push(id);
    (p.wayNotes ||= [])[next]=note;
    p.campsite=false;
    p.easySteps=0;
    delete p.echoBeats;
    delete p.campPhotos;
    if (next===3) {
      p.trailNote='광야의 40년을 돌아보며 꺼낸 네 장의 기억';
      g.finish();
    } else saveAndShow(g,note);
  }
  function picture(button, fallback, saved) {
    button.classList.add('guide-print');
    const img = document.createElement('img');
    img.src=typeof saved==='string' && saved.startsWith('data:image/jpeg;base64,') ? saved : assets[fallback];
    img.alt='';
    button.prepend(img);
  }
  if (!next) {
    task('첫 야영 · 일터 찾기', ['','벽돌을 말리던 곳을 짚어요.','짚과 흙을 섞은 곳을 찾아보자.','애굽에서 백성이 힘들게 일하던 현장의 기록을 고르자.'][level]);
    help(entry.memory || '짚을 흙에 섞고 틀을 받쳤다.');
    const choices = [[2,'개구리','frogBank'],[0,'벽돌','clay'],[3,'소고','drum'],[7,'장막','tents']].slice(0,level+1);
    choices.forEach(([v,label,name],i)=>{
      const b=pin(label+' 기록',100*(i+.5)/choices.length,52,()=>{
        if (v===id) return remember(entry.memory || '말림터까지 옮긴 벽돌');
        b.classList.add('turned');
        tell('이 사진은 '+chapters[v].place+'의 기록이다. 다른 곳을 살펴보자.');
      });
      b.classList.add('guide-memory');
      if (v===0 && hasNotch(entry.brickSlot)) b.prepend(fieldModel('brick',entry.brickSlot));
      else picture(b,name,records[v]?.snapshots?.[0]);
    });
    return;
  }
  if (next===1) {
    const places=['강가','마당','부엌'];
    const order=level===1 ? [1] : level===2 ? [1,0] : [2,1,0];
    const pos=p.campPhotos || 0;
    task('둘째 야영 · 개구리 사진', ['','강가와 부엌 사이에 찍은 마당 사진을 짚어요.',
      '부엌 사진부터 거꾸로 돌아가자. 부엌 직전에는 어디였을까?',
      '마지막으로 도착한 곳부터 첫 도약까지, 사진을 거꾸로 잇자.'][level]);
    const first=level===2 ? [2] : [];
    const marked=first.concat(order.slice(0,pos));
    const shown=marked.map(i=>places[i]).join(' → ');
    const spots=[[18,54],[50,46],[82,54]], slots=[1,0,2];
    trail(g,spots,marked.map(i=>slots.indexOf(i)),[[2,1],[0],[0]]);
    const clue=level===1 ? '강가 → 마당 → 부엌' : '부엌 → 마당 → 강가';
    help(shown ? shown+'까지 찾음 · 다음은 '+places[order[pos]] : clue);
    slots.forEach((v,i)=>{
      const b=pin(places[v]+' 사진',...spots[i],()=>{
        if (v!==order[pos]) {
          tell(places[v]+' 사진이다. '+(level===1?'가운데 장면을 찾자.':'거꾸로 짚자. '+clue));
          return;
        }
        tone('tap');
        if (pos+1===order.length) return remember(level===1?'두 번째 사진은 마당':clue);
        p.campPhotos=pos+1;
        saveAndShow(g, (shown?shown+' → ':'')+places[v]+' · 바로 전 사진을 찾아보자.');
      });
      picture(b,['frogBank','frogs','kitchen'][v],entry.snapshots?.[v]);
      b.classList.toggle('visited',marked.includes(v));
    });
    return;
  }
  if (next===2) {
    const rhythm=Array.isArray(entry.rhythm) && entry.rhythm.length===2 &&
      entry.rhythm.every(n=>Number.isFinite(n) && n>=100 && n<=2000) ? entry.rhythm : null;
    const beats=rhythm || [360,900], names=beats.map(n=>n<600?'짧게':'길게');
    const pos=p.echoBeats || 0;
    const note=(rhythm?'내 소고':'연습 장단')+' · '+names.join(' → ');
    task('셋째 야영 · 답장단', level===1 ? '소고의 두 간격을 차례로 짚어요. '+(pos+1)+'번은 '+names[pos]+'!' :
      (rhythm?'바다 건너편에서 친 장단을 다시 보내자. ':'기록된 장단이 없어 연습 장단으로 맞춰 보자. ')+(pos+1)+'번 간격을 짚자.');
    help(note);
    const row=prop('guide-rhythm',50,32);
    for (const [i,d] of beats.entries()) {
      const span=document.createElement('span');
      span.style.flexGrow=d<600 ? 1 : 2.4;
      if (i<pos) span.className='matched';
      row.append(span);
    }
    let timers=[];
    const cancel=()=>timers.forEach(clearTimeout);
    g.dispose(cancel);
    action('장단 들어 보기',()=>{
      cancel();
      timers=[0,beats[0],beats[0]+beats[1]].map((ms,i)=>setTimeout(()=>{
        tone('drum');
        tell(['● ○ ○','○ ● ○','○ ○ ●'][i]+' · '+names.join(' → '));
      },ms));
    },true);
    ['짧게','길게'].forEach((name,i)=>pin(name,30+40*i,60,()=>{
      cancel();
      tone('drum');
      if (name!==names[pos]) return tell((pos+1)+'번 간격은 '+names[pos]+'! 소고 소리 사이를 살펴보자.');
      if (pos) return remember(note);
      p.echoBeats=1;
      saveAndShow(g,'첫 간격이 맞았다. 두 번째 간격으로 답하자.');
    }));
    return;
  }
  const flags=['해','달','별'].slice(0,level===1?2:3);
  const previous=Array.isArray(entry.camps) ? entry.camps.filter(v=>flags.includes(v)) : [];
  const last=previous.at(-1);
  const compare=last && level>1;
  const mark=hasKnot(entry.knot)?entry.knot:flags.indexOf(last);
  task('마지막 야영 · 내 짐',compare?'장막 자리가 바뀌었다. 등불을 누르거나 끌어 끈 무늬를 보고, 지난번 짐을 두었던 곳에 다시 놓자.' :
    last?'구름을 살피며 마지막으로 짐을 두었던 장막에 다시 놓자.' :
    '저장된 짐 자리가 없어요. 마지막 밤을 보낼 장막을 직접 정해요.');
  help(last ? (level===3 && previous.length>1 ? previous.join(' → ')+' 순서로 두었다.' : last+' 장막에 두었다.') :
    '짐을 집고 장막 하나를 골라요.',compare ? (hasKnot(entry.knot)?'지난 짐 끈 · ':'연습용 끈 · ')+knotName(level,mark):undefined);
  const bag=pin('짐',50,32,()=>{});
  const pack=document.createElement('img');
  pack.src=assets.basket;
  pack.alt='';
  bag.prepend(pack);
  // 두 번째 야영의 위치를 그대로 누르지 않고 무늬나 표식을 다시 보게 한다.
  const offset=compare ? (mark===1 ? 2 : 0) : 1;
  const tents=flags.map((name,i)=>{
    const b=pin(name+' 장막',100*((i+offset)%flags.length+.5)/flags.length,68,()=>{});
    b.classList.add('guide-tent');
    b.setAttribute('aria-label',name+' 장막');
    b.dataset.flag=['☀','☾','★'][i];
    return b;
  });
  if(compare) tagBag(bag,level,mark);
  const inspect=compare && knotLamp(g,tents,flags.indexOf(last),mark,!hasKnot(entry.knot));
  carryAcross(g,bag,tents,i=>{
    if (last && flags[i]!==last) {
      tents[i].classList.add('turned');
      tell(inspect?inspect(tents[i]):'지난 수첩에는 '+last+' 장막이다. 짐을 다시 집어 옮기자.');
      return;
    }
    const label=compare && hasKnot(entry.knot) ? '짐 끈 '+knotName(level,mark)+' · ' : '';
    remember(label+(last?'다시 찾은 ':'새로 정한 ')+flags[i]+' 장막');
  });
}
// 탐험대의 물통을 건드리면 광야 출발 때와 엘림 사진을 찍던 때가 바뀐다.
// 지난 기록을 보는 놀이여서 실제로 마신 물과 진도에는 영향을 주지 않는다.
function compareFlask(g,left) {
  if (![0,1,2].includes(left)) return;
  let start=false;
  const bottle=g.pin('탐험대 물통',78,16,()=>{
    start=!start;
    draw();
    g.stage.querySelector('.place-tag').textContent=start?'광야 출발 · 물 가득':['두 몫 다 마심','한 몫 나누어 마심','두 몫 모두 아낌'][left];
    g.tell(start ? '출발할 때는 두 몫이었다. 다시 눌러 엘림에서 남은 물을 보자.' :
      ['두 몫을 다 나눠 마셨다.','한 몫을 나누고 한 몫이 남았다.','그늘을 지나 두 몫이 그대로 남았다.'][left]);
    g.tone('tap');
  });
  bottle.classList.add('guide-flask');
  function draw() {
    const water=start?2:left;
    const name=(start?'출발':'엘림')+' '+water+'/2';
    const fig=guideDrawing('0 0 36 52',[
      ['#f5d291','M12 3H24V13Q32 16 32 25V47Q18 52 4 47V25Q4 16 12 13Z'],
      ['#fff6dd','M7 21H29V45H7Z'],
      ['#ac6644','M9 4H27V10H9Z'],
      ...(water ? [['#23b8c8',water===1?'M7 33H29V45H7Z':'M7 21H29V45H7Z']] : []),
      ['none','M7 33H29']
    ]);
    bottle.replaceChildren(fig,'내 물통 ↔\n'+name);
    bottle.setAttribute('aria-label','내 물통 '+name+' · '+(start?'엘림':'출발')+'과 견주기');
  }
  draw();
}
function caravan(g, longWalk) {
  const { p, stage, art, task, prop, meter, action, tell, render, save, finish, tone } = g;
  const end = longWalk ? 12 : (p.walkStop || 7);
  const label = longWalk ? '긴 여정' : '샘까지';
  if (longWalk && g.level && p.campsite) return guidedCampMemory(g);
  if (!longWalk && p.resting) {
    art('desert');
    task('뒤처진 친구에게 물 건네기',g.level === 1?'물통을 잡고 그늘 속 친구를 짚어요.' :
      '걸음이 느려진 친구가 햇볕을 피했다. 그늘로 물통을 옮겨 보자.');
    const rock = prop('guide-shade',73,59,'img');
    rock.src = assets.rock;
    rock.alt = '';
    pairOnStage(g,['물통',18,57],[['친구 곁',72,64],['햇볕',45,31]],i=>{
      if (i) { tell('햇볕 아래서는 물이 금세 따뜻해진다. 친구 곁에 놓자.'); return; }
      p.water = (p.water ?? 2)-1;
      p.shared = (p.shared||0)+1;
      p.heat = 0;
      p.resting = false;
      p.helped = true;
      p.trailNote = '그늘로 물통을 옮겨 친구와 나란히 걸었다.';
      saveAndShow(g,'친구가 기운을 차려 두 사람이 보폭을 맞췄다.');
    });
    action('나란히 그늘에서 쉬기',()=>{
      p.resting = false;
      p.heat = 0;
      p.helped = true;
      p.trailNote = '물통은 아끼고 친구와 함께 그늘에서 쉬었다.';
      saveAndShow(g,p.trailNote);
    }, true);
    return;
  }
  if (g.level && !longWalk && p.arrival) {
    art('oasis');
    compareFlask(g,p.water??2);
    task('샘 곁의 야영지에 표시하기', '마라에서 쓴 물을 만난 뒤, 샘 열둘과 종려나무가 있던 곳은 어디였을까? 사진에 장소를 붙여 보자.');
    meter('탐험대의 길 · '+(p.shortcut ? '모래 고개' : '그늘 샛길')+' · 남은 물 '+(p.water??2)+'/2');
    const labels=g.level===1 ? [['마라',25,68],['엘림',75,68]] :
      [['마라',17,68],['르비딤',50,68],['엘림',83,68]];
    pairOnStage(g,['샘 사진',50,32],labels,i=>{
      const name=labels[i][0];
      if (name!=='엘림') {
        tell(name==='마라'?'마라에서는 쓴 물을 만났다. 물샘과 종려나무 곁에서 진을 친 곳을 찾아보자.':
          '르비딤은 뒤에 반석에서 물을 마신 곳이다. 출 15:27의 샘을 찾자.');
        return;
      }
      p.trailNote=(p.trailNote||'친구와 길을 걸었다.')+' '+(p.shortcut?'물 두 몫을 나눠 모래 고개로':'그늘 샛길로')+' · 엘림 사진 · 남은 물 '+(p.water??2)+'/2';
      finish();
    });
    return;
  }
  if (g.level && !longWalk && !p.walkStop && (p.distance||0)>=4) {
    art('desert');
    const water=p.water??2;
    meter('탐험대 · 열기 '+(p.heat||0)+'/5 · 물 '+water+'/2');
    task('어떤 길로 갈까?', '친구와 마실 물 두 몫이 있으면 고개를 넘을 수 있다. 그늘을 따라 돌아가면 물통을 쓰지 않아도 된다.');
    const fork=[[49,77],[24,39],[77,33]];
    trail(g,fork,[],[[1,2],[0],[0]]);
    const mark=prop('caravan',49,77);
    for (let j=0;j<3;j++) mark.append(document.createElement('i'));
    function pick(shortcut) {
      if (shortcut && water<2) {
        tell('고개를 넘으려면 물 두 몫이 필요하다. 남은 물은 '+water+'몫이다. 그늘로 돌아가자.');
        return;
      }
      p.shortcut=shortcut;
      p.walkStop=p.distance+(shortcut?3:5);
      if(shortcut){
        p.water=water-2;
        p.shared=(p.shared||0)+1;
        p.heat=0;
      }
      p.lane=shortcut?'sun':'shade';
      saveAndShow(g,shortcut?'남은 물을 나눠 마시고 고개로 향했다.':'물을 아껴 그늘 사이의 길로 들어섰다.');
    }
    g.pin('모래 고개',24,39,()=>pick(true));
    g.pin('그늘 샛길',77,33,()=>pick(false));
    g.status('고개 · 물 2 / 3걸음　샛길 · 물 0 / 5걸음');
    return;
  }
  const placeTag=stage.querySelector('.place-tag');
  const placeName=placeTag.textContent;
  const rhythm = !longWalk && g.level && g.records[3]?.rhythm;
  const withDrum = Array.isArray(rhythm) && rhythm.length===2 && rhythm.every(t=>Number.isFinite(t) && t>0);
  task(
    longWalk ? '여러 해를 함께 걷기' : '일행과 샘까지 걷기',
    longWalk && g.level ? '두 번 천천히 걸으면 야영지에서 친구가 메모를 펼쳐 줘요. 꾹 눌러 빨리 가면 직접 수첩을 열어 봐요.' :
      withDrum ? '꾹 눌러 걷거나 내 소고를 짚자. 짧으면 그늘 한 걸음, 길면 볕으로 두 걸음이다.' :
      '그림의 걷기 단추를 꾹 누르면 전진한다. 볕에 지치면 그늘로 방향을 바꾸거나 일행과 물을 나누자.'
  );
  const haze = prop('heat'),
    sun = prop('sun'),
    mirage = prop('mirage');
  const spots = [
    [10, 74],
    [28, 60],
    [47, 69],
    [66, 47],
    [87, 58]
  ];
  trail(g, spots, [], [[1], [0, 2], [1, 3], [2, 4], [3]]);
  const mark = prop('caravan', 10, 74);
  mark.setAttribute('aria-hidden', 'true');
  for (let j = 0; j < 3; j++) {
    const person = document.createElement('i');
    mark.append(person);
  }
  if (longWalk) prop('stars');
  const time = longWalk ? prop('years-badge', 66, 28) : null;
  const meterEl = meter('');
  let timer,
    walkButton,
    drumButton,
    turnButton,
    fastButton,
    slowButton,
    running = false,
    ignoreClick = false;
  function night() {
    return longWalk && Math.floor((p.distance || 0) / 3) % 2 === 1;
  }
  function update() {
    const distance = p.distance || 0,
      heat = p.heat || 0,
      water = p.water ?? 2,
      isNight = night();
    const view = !longWalk && distance >= end-2 ? 'oasis' : longWalk && isNight ? 'tents' : 'desert';
    if (stage.dataset.view !== view) {
      stage.dataset.view = view;
      art(view);
    }
    stage.classList.toggle('night', isNight);
    stage.classList.toggle('hot', !isNight && heat >= 3);
    stage.classList.toggle('lagging', !isNight && heat >= 2);
    stage.querySelector('.backdrop').style.transform =
      'scale(1.08) translateX(' + (3 - (distance / end) * 6) + '%)';
    haze.style.opacity = isNight ? '.12' : String(0.45 + heat * 0.1);
    mirage.style.visibility = isNight ? 'hidden' : 'visible';
    sun.style.left = 14 + (distance / end) * 62 + '%';
    const pos = Math.min(4, (distance / end) * 4),
      i = Math.min(3, Math.floor(pos)),
      blend = pos - i;
    mark.style.left = spots[i][0] + (spots[i + 1][0] - spots[i][0]) * blend + '%';
    mark.style.top =
      spots[i][1] + (spots[i + 1][1] - spots[i][1]) * blend + (p.lane === 'shade' ? -4 : 2) + '%';
    if (time)
      time.textContent = distance ? '약 ' + Math.floor((distance / end) * 40) + '년째' : '여정의 시작';
    const sky = isNight ? '별빛' : g.level && !longWalk ? '낮' : '볕';
    meterEl.textContent = sky + ' · 열기 ' + heat + '/5 · 물 ' + water + '/2';
    g.status(label + '  ' + distance + ' / ' + end + '걸음' +
      (!isNight && heat >= 2 ? ' · 친구가 뒤처져요' : ''));
    if (drumButton) {
      placeTag.textContent=placeName;
      const slot=p.pace===1?1:0;
      const fast=rhythm[slot]>=600;
      drumButton.textContent='내 소고 '+(slot+1)+'번\n'+(fast?'길게 · 볕 2':'짧게 · 그늘 1');
      drumButton.classList.toggle('guide-fast',fast);
    }
    turnButton.textContent = p.lane === 'shade' ? '햇볕 길로 ↗' : '그늘 길로 ↗';
    turnButton.setAttribute('aria-pressed', String(p.lane === 'shade'));
    walkButton.textContent = p.lane === 'shade' ? '그늘로 꾹 걷기' : '앞으로 꾹 걷기';
    fastButton.textContent = isNight ? '별빛 따라 두 걸음' : '햇볕 길 두 걸음';
    slowButton.textContent = isNight ? '일행과 천천히' : '그늘 길 한 걸음';
  }
  function stop() {
    clearInterval(timer);
    running = false;
    stage.classList.remove('walking');
  }
  function move(fast, drum=false) {
    const heat = p.heat || 0,
      isNight = night();
    if (heat >= 4 && fast && !isNight) {
      stop();
      if (drumButton) placeTag.textContent='그늘 한 걸음 먼저!';
      tell('발걸음이 느려졌다. 그늘에서 한 걸음 걷거나 물을 나누자.');
      return;
    }
    if (drum) {
      p.pace=p.pace===1?0:1;
      p.lane=fast?'sun':'shade';
    }
    p.distance = Math.min(end, (p.distance || 0) + (fast ? 2 : 1));
    p.heat = Math.min(5, Math.max(0, heat + (isNight ? -1 : fast ? 2 : -1)));
    if (!fast) {
      p.shade = (p.shade || 0) + 1;
      if (g.level && longWalk) p.easySteps=(p.easySteps || 0)+1;
    }
    tone(drum?'drum':'tap');
    if (g.level && longWalk && p.distance >= 3*((p.memories?.length||0)+1)) {
      stop();
      p.distance = 3*((p.memories?.length||0)+1);
      p.campsite = true;
      saveAndShow(g,'어느새 밤이다. 수첩 속 한 장을 꺼내자.');
      return;
    }
    if (g.level && !longWalk && !p.walkStop && p.distance>=4) {
      stop();
      p.resting = !p.helped && (p.water??2)>0;
      saveAndShow(g,p.resting?'친구가 그늘에 앉았다.':'물을 다 나누고 갈림길에 도착했다.');
      return;
    }
    if (p.distance === end) {
      stop();
      if (g.level && !longWalk) {
        p.arrival=true;
        saveAndShow(g,'종려나무 곁에 도착했다. 사진에 담은 자리를 표시하자.');
        return;
      }
      finish();
      return;
    }
    save();
    update();
    tell(
      isNight
        ? '별빛 아래 일행의 걸음이 다시 맞았다.'
        : fast
          ? '뜨거운 바람을 맞으며 두 걸음 나아갔다.'
          : '그늘에서 숨을 고르며 한 걸음 나아갔다.'
    );
  }
  // 한 번에 한 간격만 사용한다. 열기에 막히면 그늘에서 쉬고 같은 박자로 다시 출발한다.
  if (withDrum) {
    drumButton=g.pin('내 소고',23,34,()=>{
      stop();
      move(rhythm[p.pace===1?1:0]>=600,true);
    });
    drumButton.classList.add('guide-pace');
  }
  turnButton = g.pin('그늘 길로 ↗', 79, 19, () => {
    p.lane = p.lane === 'shade' ? 'sun' : 'shade';
    save();
    update();
    tell(p.lane === 'shade' ? '그늘 쪽으로 방향을 바꿨다.' : '햇볕 길로 방향을 바꿨다.');
  });
  walkButton = g.pin('앞으로 꾹 걷기', 77, 82, () => {
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    move(p.lane !== 'shade');
  });
  walkButton.classList.add('walkpad');
  walkButton.style.touchAction = 'none';
  walkButton.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    ignoreClick = false;
    stop();
    running = true;
    walkButton.setPointerCapture(e.pointerId);
    stage.classList.add('walking');
    timer = setInterval(() => {
      if (running) {
        ignoreClick = true;
        move(p.lane !== 'shade');
      }
    }, 530);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    walkButton.addEventListener(name, stop);
  g.dispose(stop);
  // 누르고 있는 동안 앱이 뒤로 가면 이동도 멈춘다.
  const pauseHidden = () => {
    if (document.hidden || document.getElementById('records').open) stop();
  };
  document.addEventListener('visibilitychange', pauseHidden);
  g.dispose(() => document.removeEventListener('visibilitychange', pauseHidden));
  const pauseDialog = new MutationObserver(pauseHidden);
  pauseDialog.observe(document.getElementById('records'), { attributes: true, attributeFilter: ['open'] });
  g.dispose(() => pauseDialog.disconnect());
  fastButton = action('햇볕 길 두 걸음', () => move(true));
  slowButton = action('그늘 길 한 걸음', () => move(false), true);
  action(
    '물을 나누고 쉬기',
    () => {
      const water = p.water ?? 2,
        heat = p.heat || 0;
      if (!water || !heat) {
        tell(!water ? '물주머니가 비었다. 그늘 길로 갈 수 있다.' : '아직 발걸음이 가볍다. 물을 아껴 두자.');
        return;
      }
      p.water = water - 1;
      p.heat = Math.max(0, heat - 3);
      p.shared = (p.shared || 0) + 1;
      save();
      update();
      tell('물주머니를 돌려 마셨다. 열기가 ' + p.heat + '로 떨어졌다.');
    },
    true
  );
  update();
}
fieldGames.desert = (g) => caravan(g, false);
fieldGames.years = (g) => caravan(g, true);

const campEvidence = [
  {
    name: '산길',
    x: 21,
    y: 35,
    art: 'sinai',
    text: '모세가 산에서 더디 내려오자 백성은 그에게 무슨 일이 생겼는지 모르겠다고 했다.',
    ref: '출 32:1'
  },
  {
    name: '금고리',
    x: 50,
    y: 62,
    art: 'rings',
    text: '백성은 아론에게 앞서 인도할 신을 만들라고 했다. 아론은 그들이 가져온 금고리로 송아지를 만들었다.',
    ref: '출 32:1–4'
  },
  {
    name: '진영',
    x: 77,
    y: 48,
    art: 'tablets',
    text: '백성은 송아지를 애굽에서 이끌어 낸 신이라 부르고 제사를 드렸다. 출 20:2–5에서 들은 말씀과 다른 선택이었다.',
    ref: '출 32:4–6'
  }
];
function camp(g) {
  const { p, art, task, pin, action, tell, save, render, finish, meter } = g;
  if (!p.covenant) {
    art('tents');
    if (g.level) compareFlask(g,g.records[4]?.waterLeft);
    task(
      '산 앞에 진을 치기',
      '애굽에서 나온 셋째 달에 이 산에 닿았다. 백성은 다른 신을 섬기지 말라는 말씀을 듣고 언약을 맺었다. 산 위에 올라간 모세는 사십 주야를 머물렀다.'
    );
    meter('시내 광야 · 출 19:1–2, 20:2–5, 24:3–8·18');
    pin('산 아래 진영으로', 53, 68, () => {
      p.covenant = true;
      save();
      render('모세가 더디 내려오자 진영에 사람들이 모였다.');
    });
    return;
  }
  const found = p.found || [],
    current = campEvidence[p.last];
  const pairs = [
    [1,'백성이 가져온 물건','백성이 아론에게 건넨 물건'],
    [0,'더디 내려온 모세','사람들이 기다리다 아론에게 모인 까닭'],
    [2,'제사를 드린 곳','전에 들은 말씀과 다른 선택이 드러난 곳']
  ];
  const paired = p.paired || 0;
  if (g.level && found.length === 3 && paired < g.level) {
    const [goal,simple,deeper] = pairs[paired];
    const matched=()=>{
      p.paired = paired+1;
      delete p.recheck;
      p.trailNote = '내 단서 · '+pairs.slice(0,p.paired).map(([n])=>campEvidence[n].name).join(' → ');
      saveAndShow(g,'기록이 이어졌다. '+campEvidence[goal].ref);
    };
    if (paired===1) {
      const pos = Number.isInteger(p.recheck) ? p.recheck : 1;
      const place=campEvidence[pos];
      art(place.art);
      task('금고리 앞의 일 찾기','기록을 앞뒤로 움직여 사람들이 아론에게 모이는 까닭을 찾자.');
      g.meter('조사한 순서 · '+found.map(i=>campEvidence[i].name).join(' → '));
      g.evidence(place.name+' · '+place.ref,place.text);
      const move=dir=>{
        p.recheck=found[(found.indexOf(pos)+dir+3)%3];
        saveAndShow(g,'내가 살펴본 자리로 돌아왔다.');
      };
      pin('앞 기록',18,51,()=>move(-1));
      pin('뒤 기록',82,51,()=>move(1));
      action('이 기록을 금고리 앞에 붙이기',()=>{
        if (pos!==goal) { tell(pos===1?'금고리를 내기 전에 사람들은 누구를 기다리고 있었을까?':'이 모습은 송아지를 만든 뒤의 일이다. 기다리던 때를 살피자.'); return; }
        matched();
      });
      return;
    }
    if (paired===2) {
      const sequence=(p.chain ||= []);
      art(campEvidence[sequence.at(-1) ?? 1].art);
      task('시간에 맞춰 세 곳 잇기','처음에 조사한 순서와 실제 사건의 순서는 다를 수 있다. 백성이 기다리던 때부터 자리를 이어 보자.');
      meter('사건 순서 · '+(sequence.map(i=>campEvidence[i].name).join(' → ')||'첫 자리'));
      g.status('조사한 순서 · '+found.map(i=>campEvidence[i].name).join(' → '));
      const places=[[50,30],[21,65],[78,65]];
      trail(g,places,sequence,[[1,2],[0,2],[0,1]]);
      campEvidence.forEach(({name,ref,text},i)=>{
        const b=pin(name,...places[i],()=>{
          if (i!==sequence.length) {
            tell(ref+' · '+text);
            return;
          }
          sequence.push(i);
          if (sequence.length===3) matched();
          else saveAndShow(g,'시간표에 이은 자리 · '+name+' · '+ref);
        });
        if (sequence.includes(i)) b.classList.add('visited');
      });
      return;
    }
    art(campEvidence[p.recheck ?? goal].art);
    task('조사 메모를 제자리에', g.level === 1 ? '메모를 잡아요. 손에 모은 금고리와 짝을 지어요.' :
      '메모를 읽고 그때의 일을 확인한 자리로 옮기자.');
    g.evidence('메모 '+(paired+1)+' / '+g.level, g.level===3 ? deeper : simple);
    const targets = campEvidence.map(({name},i)=>[name,[17,50,83][i],68]);
    pairOnStage(g,['조사 메모',50,31],targets,i=>{
      if (i!==goal) {
        p.recheck = i;
        saveAndShow(g,campEvidence[i].name+' · '+campEvidence[i].ref+'에서 본 일이다. 아론이 받은 물건을 찾아보자.');
        return;
      }
      matched();
    });
    return;
  }
  art(current ? current.art : 'rings');
  task(
    '세 곳의 증거 모으기',
    '산길, 금고리, 진영을 원하는 순서로 조사하자. 사람들이 했던 말을 찾으면 세 기록을 이을 수 있다.'
  );
  campEvidence.forEach((v, i) => {
    const b = pin(v.name, v.x, v.y, () => {
      p.last = i;
      p.found = [...new Set([...found, i])];
      save();
      render();
    });
    if (found.includes(i)) b.classList.add('visited');
  });
  if (current) g.evidence(current.ref, current.text);
  meter('조사한 곳  ' + found.length + ' / 3');
  if (found.length === 3) {
    g.status('백성이 아론에게 모였을 때 무엇을 부탁했을까?');
    action('앞서 인도할 신을 만들어 달라', finish);
    action(
      '성막 지을 천을 모아 달라',
      () => tell('성막 재료는 뒤의 기록이다. 산길과 금고리의 말을 다시 살펴보자.'),
      true
    );
  }
}
fieldGames.camp = camp;
const mountainStops = [
  {
    name: '산 위',
    art: 'sinai',
    ref: '출 32:7–10',
    text: '하나님은 백성이 명하신 길에서 빨리 떠나 송아지를 만들고 절하며 제사한 일을 말씀하셨다. 그 일로 진노하셨다.',
    target: '하나님이 말씀하신 까닭',
    x: 62,
    y: 37
  },
  {
    name: '산 위의 간구',
    art: 'sinai',
    ref: '출 32:11–14',
    text: '모세는 애굽에서 이끌어 내신 백성과 조상들에게 하신 약속을 들어 간구했다. 하나님은 말씀하신 재앙을 내리지 않으셨다.',
    target: '모세의 첫 간구',
    x: 40,
    y: 54
  },
  {
    // 출 32:15–19. 진영에 가까이 이르기 전에 들은 소리, 그 소리를 두고 두 사람이 한 말, 가까이 가서 본 모습을 나누어 둔다.
    name: '산을 내려오는 길',
    art: 'tablets',
    target: '진영을 내려다보기',
    x: 71,
    y: 49,
    caption: '산 아래 진영 쪽에서 백성이 떠드는 소리가 들린다.',
    said: '여호수아는 백성이 떠드는 소리를 듣고 진영에서 싸우는 소리가 난다고 했다. 모세는 이긴 자의 노래도 진 자의 부르짖음도 아니고, 자기가 듣기에는 노래하는 소리라고 답했다.',
    seen: '모세는 진영에 가까이 이르러 송아지와 춤추는 것을 보았다. 크게 노하여 손에 든 판들을 산 아래로 던져 깨뜨렸다.'
  },
  {
    name: '이튿날',
    art: 'intercede',
    ref: '출 32:30–35',
    text: '다음 날 모세는 백성에게 큰 죄를 지었다고 말하고 다시 하나님께 올라가 용서를 구했다. 뒤이어 본문은 백성이 벌을 받은 일도 기록한다.',
    target: '이튿날의 산길',
    x: 54,
    y: 58
  }
];
// 소리만 듣고 남기는 추측의 보기. 고른 문구를 그대로 저장한다.
const campGuesses = ['싸움 소리 같다', '노랫소리 같다'];
// 소리, 두 사람의 말, 본 모습. 맞힌 순서는 탐험 메모에 쓰고 그림은 사건 순서대로 보인다.
const ridgeMoments = [
  ['떠드는 소리', '먼 진영 · 소리', '백성이 떠드는 소리', '출 32:17'],
  ['여호수아의 말', '여호수아 · 말', '싸우는 소리로 여김', '출 32:17'],
  ['모세의 대답', '모세 · 대답', '노래하는 소리로 여김', '출 32:18'],
  ['직접 본 모습', '진영 가까이', '송아지와 춤을 봄', '출 32:19']
];
const ridgePlaces=['먼 자리','능선'];
function ridgeSignal(near) {
  const bars=document.createElement('span');
  bars.className='ridge-signal';
  bars.setAttribute('aria-hidden','true');
  for(const h of [4,9,14,7,3]) {
    const bar=document.createElement('i');
    bar.style.height=h*(near?2:1)+'px';
    bars.append(bar);
  }
  return bars;
}
function ridgeListen(g) {
  const board=document.createElement('div'), hint=document.createElement('strong');
  board.className='ridge-listen';
  board.setAttribute('role','group');
  board.setAttribute('aria-label','탐험대 소리 표식');
  hint.textContent='다시 찾을 자리 고르기 · 선택';
  board.append(hint);
  const controls=ridgePlaces.map((label,i)=>{
    const b=g.action(label+' 담기',()=>{
      if(g.p.ridgeEar===i) delete g.p.ridgeEar;
      else g.p.ridgeEar=i;
      update();
      g.save();
      g.tone(i?'ridge':'distant');
      g.tell(g.p.ridgeEar===i?'소리 표식 · '+label+'에 남겼어요.':'소리 표식을 뺐어요.');
    },true);
    b.prepend(ridgeSignal(i));
    if(!i) b.parentNode.after(board);
    board.append(b);
    return b;
  });
  function update(){
    controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(g.p.ridgeEar===i)));
  }
  update();
}
function ridgeMark(i) {
  const ink='#124741', cream='#ffedbb';
  const icon = guideDrawing('0 0 64 64',[
    [cream,'M32 2a30 30 0 1 0 .01 0Z'],
    [ink,[
      'M11 28h4v8h-4ZM20 20h4v24h-4ZM30 12h4v40h-4ZM40 23h4v18h-4ZM49 27h4v10h-4Z',
      'M13 29l13-2-3-12 12 9 12-10-4 14 10 5-13 3 4 13-14-8-11 7 4-12Z',
      'M22 22l23-7v22a7 5 0 1 1-4-5V23l-15 5v15a7 5 0 1 1-4-5Z',
      'M9 32Q32 4 55 32Q32 60 9 32Z'
    ][i]]
  ]);
  if(i===3) {
    const eye=guideDrawing('0 0 64 64',[[cream,'M32 24a8 8 0 1 0 .01 0Z'],[ink,'M32 29a3 3 0 1 0 .01 0Z']]);
    icon.append(...eye.children);
  }
  icon.classList.add('ridge-mark');
  return icon;
}
function ridgeStrip(list) {
  const strip=document.createElement('ol');
  strip.className='ridge-strip';
  strip.setAttribute('aria-label','모은 그림을 사건 순서로 보기');
  ridgeMoments.forEach(([name,,,ref],i)=>{
    if(!list.includes(i)) return;
    const tile=document.createElement('li'), caption=document.createElement('span'), chapter=document.createElement('small');
    caption.textContent=name;
    chapter.textContent=ref;
    tile.append(ridgeMark(i),caption,chapter);
    strip.append(tile);
  });
  return strip;
}
function ridgeReview(g, guess) {
  const {p,stage,level,save}=g;
  const link=campGuesses.indexOf(guess)+1;
  const ear=p.ridgeEar, extra=ear===0 || ear===1 ? 1 : 0;
  const frameAt=pos=>Math.max(0,pos-extra);
  // 빈 추측으로 넘어온 경우도 가능하다. 나중에 다른 사람의 말을 아이의 말로 기록하지 않는다.
  const order=level===1 ? [0,3] : level===2 ? [0,link||2,3] : [3,link||1,link===2 ? 1 : 2,0];
  const finds=(p.ridgeFinds ||= []);
  const kit=document.createElement('div'), question=document.createElement('strong'),
    result=document.createElement('span'), notes=document.createElement('div');
  kit.className='ridge-kit';
  result.setAttribute('role','status');
  stage.classList.add('ridge-review');
  const title=stage.querySelector('.place-tag'), caption=stage.querySelector('.meter');
  const slider=document.createElement('input');
  slider.type='range';
  slider.min=0;
  slider.max=3+extra;
  slider.value=Number.isInteger(p.ridgeFocus)?p.ridgeFocus:slider.max;
  slider.setAttribute('aria-label','산길 그림 앞뒤로 움직이기');
  slider.className='ridge-track';
  const marker=document.createElement('div');
  marker.className='ridge-badge';
  const back=g.pin('앞 그림',12,41,()=>turn(-1)), forward=g.pin('뒤 그림',88,41,()=>turn(1));
  stage.append(marker,slider);
  function show(pos) {
    const i=frameAt(pos);
    p.ridgeFocus=pos;
    slider.value=pos;
    stage.dataset.moment=i;
    stage.classList.toggle('camp-close',i===3&&!p.wide);
    g.art(i===3?'tablets':'sinai');
    const [,who,event,ref]=ridgeMoments[i];
    const listen=i===0 && extra;
    const heading=listen?ridgePlaces[pos]+' · 소리':who;
    marker.replaceChildren(listen?ridgeSignal(pos):ridgeMark(i));
    stage.classList.toggle('ridge-second',!!listen && pos===1);
    title.textContent=(pos+1)+' / '+(4+extra)+' · '+heading;
    caption.textContent=event+' · '+ref;
    slider.setAttribute('aria-valuetext',title.textContent+' · '+event+' · '+ref);
    if (pos===0) back.remove();
    else if (!back.isConnected) stage.insertBefore(back,forward.isConnected?forward:marker);
    if (i===3) forward.remove();
    else if (!forward.isConnected) stage.insertBefore(forward,marker);
    slider.style.setProperty('--done',(pos*100/(3+extra))+'%');
    result.textContent='';
  }
  function turn(dir) {
    const i=Number(slider.value)+dir;
    if(i<0 || i>3+extra) return;
    const last=document.activeElement;
    show(i);
    if ((last===back || last===forward) && !last.isConnected) slider.focus({preventScroll:true});
    save();
    result.textContent=slider.getAttribute('aria-valuetext');
  }
  slider.addEventListener('input',()=>show(Number(slider.value)));
  slider.addEventListener('change',save);
  show(Number(slider.value));
  const press=g.action('이 그림 담기',()=>{
    const pos=Number(slider.value), i=frameAt(pos), goal=order[finds.length];
    if(extra && goal===0 && i===0 && pos!==ear){
      result.textContent=ear?'낮은 막대보다 더 큰 소리 표식을 찾아요.':'큰 막대보다 더 작은 소리 표식을 찾아요.';
      return;
    }
    if(i!==goal) {
      const clue=[
        '말을 나누기 전에 소리를 들은 자리로 돌아가 봐요.',
        '여호수아가 먼저 한 말을 찾아요.',
        '여호수아에게 대답한 사람을 찾아요.',
        '말을 나눈 다음에 눈으로 보았어요.'
      ][goal];
      result.textContent=goal===0 && i===3
        ? '직접 본 모습이에요. 앞서 소리를 들은 자리로 돌아가 봐요.'
        : ridgeMoments[i][0]+' · '+clue;
      return;
    }
    finds.push(i);
    save();
    g.tone('photo');
    refresh();
    if(press.hidden) slider.focus({preventScroll:true});
    result.textContent=ridgeMoments[i][0]+' · '+ridgeMoments[i][3]+' 기록';
  });
  function refresh() {
    const count=finds.length, goal=order[count];
    notes.replaceChildren(ridgeStrip(finds));
    if(goal===undefined) {
      question.textContent='산길 그림 완성 · 일어난 차례로 보자';
      press.hidden=true;
      return;
    }
    const need=goal===0 ? (extra?'내 소리 표식을 남긴 자리':'맨 먼저 들린 소리') : goal===3 ? '가까이 가서 본 모습' :
      !link ? (goal===1?'먼저 한 말':'그 말에 대한 대답') :
      goal===link ? '내 추측과 가까운 말' : '내 추측과 다른 말';
    question.textContent=(count+1)+' / '+order.length+' · '+need;
  }
  kit.append(question,press,result,notes);
  if(link && level>1) {
    const memo=document.createElement('span');
    memo.textContent='내 추측 · '+guess;
    kit.prepend(memo);
  }
  const panel=stage.nextElementSibling;
  const jump=g.action('문제로 바로 가기',()=>{
    const line=panel.querySelector('.feedback-row');
    line.tabIndex=-1;
    line.focus({preventScroll:true});
    line.scrollIntoView({block:'start'});
  },true);
  jump.classList.add('ridge-jump');
  const instruction=panel.querySelector('h2 + p');
  instruction.before(jump);
  instruction.after(kit);
  refresh();
}
function mountain(g) {
  const { p, art, task, pin, action, step, finish, meter } = g;
  const n = p.step,
    v = mountainStops[n],
    listening = n === 2 && p.heardCamp && !p.open;
  art(n === 2 && !p.open ? 'sinai' : v.art);
  // 소리를 쓰지 않는 사람도 상황을 읽도록 진행 표시 아래에 자막을 붙인다.
  meter(v.name + '   ' + (n + 1) + ' / 4' + (listening ? '\n자막 · ' + v.caption : ''));
  const next = () => {
    p.open = false;
    if (n === 3) finish();
    else step();
  };
  if (n === 2) {
    ridgeWitness(g, v, next);
    return;
  }
  task('산길의 증언 듣기', '산길의 표식을 눌러 그곳에서 누가 무엇을 말했는지 듣자.');
  if (!p.open) {
    pin(v.target, v.x, v.y, () => {
      p.open = true;
      g.save();
      g.render();
    });
    return;
  }
  g.evidence(v.ref, v.text);
  action(['모세가 한 말 듣기', '산 아래로 내려가기', '', '다시 올라간 이유 기록'][n], next);
}
// 출 32:15–19. 능선을 열기 전에는 들은 소리와 내 추측만 보이고, 연 뒤에 두 사람의 말과 본 모습이 함께 보인다.
function ridgeWitness(g, v, next) {
  const { p, stage, task, pin, action, tell } = g;
  const guess = typeof p.guess === 'string' ? p.guess : '';
  const mine = () => g.evidence('내 추측 · 소리만 듣고', guess || '추측을 남기지 않고 진영을 내려다보았다.');
  if (p.open) {
    const sources = [['떠드는 소리',0],['송아지와 춤',1],['싸움이라는 추측',2]];
    const count = p.sorted || 0;
    if (g.level && count < g.level) {
      const [clue,goal] = sources[count];
      const names = ['귀로 들음','눈으로 봄','추측'];
      task('들린 일과 보인 일', g.level === 1 ? '소리 쪽지와 귀로 들은 칸을 이어요.' :
        '쪽지를 잡고 어떻게 알게 된 일인지 분류해 보자.');
      g.evidence('산길 · 출 32:17–19',goal===2 ? v.said : goal===1 ? v.seen : v.caption);
      const bins = g.level === 3 ? [0,1,2] : [0,1];
      pairOnStage(g,[clue,50,32],bins.map(i=>[names[i],100*(i+.5)/bins.length,68]),i=>{
        if (i!==goal) {
          // 분류를 틀리면 바로 그 그림에서, 그때 알 수 있었던 일로 돌아간다.
          const before=goal!==1;
          g.art(before ? 'sinai' : 'tablets');
          stage.classList.toggle('camp-close',!before);
          stage.querySelector('.place-tag').textContent=['송아지와 춤을 보기 전','진영 가까이','여호수아가 짐작한 말'][goal];
          tell(['송아지와 춤을 보기 전이에요. 떠드는 소리는 어떻게 알았을까요?',
            '진영 가까이에서 송아지가 보였어요. 무엇으로 확인했을까요?',
            '여호수아는 싸우는 모습을 봤을까요? 소리를 듣고 짐작한 말이에요.'][goal]);
          return;
        }
        p.sorted = count+1;
        p.trailNote = '두 자리에서 들은 뒤 나눈 단서 · '+sources.slice(0,p.sorted).map(([,id])=>names[id]).join(' · ');
        saveAndShow(g,clue+' · '+names[goal]);
      });
      return;
    }
    task(
      g.level ? '산길 그림 모으기 · 선택' : '들린 소리와 본 모습 구별하기',
      g.level ? '손잡이를 밀거나 앞뒤 단추를 눌러요.' : '소리만 듣고 남긴 내 추측, 진영에 가까이 이르기 전에 두 사람이 한 말, 가까이 가서 본 모습을 나누어 읽자.'
    );
    if (g.level) ridgeReview(g,guess);
    else stage.classList.toggle('camp-close', !p.wide);
    action(
      p.wide ? '진영 가까이 보기' : '돌판까지 넓게 보기',
      () => {
        if (g.level) delete p.ridgeFocus;
        p.wide = !p.wide;
        g.save();
        g.render();
      },
      true
    );
    mine();
    g.evidence('두 사람이 한 말 · 출 32:17–18', v.said);
    g.evidence('직접 본 모습 · 출 32:19', v.seen);
    g.status('모세가 돌판을 깨뜨리기 직전에 직접 본 것은?');
    action('송아지와 춤추는 사람들', next);
    action(
      '싸우는 군대',
      () =>
        tell('싸운다는 말은 여호수아가 소리를 듣고 한 말이다. 출 32:19에서 모세가 본 모습을 다시 확인하자.'),
      true
    );
    return;
  }
  if (!p.heardCamp) {
    task(
      '들린 소리와 본 모습 구별하기',
      '모세가 두 판을 손에 들고 산에서 내려온다. 여호수아도 함께 있다. 진영에 가까이 이르기 전, 먼저 들려오는 소리에 귀를 기울이자.'
    );
    if (g.level) stage.classList.add('ridge-far');
    g.prop('guide-wave',44,48);
    pin('먼 진영 소리 듣기', 44, 48, () => {
      p.heardCamp = true;
      g.tone('distant');
      g.save();
      g.render('자막 · ' + v.caption);
    });
    return;
  }
  if (g.level && !p.near) {
    task('두 번째 자리에서 듣기','능선 쪽으로 내려가 같은 소리에 다시 귀를 기울이자.');
    stage.classList.add('ridge-near');
    g.prop('guide-wave',69,49);
    pin('능선에서 듣기',69,49,()=>{
      p.near = true;
      g.tone('ridge');
      saveAndShow(g,'자막 · '+v.caption);
    });
    return;
  }
  task(
    '들린 소리와 본 모습 구별하기',
    guess
      ? '소리만 듣고 내 추측을 남겼다. 산길을 손가락으로 밀거나 진영을 눌러 실제 모습을 확인하자.'
      : '진영이 보이기 전에 소리만 듣고 내 추측을 남겨 보자. 산길을 손가락으로 밀거나 진영을 누르면 실제 모습이 보인다.'
  );
  if (guess) mine();
  const reveal = () => {
    p.open = true;
    g.save();
    g.render();
  };
  stage.classList.add('ridge');
  let start = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('button')) start = e.clientX;
  });
  stage.addEventListener('pointerup', (e) => {
    if (start !== null && Math.abs(e.clientX - start) > 48) reveal();
    start = null;
  });
  stage.addEventListener('pointercancel', () => {
    start = null;
  });
  pin(v.target, v.x, v.y, reveal);
  // 보기는 누른 자리에서 펼친다. 고르기 전에는 저장하지 않는다.
  const chooser = action(
    guess ? '추측 다시 고르기' : '내 추측 남기기',
    () => {
      g.status('진영이 보이기 전, 이 소리는 어떻게 들리는가?');
      const choices = campGuesses.map((label) =>
        action(label, () => {
          p.guess = label;
          g.save();
          g.render('내 추측을 남겼다 · ' + label);
        })
      );
      chooser.replaceWith(...choices);
      choices[0].focus({ preventScroll: true });
    },
    !!guess
  );
  action(
    '소리 다시 듣기',
    () => {
      g.tone(g.level && p.ridgeEar!==0 ? 'ridge' : 'distant');
      tell('자막 · ' + v.caption);
    },
    true
  );
  if(g.level>1) ridgeListen(g);
}
fieldGames.mountain = mountain;
function cloud(g) {
  const { p, stage, task, prop, meter, action, step, finish, tell } = g;
  // 구간 수와 관측 간격은 탐험대 놀이를 위한 압축이다. 같은 자리에 구름이 머물기도 한다.
  const pattern = [[0,1,2,1],[0,2,1,0,1],[0,1,0,2,1],[0,2,0,1,0,2,1]][g.level];
  const n = p.step, lifted = pattern[n] === 1, night = pattern[n] === 2;
  stage.classList.toggle('night', night);
  const shape = prop('cloud-shape');
  shape.style.top = lifted ? '24%' : '52%';
  if (night) {
    shape.style.background = '#ffc577';
    shape.style.boxShadow = '0 0 32px #ffb85e';
  }
  const sight = night ? '밤 · 성막 위에 보이는 불' : lifted ? '낮 · 구름이 위로 떠오른다' : '낮 · 구름이 장막을 덮는다';
  // 표식과 짐은 탐험대의 야영 기록이다. 성막의 움직임과 구름의 순서는 바꾸지 않는다.
  const flags = ['해', '달', '별'].slice(0, g.level === 1 ? 2 : 3);
  const tent = flags.indexOf(p.storage);
  const campCount = (p.camps || []).length;
  const current = () => p.storage + ' 장막';
  function tentPin(i,x,y,fn) {
    const b = g.pin(flags[i]+' 장막', x, y, fn);
    b.setAttribute('aria-label', flags[i]+' 장막');
    b.classList.add('guide-tent');
    b.dataset.flag = ['☀','☾','★'][i];
    return b;
  }
  meter((g.level ? (n+1)+'/'+pattern.length+' · ' : '')+sight);
  task('성막 위를 살피기', '일행이 짐을 챙길 때인지 진을 칠 때인지, 구름의 높이를 보고 결정하자.');
  function decide(leave) {
    if (leave !== lifted) {
      tell(
        lifted
          ? '구름이 떠올랐다. 진을 걷고 길을 떠날 때다.'
          : '아직 구름이 성막 위에 있다. 일행과 이곳에 머물자.'
      );
      return;
    }
    p.marked = false;
    (p.skies ||= []).push(leave ? '출발' : '머묾');
    if (leave) {
      delete p.storage;
      p.recovered = false;
    }
    p.trailNote = '내 관찰표 · '+p.skies.join(' → ') +
      (p.camps ? ' / 짐을 둔 장막 · '+p.camps.join(' → ') : '');
    if (p.camps && hasKnot(p.knot)) p.trailNote+=' / 마지막 짐 끈 · '+knotName(g.level,p.knot);
    if (n===pattern.length-1) return finish();
    step(leave ? '일행이 길을 나섰다. 새 야영지에 닿았다.' :
      g.level>1 && hasKnot(p.knot) ? '짐 끈 무늬를 표에 남겼다. 등불로 장막을 비춰 보자.' :
      p.storage ? current()+'에 짐을 두었다. 그 자리에서 하늘을 다시 살폈다.' : '함께 진을 치고 다음 하늘을 기다렸다.');
  }
  if (g.level && tent>=0 && !p.recovered) {
    task(lifted ? '떠나기 전에 짐 찾기' : night ? '불빛 아래 내 짐 살피기' : '같은 자리에서 아침 맞기',
      lifted ? '구름이 떠올랐다. 지난번에 짐을 둔 장막을 짚자.' :
      '짐을 다시 옮길 필요가 없다. 우리 짐을 둔 장막을 찾아 '+(night?'등을 켜자.':'표식을 확인하자.'));
    const clue = '야영 '+campCount+' · '+current()+'에 둠';
    if (g.level===1) g.status(clue);
    else action('지난 야영 수첩 보기',()=>tell(clue),true);
    const tents=flags.map((flag,i)=>{
      // 같은 자리의 밤과 아침에도 표식 모양은 변하지 않는다.
      const slot = (i + campCount - 1) % flags.length;
      const b = tentPin(i,100*(slot+.5)/flags.length,68,()=>{
        if (i!==tent) {
          b.classList.add('turned');
          tell(flag+' 장막에는 우리 짐이 없다. '+(inspect?inspect(b):clue));
          return;
        }
        if (!lifted) { p.lantern=night; decide(false); return; }
        p.recovered=true;
        p.marked=true;
        saveAndShow(g, current()+'에서 짐을 찾았다. 길을 떠날 때다.');
      });
      if (p.lantern && i===tent && g.level===1) b.classList.add('lit');
      return b;
    });
    const inspect=g.level>1 && knotLamp(g,tents,tent,hasKnot(p.knot)?p.knot:tent,!hasKnot(p.knot));
    if (inspect) g.status('등불을 누르거나 끌어 내 표와 같은 무늬를 찾아요.');
    return;
  }
  if (g.level && !p.marked) {
    task('지금 어느 높이에 있을까?',night?'밤에 보이는 불의 높이를 짚어 보자.' : '구름이 있는 높이를 짚어 보자.');
    ['하늘 높이','장막 위'].forEach((name,i) => {
      g.pin(name,77,i ? 52 : 23,()=>{
        if (!!i===lifted) { tell('높이가 다르다. '+sight); return; }
        p.marked = true;
        saveAndShow(g,'높이를 기록했다. 이제 짐을 옮기자.');
      });
    });
    return;
  }
  if (g.level) {
    task('짐을 어디에 둘까?',g.level===1 ? (lifted ? '짐을 집어 길로 옮겨요.' : '짐을 집어 장막에 놓아요.') :
      '구름의 위치에 맞춰 짐을 내려놓거나 길로 가져가자.');
    if (!lifted) {
      task('어느 장막에 둘까?', '탐험대 장막 가운데 우리 짐을 둘 곳을 고르고 표식을 기억하자. 다음 관찰에도 같은 자리에서 찾아야 한다.');
      const place = g.pin('짐',50,34,()=>{});
      const bag = document.createElement('img');
      bag.src = assets.basket;
      bag.alt = '';
      place.prepend(bag);
      if(g.level>1) {
        if(!hasKnot(p.nextKnot)) p.nextKnot=(campCount+g.level-2)%3;
        const seal=tagBag(place,g.level,p.nextKnot);
        const name=()=>knotName(g.level,p.nextKnot);
        g.status('짐 끈 · '+name()+' 무늬');
        action('끈 무늬 바꾸기',()=>{
          p.nextKnot=(p.nextKnot+1)%3;
          seal.textContent=knotMark(g.level,p.nextKnot);
          g.status('짐 끈 · '+name()+' 무늬');
          tell('짐에 새 끈을 묶었다. 내 표에도 같은 무늬를 그려 두자.');
          g.save();
        },true);
      }
      const all=flags.length+1;
      const targets=flags.map((_,i)=>tentPin(i,100*((i+campCount)%flags.length+.5)/all,68,()=>{}));
      targets.push(g.pin('길',100*(all-.5)/all,68,()=>{}));
      carryAcross(g,place,targets,i=>{
        if (i===flags.length) { decide(true); return; }
        p.storage=flags[i];
        if(g.level>1) {p.knot=p.nextKnot;delete p.nextKnot;}
        p.lantern=night;
        (p.camps ||= []).push(p.storage);
        decide(false);
      });
      return;
    }
    pairOnStage(g,['짐',50,64],[['장막',16,59],['길',84,59]],i=>decide(i===1));
    return;
  }
  action('진을 치고 머물기', () => decide(false), true);
  action('짐을 꾸려 떠나기', () => decide(true));
}
fieldGames.cloud = cloud;
