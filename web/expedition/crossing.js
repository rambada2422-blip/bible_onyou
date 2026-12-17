// A continuous first-person crossing. Only the travellers' choices are fictional.
(() => {
  'use strict';
  if (['#road', '#road-arrival', '#road-goshen', '#guided', '#desert-campaign'].includes(location.hash)) return;
  const fromJourney = location.hash === '#crossing-journey';
  // 후반 원정에서 들어온 길. 건너편에 닿으면 본편의 건너편 물가로 돌아가 소고를 만난다.
  // 길 고르기와 되짚는 걸음은 세 친구의 일이다. 바다가 갈라지고 닫히는 일은 본문대로다.
  const settings = window.OnyouCampaign;
  const tour = location.hash === '#crossing-campaign' ? settings : null;
  const tourTier = tour ? tour.tier() : null;
  const by = (id) => document.getElementById('cx-' + id);
  const root = document.getElementById('crossing');
  root.hidden = false;
  document.body.classList.add('on-crossing');
  const stage = by('view'),
    art = createCrossingArt(stage),
    key = tour ? tour.crossingKey(tourTier === null ? 'x' : tourTier) : 'onyou.crossing.v1';
  const limit = 128,
    clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const fresh = () => ({
    v: 1,
    z: 0,
    x: 0,
    light: false,
    traveler: false,
    route: '',
    gusts: 0,
    ended: false,
    started: false,
    sound: settings.sound(),
    sharedSound: true,
    friend: settings.tier() ?? 1,
    track: [],
    trails: {},
    sync: 0,
    signals: []
  });
  // 예전 지도는 합계만 있다. 그 합계로 지나간 자리나 반응을 추측하지 않는다.
  const windActions=['low','rock','pass','back'];
  function checkedSignals(list) {
    if (!Array.isArray(list)) return [];
    const coord=x=>Number.isInteger(x)&&x>=0&&x<=limit;
    return list.slice(-24).filter(e=>e && coord(e.z) && Number.isInteger(e.x) && Math.abs(e.x)<=100 &&
      (e.bag===true
        ? Number.isSafeInteger(e.tries)&&e.tries>=0&&(e.lift==null||coord(e.lift))
        : !e.bag&&windActions.includes(e.action)&&Number.isSafeInteger(e.n)&&e.n>0));
  }
  // 이어 걸을 수 있는 기록의 모양. 쓰기 앞에서도 같은 기준으로 예전 기록을 따로 남길지 정한다 (12-16 저장 점검 H6).
  const readable = r => r?.v === 1 && Number.isFinite(r.x) && Number.isFinite(r.z) && r.z >= 0 && r.z <= limit;
  function load() {
    const first = fresh();
    try {
      const r = JSON.parse(localStorage.getItem(key));
      if (readable(r)) {
        const restored = { ...first, ...r, x: clamp(r.x, -1, 1) };
        if (!Array.isArray(restored.track)) restored.track = [];
        if (!restored.trails || typeof restored.trails !== 'object' || Array.isArray(restored.trails)) restored.trails = {};
        restored.signals=checkedSignals(restored.signals);
        for(const id of ['open','shelf']){
          const trip=restored.trails[id];
          if(!trip||!Array.isArray(trip.track)){delete restored.trails[id];continue;}
          trip.signals=checkedSignals(trip.signals);
        }
        // 소리만 고르고 출발하지 않은 표지는 현재 나이를 따른다. 걷던 동료는 그대로 둔다.
        if (!restored.started || ![0,1,2].includes(restored.friend)) restored.friend = first.friend;
        // 이전 판에서 현장음만 끈 기록은 보존한다. 그 뒤의 소리는 지도에서 켜고 끈다.
        restored.sharedSound = !!tour || r.sharedSound === true || r.sound !== false;
        restored.sound = first.sound && restored.sharedSound;
        return restored;
      }
    } catch {}
    return first;
  }
  let s = load(),
    mode = 'title',
    timeline = 0,
    time = 0,
    prev = null,
    lastSave = -1,
    lastPlace = '',
    caption = '',
    captionUntil = 0;
  let looking = false,
    tilt = 0,
    lookSeconds = 0;
  let speed = 0,
    brace = 0,
    grip = 0,
    heldAction = false,
    left = false,
    right = false,
    dash = false,
    autoDash = false;
  let aim = null,
    drag = null,
    steering = 0,
    beat = 0,
    lastFoot = -1,
    hitRock = null,
    activeGust = -1,
    wind = 0,
    oldWind = 0,
    retreat = 0;
  let loadedArt = false,
    lastWait = -10,
    controlLabel = '';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let rhythm = [],
    echoTimers = [];
  const music = new Audio();
  music.preload = 'none';
  music.loop = true;
  music.volume = 0.32;
  let audio = null,
    windNode = null,
    windVolume = null;
  const duties = [
    ['최온 · 8~10세','왼쪽 등불에 답하기','돌아본 불빛'],
    ['휴 · 11~13세','옆바람에 함께 몸 낮추기','맞춘 발걸음'],
    ['온우 · 14~19세','물고기 떼를 찾고 동료와 바람 피하기','물벽 관찰과 동행']
  ];
  let nextFriend = s.friend;
  const duty = () => tourTier ?? s.friend;
  const earned = () => [s.light, s.sync > 0, s.school && s.light && s.gusts>0][duty()];
  const routes = {shelf:'바위 그늘길',open:'트인 모랫길'};
  let chosen = '', warning = false, inLee = false, togetherUntil = 0, warnedAt = -1;
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  // 독립 바닷길과 일곱 현장의 지도는 본편과 별도로 저장된다.
  // 후반 원정은 기존 원정 복귀와 건너편 물가로 이어지는 길을 유지한다.
  if (!tour) {
    const home = node('a', 'cx-home', '탐험 입구');
    home.href = settings.home('home');
    root.querySelector('.cx-bar').prepend(home);
  }
  const mission = node('div','cx-mission'), promise = node('span','cx-task');
  if (tour || s.started && !s.ended) mission.append(node('b','',duties[duty()][0]));
  else {
    const person = node('select','cx-person');
    person.setAttribute('aria-label','탐험대 이야기 · 동료별 도전');
    duties.forEach(([name],i) => person.append(new Option(name,i)));
    person.value = s.friend;
    person.onchange = () => {
      nextFriend = Number(person.value);
      promise.textContent = duties[nextFriend][1];
    };
    mission.append(person);
  }
  promise.textContent = duties[duty()][1];
  mission.append(promise);
  by('cover').append(mission);
  const sign = node('div','cx-signal');
  const fork = node('div','cx-fork');
  fork.setAttribute('role','group');
  fork.setAttribute('aria-label','어느 길로 갈까?');
  for (const [id,label] of Object.entries(routes)) {
    const b = node('button','cx-branch '+id);
    b.append(node('b','',label),node('span','',id==='shelf'?'왼편 바위가 바람막이':'오른편은 빠른 지름길'));
    b.dataset.path = id;
    b.onclick = () => {
      if (mode !== 'walk' || looking || s.route) return;
      chosen = id;
      say(label+' 쪽으로 간다. 방향 단추로 바꿔도 돼.',2.7);
    };
    fork.append(b);
  }
  by('play').append(sign,fork);
  sign.hidden = fork.hidden = true;
  const saveAlert = node('span','cx-unsaved','이 창에서만 이어갈 수 있어요.');
  saveAlert.setAttribute('role','status');
  saveAlert.hidden = true;
  root.append(saveAlert);
  function wakeSound() {
    if (!s.sound) return;
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate),
          a = buffer.getChannelData(0);
        let smooth = 0;
        for (let i = 0; i < a.length; i++) {
          smooth = 0.94 * smooth + 0.06 * (Math.random() * 2 - 1);
          a[i] = smooth * 2.1;
        }
        windNode = audio.createBufferSource();
        windNode.buffer = buffer;
        windNode.loop = true;
        windVolume = audio.createGain();
        windVolume.gain.value = mode === 'walk' ? 0.07 : 0;
        windNode.connect(windVolume).connect(audio.destination);
        windNode.start();
      }
      audio.resume().catch(() => {});
    } catch {}
    if (mode === 'walk' && !document.hidden) {
      if (!music.getAttribute('src')) music.src = assets.seaSound;
      music.play().catch(() => {});
    }
  }
  function quiet() {
    music.pause();
    if (windVolume && audio) windVolume.gain.setTargetAtTime(0, audio.currentTime, 0.12);
  }
  function note(freq, length, gain = 0.12, pan = 0, type = 'sine', drop = 0.55) {
    if (!audio || audio.state !== 'running' || !s.sound || document.hidden) return;
    const osc = audio.createOscillator(),
      env = audio.createGain(),
      at = audio.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * drop, at + length);
    env.gain.setValueAtTime(0.001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(env);
    if (audio.createStereoPanner) {
      const p = audio.createStereoPanner();
      p.pan.value = pan;
      env.connect(p).connect(audio.destination);
    } else env.connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
  function soundButton() {
    by('sound').textContent = s.sound ? '소리 켬' : '소리 끔';
    by('sound').setAttribute('aria-pressed', String(s.sound));
  }
  function setSound(enabled) {
    s.sharedSound = true;
    if (s.sound === enabled) return;
    s.sound = enabled;
    soundButton();
    if (!enabled) {
      music.pause();
      // 방금 울린 발걸음과 바람까지 끈다. 다시 켤 때 지난 소리가 이어지지 않는다.
      if (audio) audio.close().catch(() => {});
      audio = windNode = windVolume = null;
    } else if (mode === 'walk' && !document.hidden) wakeSound();
  }
  function save() {
    try {
      if (window.OnyouCampaign && !window.OnyouCampaign.keepBrokenBeforeWrite(key, readable)) { saveAlert.hidden = false; return; }
      localStorage.setItem(key, JSON.stringify(s));
      saveAlert.hidden = true;
    } catch { saveAlert.hidden = false; }
  }
  function resetInput() {
    left = right = dash = heldAction = false;
    drag = null;
    aim = null;
    steering = 0;
    grip = 0;
    autoDash = false;
  }
  function showMode(m) {
    mode = m;
    root.dataset.mode = m;
    by('cover').hidden = m !== 'title';
    by('play').hidden = m !== 'walk';
    by('pause').hidden = m !== 'walk';
    by('panel').hidden = !['pause', 'end'].includes(m);
    by('look').hidden = m !== 'walk';
    by('play').querySelector('.cx-controls').hidden = false;
    music.volume = 0.32;
    if (m !== 'walk') {
      speed = 0;
      looking = false;
      tilt = 0;
      resetInput();
      quiet();
    }
    by('look').setAttribute('aria-pressed', String(looking));
    by('look').textContent = '물벽 올려보기';
  }
  let shownMessage='', chariotUntil=0;
  function paintMessage() {
    // 본문 기록을 조작 예고와 분리해 바위와 돌풍을 만나도 끝까지 읽을 수 있게 한다.
    const verse = tour && s.chariots && !looking && (s.z<111 || time<chariotUntil)
      ? '애굽의 말과 병거와 마병이 뒤따라 바다 가운데로 들어왔다. (출 14:23)' : '';
    if (shownMessage===verse+'\n'+caption) return;
    shownMessage=verse+'\n'+caption;
    const message=by('message');
    message.replaceChildren();
    if (verse) message.append(node('span','cx-verse',verse));
    if (caption) message.append(document.createTextNode(caption));
  }
  function say(text, seconds = 3.6) {
    caption = text;
    captionUntil = time + seconds;
    paintMessage();
  }
  function place() {
    if (s.z < 32) return '바닷길 어귀';
    if (s.z < 66)
      return s.route === 'shelf' ? '바위 그늘길' : s.route === 'open' ? '트인 모랫길' : '갈라지는 길';
    if (s.z < 95) return '가장 좁은 물목';
    return '새벽의 건너편';
  }
  function context() {
    if (!s.light && Math.abs(21 - s.z) < 8 && Math.abs(s.x + 0.75) < 0.47) return '등불에 답하기';
    if (!s.traveler && Math.abs(82 - s.z) < 8 && Math.abs(s.x - 0.77) < 0.44) return '짐 함께 들기';
    return '몸 낮추기';
  }
  function refresh() {
    const where = place();
    if (where !== lastPlace) {
      by('place').textContent = where;
      lastPlace = where;
      tourNote();
    }
    const z = Math.floor(s.z);
    const remaining = limit - z + ' m';
    if (by('metres').textContent !== remaining) by('metres').textContent = remaining;
    by('progress').style.width = (s.z / limit) * 100 + '%';
    const action = context(),
      label = grip > 0 ? '들어 올리기 ' + Math.round(grip * 100) + '%' : action;
    if (label !== controlLabel) {
      by('use').textContent = label;
      controlLabel = label;
    }
    by('use').classList.toggle('near', action !== '몸 낮추기');
    const pace = autoDash || dash ? '걷기' : '달리기';
    if (by('pace').textContent !== pace) by('pace').textContent = pace;
    if (caption && time > captionUntil) say('', 0);
    paintMessage();
    const atFork = !looking && !s.route && s.z>=19 && s.z<36;
    fork.hidden = !atFork;
    if (atFork) {
      for (const b of fork.children) {
        const pressed = String(chosen === b.dataset.path);
        if (b.getAttribute('aria-pressed')!==pressed) b.setAttribute('aria-pressed',pressed);
      }
    }
    const tip = retreat>0 ? '친구들과 다시 모여요' :
      time<togetherUntil ? '셋이 보폭을 맞췄어요' :
      warning || wind>0.3 ? inLee ? '바위 그늘 · 잔잔해요' :
        brace>.4 ? '함께 낮췄어요' : duty()===0 ? '옆바람 · 길게 꾹!' : '휴와 함께 꾹!' :
      s.z<14 && !s.light ? '왼쪽 등불 ↙' : s.z>=70 && !s.traveler ? '나그네 곁으로 ↘' :
      s.z>85 && earned() ? '✓ '+duties[duty()][2] : '';
    sign.hidden = looking || !tip;
    if (sign.textContent!==tip) sign.textContent = tip;
    sign.classList.toggle('warn',warning && !inLee && brace<.4);
  }
  function tourNote() {
    if (tour && s.started && !s.ended)
      tour.roadNote('sea', '물벽 사이 ' + place() + ' · 건너편까지 ' + Math.ceil(limit - s.z) + ' m');
  }
  function leaveTour(hash) {
    save();
    tourNote();
    location.assign(tour.home(hash));
  }
  function panel(title, body, kicker, buttons) {
    by('panel').querySelector('.cx-map')?.remove();
    by('panel').firstElementChild.scrollTop = 0;
    by('eyebrow').textContent = kicker;
    by('heading').textContent = title;
    by('detail').textContent = body;
    const list = by('choices');
    list.replaceChildren();
    buttons.forEach(([text, action], i) => {
      const b = document.createElement('button');
      b.textContent = text;
      if (!i) b.className = 'cx-primary';
      b.onclick = action;
      list.append(b);
    });
    list.firstChild?.focus({ preventScroll: true });
  }
  function road(arrival = false) {
    location.hash = arrival ? 'road-arrival' : 'road';
  }
  function begin() {
    const resume = s.started && !s.ended;
    if (s.ended) {
      keepTrail();
      const {sound,friend,trails,route} = s;
      s = fresh();
      Object.assign(s,{sound,friend,trails,lastRoute:route});
      timeline = 0;
      lastFoot = -1;
      lastSave = -1;
      activeGust = -1;
      hitRock = null;
      wind = oldWind = brace = retreat = 0;
      lastWait = -10;
    }
    if (!resume && !tour) s.friend = nextFriend;
    chosen = '';
    warning = inLee = false;
    warnedAt = -1;
    togetherUntil = 0;
    clearEcho();
    s.started = true;
    showMode('walk');
    wakeSound();
    save();
    by('start').blur();
    refresh();
    say(
      resume ? '걸음을 멈췄던 자리에서 이어 간다.' : '저 왼쪽, 누군가 등불을 들었다. 좌우로 길을 골라 보자.',
      5
    );
  }
  function pause() {
    if (mode !== 'walk') return;
    save();
    showMode('pause');
    panel('잠시 멈춘 길', place() + ' · 건너편까지 ' + Math.ceil(limit - s.z) + ' m', '홍해', [
      [
        '계속 걷기',
        () => {
          showMode('walk');
          wakeSound();
          say('');
        }
      ],
      ['조작 보기', instructions],
      ['걸어온 길 보기', showTrail],
      tour ? ['원정 화면으로', () => leaveTour('campaign')] : ['일곱 현장 원정', () => road()]
    ]);
    tourNote();
  }
  function instructions() {
    panel(
      '바닷길에서',
      '앞으로는 저절로 걷는다. 좌우 단추나 A·D로 방향을 바꾸고, W를 누르거나 달리기를 켜면 속도가 붙는다.\n돌풍에는 바위 뒤를 지나거나 행동 단추를 길게 눌러 몸을 낮춘다. 등불이나 동료 옆에서는 같은 단추로 돕는다.',
      '조작',
      [
        [
          '계속 걷기',
          () => {
            showMode('walk');
            wakeSound();
          }
        ],
        tour ? ['원정 화면으로', () => leaveTour('campaign')] : ['일곱 현장 원정', () => road()]
      ]
    );
  }
  function clearEcho() {
    echoTimers.forEach(clearTimeout);
    echoTimers = [];
  }
  // 4 m마다 가로 위치 하나를 보관한다. 두 길 모두 가장 최근 기록만 남긴다.
  function keepTrail() {
    if (!s.ended || !Object.hasOwn(routes,s.route)) return;
    s.trails[s.route] = {
      track:s.track.slice(0,33), light:s.light, school:!!s.school, traveler:s.traveler,
      sync:s.sync, gusts:s.gusts, back:s.back||0, stamp:earned()?duties[duty()][2]:'',
      song:s.song, signals:s.signals.map(e=>({...e}))
    };
  }
  function showTrail(event) {
    clearEcho();
    const end = mode==='end';
    const controls = [end ? ['건너편으로 돌아가기',ending] : ['멈춘 길로 돌아가기',()=>{
      showMode('walk');
      pause();
    }]];
    if (end) controls.push(['다른 길로 다시 걷기',begin]);
    const previousSong = s.song || s.trails[s.lastRoute]?.song;
    if (end && !tour && previousSong?.length===3) controls.push(['지난 소고 듣기',()=>{
      wakeSound();
      echo(previousSong);
    }]);
    panel('두 갈래 발자국',end?'다시 걸으면 지난 발자국이 모래에 비친다.' :
      s.route?'잠시 멈춘 자리까지 표시했어요.':'아직 두 길이 갈라지기 전이에요.',
      '탐험대 이야기 · 128 m',controls);
    const map=node('div','cx-map');
    const canvas=node('canvas','cx-tracks');
    canvas.width=660;
    canvas.height=162;
    canvas.setAttribute('aria-hidden','true');
    const c=canvas.getContext('2d');
    map.append(canvas);
    for (const [id,label] of Object.entries(routes)) {
      const record=s.trails[id];
      const current=s.route===id;
      const trip=current?s:record;
      const track=current?s.track:record?.track;
      const item=node('section','cx-trip '+id+(record?' done':'')+(current?' current':''));
      item.append(node('h3','',label),node('small','',id==='shelf'?'왼쪽 바위가 바람을 막아 줘요.':'바람이 쉴 때 더 빨리 달려요.'));
      if (trip) {
        const marks=[trip.light&&'등불',trip.school&&'물고기',trip.traveler&&'짐 나눔'].filter(Boolean);
        item.append(node('span','',marks.join(' · ')||'걸음 기록 중'),
          node('span','','바람 피하기 '+trip.gusts+'회'),
          node('span','','함께 낮추기 '+(trip.sync||0)+'회'));
        if (tour) item.append(node('span','','되돌아간 길 '+(trip.back||0)+' m'));
        const badge=current ? earned() && duties[duty()][2] : trip.stamp;
        if (badge) item.append(node('strong','','✓ '+badge));
        const events=trip.signals;
        if(events?.length){
          const low=events.filter(e=>e.action==='low').map(e=>e.n);
          const bag=events.find(e=>e.bag);
          if(low.length)item.append(node('span','cx-stamp',low.join('·')+'번째에 몸 낮춤'));
          if(bag?.tries)item.append(node('span','cx-stamp',bag.lift==null?'짐을 내려놓음':'짐을 다시 들어 줌'));
          const open=node('button','cx-study','신호 짚기 · '+events.filter(e=>e.seen).length+'/'+events.length);
          open.setAttribute('aria-label',label+' 신호 짚기');
          open.setAttribute('aria-description',open.textContent);
          open.onclick=()=>showSignals(id,trip);
          item.append(open);
        }
      } else item.append(node('span','','다음에 걸어 볼 길'));
      map.append(item);
      c.strokeStyle=current?'#ffd482':record?'#85e8dc':'#d3dee795';
      c.lineWidth=current?6:4;
      c.setLineDash(record||current?[]:[8,9]);
      c.beginPath();
      for(let i=0;i<=32;i++) {
        const x=24+i*19;
        const y=81+(Number.isFinite(track?.[i])?track[i]*.52:
          (id==='shelf'?-48:48)*Math.max(0,Math.min(1,(i-4)/5,(23-i)/5)));
        if(i===0) c.moveTo(x,y);
        else c.lineTo(x,y);
        if(current&&!end&&i===Math.floor(s.z/4)) break;
      }
      c.stroke();
      for (const e of trip?.signals||[]) {
        c.fillStyle=e.seen?'#9af8c4':e.bag?'#ffcd79':'#fff8e9';
        const x=24+e.z*19/4,y=81+e.x*.52;
        c.beginPath();
        if(e.bag)c.rect(x-8,y-8,16,16);
        else c.arc(x,y,8,0,Math.PI*2);
        c.fill();c.strokeStyle='#0c242a';c.lineWidth=3;c.stroke();
      }
    }
    by('choices').before(map);
    if(event?.detail===0)map.querySelector('.cx-study')?.focus();
    if (end&&map.querySelector('.cx-study')) by('detail').textContent='다시 걸을 때 연습한 자리가 보여요.';
  }
  function signal(record) {
    // 길을 오래 멈춰도 처음과 마지막 바람, 짐을 들었던 곳은 남긴다.
    if(s.signals.length>=24)s.signals.splice(s.signals[10].bag?11:10,1);
    const e={z:Math.floor(s.z),x:Math.round(s.x*100),...record};
    s.signals.push(e);
    return e;
  }
  function baggage(raised) {
    const e=s.signals.find(p=>p.bag)||signal({bag:true,tries:0});
    if(raised)e.lift=Math.floor(s.z);
    else e.tries++;
  }
  function recall(e) {
    if(e.bag){
      if(e.lift==null)return '짐을 들다가 잠깐 놓았어요.';
      return e.tries ? '짐을 '+e.tries+'번 놓았다가 다시 들었어요.' : '한 번에 나그네와 짐을 들었어요.';
    }
    return {
      low:'세 친구가 함께 몸을 낮췄어요.',rock:'바위 뒤에서 바람을 피했어요.',
      back:'보따리를 주우러 되돌아갔어요.',pass:'바람을 그대로 맞았어요.'
    }[e.action];
  }
  // 되짚기는 별도 연습이다. 당시의 동행, 걸음과 통과 조건은 손대지 않는다.
  function showSignals(id,trip) {
    const events=trip.signals;
    let index=Math.max(0,events.findIndex(e=>!e.seen)),drag=null;
    panel(routes[id],'걸어온 자리를 좌우로 짚고 그림을 위아래로 움직여요.',
      '탐험대 이야기 · 발자국 연습',[['두 길 지도로',()=>{
        showTrail();
        by('panel').querySelector('.cx-trip.'+id+' .cx-study')?.focus();
      }]]);
    // 고를 자리가 있을 때만 이 길에서 실제로 겪은 한 순간을 찾는다.
    const challenges=[];
    const bag=events.find(e=>e.bag&&e.lift!=null),low=events.find(e=>e.action==='low');
    if(bag)challenges.push({target:bag,clue:bag.tries?'놓았다가 다시 든 짐을 찾아요.':'나그네와 한 번에 든 짐을 찾아요.'});
    if(low)challenges.push({target:low,clue:'처음 함께 몸을 낮춘 바람을 찾아요.'});
    if(duty()>0)challenges.reverse();
    let challenge=null;
    const page=node('section','cx-map cx-memory');
    const shot=node('canvas','cx-shot'),path=node('canvas','cx-scrub');
    shot.width=800;shot.height=412;shot.setAttribute('role','img');
    path.width=800;path.height=140;path.tabIndex=0;
    path.setAttribute('role','slider');
    path.setAttribute('aria-label','발자국의 신호');
    path.setAttribute('aria-valuemin','1');path.setAttribute('aria-valuemax',events.length);
    const ribbon=node('div','cx-ribbon'),status=node('div','cx-log');
    const legend=node('strong','cx-position'),actual=node('p','cx-then'),now=node('p','cx-now');
    status.setAttribute('role','status');
    function key(text,run,label) {
      const b=node('button','',text);
      if(label)b.setAttribute('aria-label',label);
      b.onclick=run;
      return b;
    }
    let nextQuestion=0;
    const quest=key('기억으로 찾기',()=>{
      if(challenge) {
        challenge=null;quest.textContent='기억으로 찾기';switchTo(index);
      }else{
        challenge=challenges.find(q=>!q.target.found)||challenges[nextQuestion++%challenges.length];
        quest.textContent='기록 펼치기';
        switchTo(0);
      }
      path.focus();
    });
    if(events.length>1&&challenges.length)by('choices').append(quest);
    function switchTo(i) {
      const e=events[index=(i+events.length)%events.length];
      drag=null;
      const title=(limit-e.z)+' m 남음 · '+(e.bag?'나그네의 짐':e.n+'번째 바람');
      legend.textContent=title;
      path.setAttribute('aria-valuenow',index+1);
      path.setAttribute('aria-valuetext',title+' · '+(index+1)+'/'+events.length);
      actual.textContent=challenge?challenge.clue:'그때 · '+recall(e);
      shot.setAttribute('aria-label',e.bag?'나그네의 짐이 모래에 있어요.':'붉은 천이 팽팽해져요.');
      now.textContent=challenge?(duty()===0?'옆 화살표로 자리를 골라요.':'발자국을 짚고 그때처럼 움직여요.'):e.seen?'✓ 다시 짚은 자리예요. 한 번 더 해 볼까요?':
        duty()===0?(e.bag?'짐을 위로 들어 봐요.':'아래로 내려 몸을 낮춰요.'):
        '연습 · 친구들과 어떻게 움직일까요?';
      draw(0);
    }
    function draw(amount){
      art.signalScene(shot,events[index],id,amount,!challenge||duty()===0);
      art.signalTrail(path,events,index,trip.track);
    }
    function tryMove(up){
      const e=events[index];
      if(challenge&&challenge.target!==e){
        const direction=events.indexOf(challenge.target)<index?'앞':'뒤';
        now.textContent=duty()===0?'다른 자리예요. '+direction+'의 신호를 찾아요.':'그때 · '+recall(e)+' 다른 자리예요.';
        draw(0);note(137,.12,.08);return;
      }
      if(up!==!!e.bag){
        now.textContent=e.bag?'바닥에 놓인 짐을 위로 들어요.':'바람이 불어요. 아래로 몸을 낮춰요.';
        draw(0);note(167,.12,.08);
        return;
      }
      const found=!!challenge;
      if(found){
        e.found=true;challenge=null;quest.textContent='기억으로 찾기';
        actual.textContent='그때 · '+recall(e);
      }
      e.seen=true;
      if(trip===s&&s.ended)keepTrail();
      save();draw(1);
      now.textContent=found?'✓ 그 자리예요! 다음 걸음에 표시해 둘게요.':
        up?'✓ 함께 들었어요. 길에서는 단추를 길게 눌러요.':'✓ 몸을 낮췄어요. 길에서는 붉은 천을 봐요.';
      shot.setAttribute('aria-label',up?'나그네와 짐을 들었어요.':'바람이 머리 위를 지나가요.');
      note(up?421:304,.17,.12);
    }
    ribbon.append(key('‹',()=>switchTo(index-1),'앞 신호'),path,key('›',()=>switchTo(index+1),'다음 신호'));
    const controls=node('div','cx-gesture');
    controls.append(key('↓ 몸 낮추기',()=>tryMove(false)),key('↑ 짐 들기',()=>tryMove(true)));
    status.append(legend,actual,now);
    const figure=node('div','cx-signal-art'),story=node('div','cx-signal-story');
    figure.append(shot,ribbon);story.append(status,controls);
    page.append(figure,story);
    by('choices').before(page);
    function seek(e) {
      const r=path.getBoundingClientRect(),z=clamp((e.clientX-r.left)/r.width*1.12-.06,0,1)*limit;
      const next=events.reduce((n,p,i)=>Math.abs(p.z-z)<Math.abs(events[n].z-z)?i:n,0);
      if(next!==index)switchTo(next);
    }
    path.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      path.setPointerCapture(e.pointerId);seek(e);
    };
    path.onpointermove=e=>{if(path.hasPointerCapture(e.pointerId))seek(e);};
    path.onkeydown=e=>{
      const keys={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:events.length-1};
      if(!Object.hasOwn(keys,e.key))return;
      e.preventDefault();switchTo(clamp(keys[e.key],0,events.length-1));
    };
    shot.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      shot.setPointerCapture(e.pointerId);drag={id:e.pointerId,y:e.clientY};
      draw(0);
    };
    const difference=e=>(drag.y-e.clientY)/Math.max(44,shot.getBoundingClientRect().height*.42);
    shot.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      draw(clamp(difference(e)*(events[index].bag?1:-1),0,1));
    };
    shot.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const dy=difference(e);drag=null;
      if(Math.abs(dy)>.56)tryMove(dy>0);
      else{now.textContent='그림을 위아래로 길게 밀거나 단추를 눌러요.';draw(0);}
    };
    shot.onlostpointercapture=shot.onpointercancel=()=>{if(drag){drag=null;draw(0);}};
    switchTo(index);path.focus({preventScroll:true});
  }
  function stroke(rim, reply = false) {
    beat = 1;
    note(
      rim ? 310 : 148,
      rim ? 0.13 : 0.34,
      reply ? 0.24 : 0.36,
      reply ? 0.55 : -0.27,
      rim ? 'triangle' : 'sine',
      rim ? 0.52 : 0.38
    );
    if (reply) note(rim ? 585 : 370, 0.21, 0.047, -0.18, 'triangle', 0.86);
  }
  function echo(sequence) {
    clearEcho();
    const start = sequence[0].at;
    sequence.forEach((hit, index) => {
      echoTimers.push(
        setTimeout(
          () => {
            if (mode !== 'end' || document.hidden) return;
            stroke(hit.rim, true);
            by('eyebrow').textContent =
              '내 소고 메아리   ' +
              sequence
                .slice(0, index + 1)
                .map((h) => (h.rim ? '딱' : '둥'))
                .join('  ');
          },
          460 + hit.at - start
        )
      );
    });
  }
  function drum(rim = false) {
    wakeSound();
    clearEcho();
    stroke(rim);
    const now = performance.now(),
      last = rhythm[rhythm.length - 1];
    if (rhythm.length === 3) rhythm = [];
    rhythm.push({ rim, at: rhythm.length ? last.at + clamp(now - last.real, 140, 950) : 0, real: now });
    by('eyebrow').textContent = '내 소고   ' + rhythm.map((h) => (h.rim ? '딱' : '둥')).join('  ');
    if (rhythm.length === 3) {
      s.song = rhythm.map(({ rim, at }) => ({ rim, at }));
      keepTrail();
      save();
      echo(s.song);
      by('detail').textContent =
        '『탐험대 이야기』 내 가락이 메아리로 돌아온다.\n미리암과 여인들이 소고를 들고 춤추었다.  출 15:20–21';
      songLead(false);
    }
  }
  // 아이 흉내 50판 (run70, 12-17), 8~10세: '건너편의 노래'에서 소고 장단(세 번)을 친 뒤에도 '소고 두드리기'만 진한 단추라,
  // 봇은 다른 단추를 찾다 '다른 길로 건너기'를 골라 바다를 처음부터 다시 건넜다. 장단을 마친 뒤에는 진한 단추를
  // '원정에서 계속'(원정에서 오지 않았으면 '일곱 현장 원정')으로 옮긴다. 다른 장면의 '다 마친 뒤 나가는 단추만 진하게'와 같다.
  // 단추 글·차례·동작은 그대로이고 소고는 계속 칠 수 있다. 초점은 장단을 치는 중에는 옮기지 않고, 창을 다시 열 때만 그 단추에 둔다.
  // 11~13세·14~19세와 후반 원정(#crossing-campaign)은 그대로다.
  function songLead(focus) {
    if (tour || mode !== 'end' || settings.tier() !== 0 || s.song?.length !== 3) return;
    const list = by('choices'),
      next = [...list.children].find((b) => b.textContent === (fromJourney ? '원정에서 계속' : '일곱 현장 원정'));
    if (!next || next.classList.contains('cx-primary')) return;
    list.querySelector('.cx-primary')?.classList.remove('cx-primary');
    next.classList.add('cx-primary');
    if (focus) next.focus({ preventScroll: true });
  }
  function ending() {
    s.z = limit;
    s.ended = true;
    s.track[32] = Math.round(s.x*100);
    keepTrail();
    save();
    showMode('end');
    rhythm = [];
    clearEcho();
    note(330, 0.55, 0.1);
    if (tour) {
      // 소고는 건너편 물가(본편)에서 만난다. 여기서는 세 친구가 걸어온 길만 돌아본다.
      tour.roadNote('sea', '건너편 물가에서 건너온 바다 돌아보기');
      panel(
        '건너편 물가',
        '『탐험대 이야기』\n' + tour.seaLines(tour.seaWalk()).join('\n') + '\n\n등불 동료와 짐을 나누는 나그네는 탐험을 위해 만든 인물이다.',
        '출애굽기 14:22 · 바다 가운데를 마른 땅으로',
        [
          ['건너편 물가로 올라서기', () => leaveTour('road-sea')],
          ['걸어온 길 보기', showTrail],
          ['다른 길로 다시 건너기', begin]
        ]
      );
      return;
    }
    panel(
      '건너편의 노래',
      s.light
        ? '등불을 들었던 동료와 짐을 나눠 진 나그네가 곁에 섰다.'
        : '나그네가 내려놓은 짐 옆에서 첫 소고 소리가 들린다.',
      '출애굽기 14:21–22 · 15:20–21',
      [
        ['소고 두드리기', () => drum(false)],
        ['테두리 치기', () => drum(true)],
        ['걸어온 길 보기', showTrail],
        [fromJourney ? '원정에서 계속' : '일곱 현장 원정', () => road(fromJourney)],
        ['다른 길로 건너기', begin],
        [
          '본문 단서',
          () => {
            clearEcho();
            const words = fieldVerses[3].map(([ref, verse]) => ref + '  ' + verse).join('\n\n');
            panel(
              '바다와 건너편',
              words + '\n\n등불 동료와 짐을 나누는 나그네는 탐험을 위해 만든 인물이다.',
              '개역성경 · 출애굽기',
              [['건너편으로 돌아가기', ending]]
            );
          }
        ]
      ]
    );
    songLead(true);
  }
  function actDown() {
    if (mode !== 'walk' || heldAction) return;
    heldAction = true;
    const what = context();
    if (what === '등불에 답하기') {
      s.light = true;
      note(485, 0.28, 0.12, -0.58, 'triangle', 0.94);
      say('불빛이 돌아섰다. 붉은 옷의 동료가 바람을 피할 길을 앞장선다.', 4.4);
      save();
    } else if (what === '짐 함께 들기') say('손을 놓지 말고 함께 들어 올려 보자.', 2.4);
  }
  function actUp() {
    heldAction = false;
    if (grip > 0 && grip < 1) {
      baggage(false);
      say('조금만 더. 단추에서 손을 떼지 말고 길게 눌러 보자.', 2.7);
      save();
    }
    grip = 0;
  }
  function squall(dt) {
    const prevWind = wind;
    const phase = (timeline + 1.2) % 9.2;
    const inPass = s.z > 28 && s.z < 117;
    warning = inPass && phase>4.1 && phase<5.6 && !(s.z>=72 && !s.traveler);
    wind = inPass ? Math.max(0, Math.min((phase - 5.6) / 0.75, 1, (8.8 - phase) / 0.8)) : 0;
    if (inPass && phase > 4.1 && phase < 5.6 && activeGust !== Math.floor((timeline + 1.2) / 9.2)) {
      activeGust = Math.floor((timeline + 1.2) / 9.2);
      if (!heldAction && !(s.z >= 72 && !s.traveler)) {
        warnedAt = activeGust;
        say(
          duty() === 0
            ? '붉은 천이 팽팽해진다. 몸 낮추기를 길게 누르거나 바위 뒤로!'
            : duty() === 2
              ? '붉은 천이 팽팽해진다.'
              : '천이 팽팽해진다. 곧 옆바람이 온다.',
          1.6
        );
      }
      note(91, 0.65, 0.08, -0.7, 'sine', 0.75);
    }
    const lee =
      (s.route === 'shelf' && s.z < 65 && s.x < -0.34) ||
      art.rockRows.some(([x, z]) => s.z > z && s.z - z < 5.8 && Math.abs(s.x - x) < 0.46);
    inLee = lee;
    const together = heldAction && context() === '몸 낮추기';
    const gust=wind>0.6 && prevWind<=0.6;
    const pushed=tour && warnedAt===Math.floor((timeline+1.2)/9.2) &&
        s.z>42 && s.z<116 && !(s.z>=72&&!s.traveler);
    // 짐을 드느라 단추가 바뀐 자리에는 몸을 낮출 기회가 없었다.
    if (gust && (together||lee||s.z<72||s.traveler)) {
      let n=1;
      for(const e of s.signals)if(!e.bag)n=e.n+1;
      signal({n,action:together?'low':lee?'rock':pushed&&!heldAction?'back':'pass'});
    }
    if (gust && (lee || heldAction)) {
      s.gusts++;
      if (together) {
        s.sync++;
        togetherUntil = time + 2.1;
        note(416,0.17,0.07,0,'triangle',.95);
      }
      say(lee ? '바위가 바람을 막아 준다.' : '몸을 낮추자 바람이 머리 위로 지나간다.', 2.1);
      save();
    } else if (gust && pushed) {
      // 나그네에게 다가가면 행동 단추가 짐 들기로 바뀐다. 예고를 듣고 피할 수 있던 돌풍만 센다.
      // 바람을 그대로 맞으면 보따리가 굴러가 되짚어 걷는다. 세 친구의 수고일 뿐, 바닷길은 그대로 열려 있다.
      retreat = 5;
      s.back = (s.back || 0) + 5;
      s.slips = (s.slips || 0) + 1;
      say('옆바람에 보따리가 굴러갔다. 되돌아가 주워 온다.', 3.4);
      note(140, 0.3, 0.1, 0.5, 'triangle', 0.6);
      save();
    } else if(gust) save();
    const target = together ? 1 : 0;
    brace += (target - brace) * Math.min(1, dt * 8);
    if (windVolume && audio && s.sound)
      windVolume.gain.setTargetAtTime(0.08 + wind * (lee ? 0.13 : 0.72), audio.currentTime, 0.22);
    oldWind = lee ? 0 : wind;
    if (!lee && wind > 0 && brace < 0.5) s.x = clamp(s.x + wind * dt * 0.39, -1, 1);
  }
  function look() {
    if (mode !== 'walk') return;
    looking = !looking;
    lookSeconds = 0;
    resetInput();
    by('look').textContent = looking ? '길로 시선 돌리기' : '물벽 올려보기';
    by('look').setAttribute('aria-pressed', String(looking));
    by('play').querySelector('.cx-controls').hidden = looking;
    music.volume = looking ? 0.14 : 0.32;
    refresh();
    say(looking ? '물벽 안쪽에 무언가 움직인다.' : '', 2.2);
  }
  function advance(dt) {
    tilt += ((looking ? 1 : 0) - tilt) * (still.matches ? 1 : Math.min(1, dt * 6));
    if (looking) {
      speed = 0;
      lookSeconds += dt;
      if (lookSeconds > 1.2 && !s.school) {
        s.school = true;
        say('물살을 가로지르는 작은 물고기 떼.', 3.2);
        save();
      }
      if (caption && time > captionUntil) say('');
      return;
    }
    timeline += dt;
    let axis = (right ? 1 : 0) - (left ? 1 : 0) + steering;
    if (axis) chosen = '';
    if (chosen) aim = chosen === 'shelf' ? -.86 : .99;
    if (axis) aim = null;
    if (aim !== null && !axis) {
      const step = dt * 1.9,
        dist = aim - s.x;
      s.x += clamp(dist, -step, step);
      if (Math.abs(dist) <= step) aim = null;
    }
    s.x = clamp(s.x + clamp(axis, -1, 1) * dt * 1.42, -1, 1);
    squall(dt);
    if (retreat > 0) {
      const step = Math.min(retreat, dt * 3.4);
      s.z = Math.max(37, s.z - step);
      retreat -= step;
      speed = 0;
      if (retreat <= 0) say('보따리를 다시 멨다. 바람이 올 때는 몸을 낮추거나 바위 뒤로.', 3);
      refresh();
      return;
    }
    const what = context(),
      lifting = heldAction && what === '짐 함께 들기';
    if (lifting) {
      grip = Math.min(1, grip + dt / 1.15);
      if (grip >= 1) {
        s.traveler = true;
        baggage(true);
        grip = 0;
        heldAction = false;
        say('짐이 가벼워졌다. 이제 함께 걸을 수 있다.', 3.6);
        note(294, 0.36, 0.16, 0.6, 'triangle', 0.94);
        save();
      }
    } else grip = 0;
    if (!s.route && s.z >= 36) {
      s.route = chosen || (s.x < 0 ? 'shelf' : 'open');
      chosen = '';
      say(
        s.route === 'shelf'
          ? '바위 그늘길. 왼편에 붙으면 바람이 잦아든다.'
          : '트인 모랫길. 바람이 잦을 때 달리면 빠르다.',
        4
      );
      save();
    }
    let target = (dash || autoDash ? 6.9 : 3.2) * (s.route === 'open' && s.z > 37 && s.z < 66 ? 1.24 : 1);
    target *= 1 - oldWind * 0.72;
    target *= 1 - brace * 0.78;
    if (s.z > 74 && !s.traveler) target *= 0.67;
    if (lifting || (!s.traveler && s.z >= 80.5)) target = 0;
    if (!s.traveler && s.z >= 80 && timeline - lastWait > 4.8) {
      say(
        what === '짐 함께 들기'
          ? '빛나는 「짐 함께 들기」를 길게 눌러 짐 한쪽을 들어 주자.'
          : '오른쪽에 멈춘 사람이 있다. 곁으로 다가가 보자.',
        4.4
      );
      lastWait = timeline;
    }
    const rock = art.rockRows.find(
      ([x, z, scale]) => z - s.z <= 3.1 && z - s.z > 0.1 && Math.abs(s.x - x) < 0.28 * scale
    );
    if (rock) {
      target = 0;
      if (hitRock !== rock || time > captionUntil) {
        const preferred = s.x < rock[0] ? -1 : 1;
        const side = rock[0] > 0.55 ? -1 : rock[0] < -0.55 ? 1 : preferred;
        say((side < 0 ? '왼쪽' : '오른쪽') + ' 모래를 누르면 바위턱을 돌아간다.', 4);
        if (hitRock !== rock) note(79, 0.15, 0.11);
        hitRock = rock;
      }
    } else hitRock = null;
    speed += (target - speed) * Math.min(1, dt * (target === 0 ? 16 : 4));
    let next = s.z + speed * dt;
    if (rock) next = Math.min(next, rock[1] - 0.3);
    if (!s.traveler) next = Math.min(next, 80.6);
    const old = s.z;
    s.z = next;
    const sample = Math.floor(s.z/4);
    if (s.track[sample]==null) s.track[sample] = Math.round(s.x*100);
    if (old < 28.3 && s.z >= 28.3) say('왼쪽 붉은 천은 바위 그늘길. 오른쪽은 탁 트인 지름길이다.', 5.5);
    if (old < 70 && s.z >= 70) {
      say('오른쪽에서 짐 내려놓는 소리가 났다.', 4);
      note(122, 0.24, 0.23, 0.85);
    }
    if (tour && !s.chariots && old < 99 && s.z >= 99) {
      s.chariots = true;
      chariotUntil = time + 5.6;
      note(58, 0.9, 0.12, -0.2, 'sawtooth', 0.8);
    }
    if (old < 111 && s.z >= 111) {
      // 원정에서는 소고를 물이 돌아온 뒤(출 15:20) 건너편 물가에서 만난다. 바다 안에서 먼저 들려주지 않는다.
      say(tour ? '바람 너머로 건너편 물가가 보인다.' : '바람 너머로 소고 소리가 들린다.', 3.5);
      note(165, 0.31, 0.16, 0.38);
    }
    const foot = Math.floor(s.z / 1.18);
    if (foot !== lastFoot && speed > 0.45) {
      lastFoot = foot;
      note(67 + (foot % 3) * 12, 0.095, 0.065, foot % 2 ? 0.26 : -0.26);
    }
    if (s.z >= limit) {
      ending();
      return;
    }
    if (Math.abs(s.z - lastSave) >= 1) {
      save();
      lastSave = s.z;
    }
    refresh();
  }
  function frame(ts) {
    const dt = prev === null ? 0 : Math.min((ts - prev) / 1000, 0.065);
    prev = ts;
    if (!document.hidden && loadedArt) {
      if (mode !== 'pause') time += dt;
      if (mode === 'walk') advance(dt);
      beat = Math.max(0, beat - dt * 2);
      art.draw({
        look: tilt,
        mode,
        z: mode === 'title' ? 0 : s.z,
        x: s.x,
        time,
        wind: mode === 'walk' ? wind : 0,
        warning: mode==='walk' && warning,
        forecast: mode==='walk' && !s.route && s.z>=19,
        trail: (s.route&&s.trails[s.route]?.track)||s.trails[s.lastRoute]?.track,
        reminders: mode==='walk' ? s.trails[s.route||s.lastRoute]?.signals : null,
        together: time < togetherUntil,
        still: still.matches,
        light: s.light,
        traveler: s.traveler,
        grip,
        blocked:
          mode === 'walk' && hitRock
            ? {
                aim: clamp(
                  hitRock[0] +
                    (hitRock[0] > 0.55 ? -1 : hitRock[0] < -0.55 ? 1 : s.x < hitRock[0] ? -1 : 1) * 0.59,
                  -1,
                  1
                )
              }
            : null,
        brace: mode === 'walk' ? brace : 0,
        motion: Math.min(speed / 3.2, 1),
        beat,
        silent: mode !== 'walk'
      });
    }
    requestAnimationFrame(frame);
  }
  function holdButton(id, down, up) {
    const el = by(id);
    let skipClick = false;
    el.onpointerdown = (e) => {
      if (e.button !== 0 || looking || mode!=='walk') return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      skipClick = true;
      down();
    };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => up();
    el.onclick = (e) => {
      if (skipClick && e.detail) {
        skipClick = false;
        return;
      }
      down();
      if (id === 'use' && context() === '짐 함께 들기') {
        heldAction = true;
      } else setTimeout(up, 230);
    };
  }
  function steerButton(id, sign) {
    let origin = 0;
    holdButton(
      id,
      () => {
        origin = s.x;
        aim = null;
        if (sign < 0) left = true;
        else right = true;
      },
      () => {
        if (!(sign < 0 ? left : right)) return;
        if (Math.abs(s.x - origin) < 0.32) aim = clamp(origin + sign * 0.43, -1, 1);
        if (sign < 0) left = false;
        else right = false;
      }
    );
  }
  steerButton('left', -1);
  steerButton('right', 1);
  holdButton('use', actDown, actUp);
  by('pace').onclick = () => {
    autoDash = !autoDash;
    refresh();
  };
  by('pause').onclick = pause;
  by('look').onclick = look;
  by('start').onclick = begin;
  by('sound').onclick = () => {
    setSound(!s.sound);
    settings.enter(null, { sound: s.sound });
    save();
  };
  addEventListener('onyou-soundchange', e => setSound(e.detail === true));
  addEventListener('pageshow', e => {
    if (e.persisted && !settings.sound()) setSound(false);
  });
  stage.onpointerdown = (e) => {
    if (mode !== 'walk' || looking || !e.isPrimary || e.button!==0) return;
    chosen = '';
    stage.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id:e.pointerId, moved: false };
  };
  stage.onpointermove = (e) => {
    if (drag?.id===e.pointerId) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 8) drag.moved = true;
      steering = clamp(dx / Math.min(innerWidth * 0.19, 92), -1, 1);
    }
  };
  stage.onpointerup = (e) => {
    if (drag?.id!==e.pointerId) return;
    if (drag && !drag.moved) {
      const target = art.pick(e.clientX, e.clientY);
      aim = target.x;
      if (target.person && context() === '등불에 답하기') {
        actDown();
        actUp();
      }
    }
    drag = null;
    steering = 0;
  };
  stage.onpointercancel = () => {
    drag = null;
    steering = 0;
  };
  stage.onlostpointercapture = stage.onpointercancel;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k===' ' && e.target.closest?.('.cx-branch')) return;
    if ((mode === 'pause' || mode==='end' && by('panel').querySelector('.cx-memory')) && k === 'escape') {
      by('choices').querySelector('button').click();
      return;
    }
    if (mode !== 'walk') return;
    if (!['a', 'arrowleft', 'd', 'arrowright', 'w', 'arrowup', ' ', 'e', 'escape', 'p', 'q'].includes(k))
      return;
    e.preventDefault();
    if (k === 'escape' || k === 'p') {
      if (!e.repeat) pause();
    } else if (k === 'q') {
      if (!e.repeat) look();
    } else if (looking) return;
    else if (k === 'a' || k === 'arrowleft') left = true;
    else if (k === 'd' || k === 'arrowright') right = true;
    else if (k === 'w' || k === 'arrowup') dash = true;
    else if (!e.repeat) actDown();
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') left = false;
    if (k === 'd' || k === 'arrowright') right = false;
    if (k === 'w' || k === 'arrowup') dash = false;
    if (k === ' ' || k === 'e') actUp();
  });
  document.addEventListener('visibilitychange', () => {
    prev = null;
    if (document.hidden) {
      if (mode === 'walk') pause();
      quiet();
    }
  });
  addEventListener('blur', () => {
    if (mode === 'walk') pause();
  });
  addEventListener('pagehide', () => {
    if (s.started) save();
    tourNote();
    quiet();
  });
  addEventListener('hashchange', () => {
    location.reload();
  });
  by('road').textContent = fromJourney ? '원래 지도 돌아가기' : '일곱 현장 원정';
  try {
    if (!fromJourney && JSON.parse(localStorage.getItem('onyou.exodus.road.v1'))?.s)
      by('road').textContent = '기존 원정 이어가기';
  } catch {}
  soundButton();
  showMode('title');
  by('start').innerHTML =
    (s.ended ? '다시 건너기' : s.started ? '바닷길 이어 걷기' : '길에 들어서기') +
    ' <span aria-hidden="true">→</span>';
  if (s.ended) {
    const shore = document.createElement('button');
    shore.textContent = tour ? '건너편 물가로' : '건너편 다시 보기';
    shore.onclick = tour ? () => leaveTour('road-sea') : ending;
    by('road').before(shore);
  }
  if (tour) {
    by('road').textContent = '원정 화면으로';
    by('road').href = tour.home('campaign');
    by('quay').hidden = true;
    root.querySelector('.cx-cover .cx-kicker').textContent = '후반 원정 · 출애굽기 14장';
    root.querySelector('.cx-lead').textContent = s.started && !s.ended
      ? '걸음을 멈췄던 자리에서 이어 걷는다.\n건너편까지 ' + Math.ceil(limit - s.z) + ' m.'
      : '물벽 사이에 마른 길이 났다.\n어느 쪽으로 걸을지는 세 친구가 고른다.';
  }
  art.ready.then(() => {
    loadedArt = true;
  });
  requestAnimationFrame(frame);
})();
