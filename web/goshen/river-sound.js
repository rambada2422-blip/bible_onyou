/* 06 항아리 골목·강물·강기슭. 탐험대의 관찰 위치에 따라 바뀌는 창작 악보. */
(function () {
  'use strict';
  const rate = 16000, turn = 2 * Math.PI;
  const preference = 'bo_goshen_sound_muted_v1'; // 담길과 강기슭의 같은 휴대폰 소리 버튼.
  const reading = '모세와 아론이 하나님의 명령대로 하자 나일강 물이 피로 변했어요. 애굽 사람들은 마실 물을 구하려고 강 둘레를 팠어요.';

  // 박의 위치, 주파수(Hz), 지속 박수. 현재 자리의 첫 박부터 들려준다.
  const phrases = {
    lane: { beat:.57, beats:12, voice:'clay', notes:[
      [0,293.66,.6],[1.5,440,.45],[2.5,349.23,.55],[4,220,.8],
      [6,293.66,.6],[7.5,392,.45],[9,329.63,.7],[10.5,220,.6]
    ]},
    river: { beat:.76, beats:12, voice:'bow', notes:[
      [0,146.83,2.6],[1.5,220,1.3],[3,155.56,1.8],[5,196,1.1],
      [6,146.83,2.4],[8,207.65,1.4],[9.5,164.81,1.85]
    ]},
    bank: { beat:.45, beats:16, voice:'wood', notes:[
      [0,196,.85],[1.5,293.66,.65],[3,220,.85],[4,246.94,1.2],[6.5,196,.65],
      [8,220,.85],[9.5,329.63,.65],[11,246.94,.85],[12,261.63,1.4],[14.5,196,.65]
    ]}
  };

  function addTone(wave, start, duration, hz, voice, level) {
    const first = Math.round(start*rate), count = Math.min(wave.length-first,Math.floor(duration*rate));
    const bowed = voice==='bow', clay = voice==='clay';
    for (let i=0;i<count;i++) {
      const t = i/rate, p = turn*hz*t, tail = Math.min(1,(count-i)/(rate*.055));
      let sample;
      if (bowed) {
        const vib = .065*Math.sin(turn*4.6*t);
        const swell = Math.min(1,t/.14)*tail*(.72+.28*Math.sin(Math.PI*i/count));
        sample = swell*(Math.sin(p+vib)+.29*Math.sin(2*p+vib)+.095*Math.sin(3*p));
      } else {
        const body = Math.sin(p)*Math.exp(-(clay?6:9)*t);
        const rim = .42*Math.sin(p*(clay?2.71:3.96))*Math.exp(-17*t);
        sample = Math.min(1,t/.004)*tail*(body+rim);
      }
      wave[first+i] += level*sample;
    }
  }

  function score(ctx, region) {
    const {beat, beats, voice, notes} = phrases[region];
    const buffer = ctx.createBuffer(1, Math.round(beat*beats*rate), rate);
    const wave = buffer.getChannelData(0);
    for (const [offset,hz,length] of notes) addTone(wave,offset*beat,length*beat,hz,voice,region==='river'?.14:.23);
    let tint = 0, previous = 0;
    for (let i=0;i<wave.length;i++) {
      const t = i/rate, noise = Math.random()*2-1;
      tint = .925*tint+.075*noise;
      const fade = Math.min(1,t/.018,(wave.length-1-i)/(rate*.045));
      if (region==='river') {
        // 물결이 가까워졌다 밀려나는 서로 다른 두 주기.
        const lap = .5+.5*Math.cos(turn*t/(beat*3)+.36*Math.sin(turn*t/(beat*4)));
        wave[i] += (.10+.40*lap*lap)*tint;
      } else if (region==='bank') {
        // 괭이가 흙에 닿고 모래가 두 번 긁히는 소리. 백성은 처음부터 땅을 파고 있다.
        const stroke = t%(beat*4);
        const scrape = Math.max(0,1-Math.abs(stroke-.26)/.15)+.53*Math.max(0,1-Math.abs(stroke-.52)/.13);
        wave[i] += .30*scrape*(noise-previous*.64)+.26*Math.sin(turn*110*stroke)*Math.exp(-36*stroke);
      } else wave[i] += .13*tint;
      previous = noise;
      wave[i] *= fade;
    }
    return buffer;
  }

  function transient(ctx, kind) {
    const duration = kind==='shutter'?.115:.19;
    const buffer = ctx.createBuffer(1,Math.ceil(rate*duration),rate), wave=buffer.getChannelData(0);
    let grain=0;
    for (let i=0;i<wave.length;i++) {
      const t=i/rate,noise=Math.random()*2-1;
      grain=.57*grain+.43*noise;
      const contact = Math.exp(-t*37);
      if (kind==='shutter') wave[i]=.33*noise*(Math.exp(-185*t)+(t>.054?.55*Math.exp(-155*(t-.054)):0));
      else {
        const hz=kind==='lane'?168:kind==='bank'?99:124;
        const heel=.35*Math.sin(turn*(hz*t+1.85*(1-Math.exp(-32*t))))*contact;
        const sole=Math.exp(-Math.pow((t-.063)/.036,2));
        wave[i]=heel+grain*sole*(kind==='bank'?.70:.44);
      }
      wave[i]*=Math.min(1,t/.003,(duration-t)/.015);
    }
    return buffer;
  }

  function createPlayer({regions, compose, readingText, recording, footstep}) {
    const AudioCtor=window.AudioContext||window.webkitAudioContext;
    let muted=false;
    try { muted=localStorage.getItem(preference)==='off'; } catch (_) {}
    let region='lane',active=false,paused=true,away=document.hidden,disposed=false;
    let ctx,master,analyser,probe,loop=null,player=null,utterance=null,lastStep=-Infinity,steps=0;
    const tracks={},sounds={},shots=new Set(),synth=window.speechSynthesis;
    const listeners=new AbortController();

    function audible() { return active && !muted && !disposed && !away && !document.hidden; }
    function playing() { return audible() && !paused && !player && !utterance; }
    function output() {
      if (!ctx && AudioCtor) {
        try {
          ctx=new AudioCtor();master=ctx.createGain();master.gain.value=.69;
          analyser=ctx.createAnalyser();analyser.fftSize=512;probe=new Float32Array(analyser.fftSize);
          master.connect(analyser);analyser.connect(ctx.destination);
        } catch (_) { ctx?.close().catch(()=>{});ctx=null; }
      }
    }
    function endLoop(fade) {
      if (!loop) return;
      const {source,gain}=loop;loop=null;
      const t=ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      if (fade) {
        gain.gain.setValueAtTime(gain.gain.value,t);
        gain.gain.linearRampToValueAtTime(0,t+.035);
        source.stop(t+.04);
      } else {
        gain.gain.setValueAtTime(0,t);
        source.stop(t);
      }
    }
    function sync() {
      if (!playing()) {
        endLoop();
        for (const source of shots) source.stop();
        shots.clear();
        if (ctx && ctx.state!=='closed') {
          master.gain.value=0;
          ctx.suspend().catch(()=>{});
        }
        return;
      }
      output();
      if (!ctx) return;
      master.gain.value=.69;
      ctx.resume().catch(()=>{});
      if (loop?.region===region) return;
      endLoop(true);
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=tracks[region] ||= compose(ctx,region);
      source.loop=true;source.connect(gain);gain.connect(master);
      gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(.84,ctx.currentTime+.035);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      loop={source,gain,region};
      source.start();
    }
    function oneShot(buffer,volume,pitch=1) {
      const source=ctx.createBufferSource(), gain=ctx.createGain();
      source.buffer=buffer;source.playbackRate.value=pitch;gain.gain.value=volume;
      source.connect(gain);gain.connect(master);shots.add(source);
      source.onended=()=>{shots.delete(source);source.disconnect();gain.disconnect();};
      source.start();
    }
    function frame(info) {
      if (Object.hasOwn(regions,info.region) && info.region!==region) {region=info.region;sync();}
      if (!info.moving || !playing() || !ctx || ctx.state!=='running') return;
      const time=ctx.currentTime;
      if (time-lastStep<(info.concealed?.55:.39)) return;
      lastStep=time;steps++;
      const surface=footstep(region);
      oneShot(sounds[surface] ||= transient(ctx,surface), info.concealed?.32:.64, steps%2?.94:1.05);
    }
    function effect(kind) {
      if (!ctx || !playing()) return;
      if (kind==='shutter') {oneShot(sounds.shutter ||= transient(ctx,'shutter'),.8);return;}
      if (!['find','done','pack','knock'].includes(kind)) return;
      if (!sounds[kind]) {
        const buf=ctx.createBuffer(1,Math.ceil(rate*.65),rate), wave=buf.getChannelData(0);
        const keys=kind==='done'?[392,493.88,587.33]:kind==='find'?[392,523.25]:kind==='knock'?[146.83]:[246.94,196];
        keys.forEach((hz,i)=>addTone(wave,i*.09,.32,hz,'clay',.3));
        sounds[kind]=buf;
      }
      oneShot(sounds[kind],.82);
    }
    function koreanVoice() {
      if (!synth || !window.SpeechSynthesisUtterance) return null;
      const voices=synth.getVoices().filter(v=>v.localService && /^ko(?:[-_]|$)/i.test(v.lang) && !/espeak|robot|eloquence/i.test(v.name));
      return voices.find(v=>/premium|enhanced|neural|natural|고품질/i.test(v.name)) || voices[0];
    }
    function clearVoice() {
      if (player) {
        player.onended=player.onerror=null;
        player.pause();player=null;
      }
      if (utterance) {utterance=null;synth.cancel();}
    }
    function stopVoice() {clearVoice();sync();}
    function say(text) {
      clearVoice();
      if (!audible() || !text) {sync();return false;}
      if (text===readingText) {
        const audio=new Audio(recording());
        player=audio;sync();
        audio.onended=audio.onerror=()=>{if (player===audio) stopVoice();};
        audio.play().catch(()=>{if (player===audio) stopVoice();});
        return true;
      }
      const speaker=koreanVoice();
      if (!speaker) {sync();return false;}
      const line=new SpeechSynthesisUtterance(text);
      utterance=line;line.voice=speaker;line.lang=speaker.lang;line.rate=.94;
      line.onend=line.onerror=()=>{if (utterance===line) stopVoice();};
      sync();synth.speak(line);return true;
    }
    function setMuted(value) {
      muted=Boolean(value);
      try {localStorage.setItem(preference,muted?'off':'on');} catch (_) {}
      if (muted) clearVoice();
      sync();
    }
    function pause(value) {
      if (paused===Boolean(value)) return;
      paused=Boolean(value);
      if (paused) clearVoice();
      sync();
    }
    function gesture(event) {
      if (!event.isTrusted || event.repeat || document.hidden || disposed) return;
      if (!active || away || (playing() && ctx?.state!=='running')) {active=true;away=false;sync();}
    }
    function leave() {away=true;clearVoice();sync();}
    function enter() {away=document.hidden;sync();}
    function visibility() {if (document.hidden) leave(); else enter();}
    for (const type of ['pointerdown','pointerup','keydown','click']) {
      document.addEventListener(type,gesture,{capture:true,signal:listeners.signal});
    }
    for (const [type,fn] of [['blur',leave],['pagehide',leave],['focus',enter],['pageshow',enter]]) {
      window.addEventListener(type,fn,{signal:listeners.signal});
    }
    document.addEventListener('visibilitychange',visibility,{signal:listeners.signal});
    function inspect() {
      let energy=0;
      if (ctx?.state==='running' && playing()) {
        analyser.getFloatTimeDomainData(probe);
        for (const sample of probe) energy+=sample*sample;
      }
      return {region,track:loop?.region||null,muted,steps,paused,reading:Boolean(player||utterance),
        rms:probe?Math.sqrt(energy/probe.length):0};
    }
    function dispose() {
      if (disposed) return;
      disposed=true;listeners.abort();clearVoice();endLoop();
      for (const source of shots) source.stop();
      shots.clear();
      if (ctx && ctx.state!=='closed') ctx.close().catch(()=>{});
    }
    return {frame,pause,effect,setMuted,inspect,dispose,get muted(){return muted;},
      voice:{say,stop:stopVoice,canSay:text=>text===readingText||Boolean(koreanVoice()),get speaking(){return Boolean(player||utterance);}}};
  }
  // 두 재앙 모두 같은 음소거·첫 입력·낭독·앱 전환 수명주기를 쓴다.
  window.ExpeditionSound={createPlayer,addTone,rate};
  window.RiverSound={create:()=>createPlayer({
    regions:phrases, compose:score, readingText:reading,
    recording:()=>window.RiverClips?.reading || '../assets/audio/palace/01-06.mp3',
    footstep:region=>region
  })};
})();
