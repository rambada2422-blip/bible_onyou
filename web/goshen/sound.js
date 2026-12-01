/* 파리는 애굽 현장에 머문다. 들리는 발걸음은 휴가 실제로 움직인 순간에만 낸다. */
(function () {
  'use strict';

  const settingsKey = 'bo_goshen_sound_muted_v1';
  const sampleRate = 16000;
  const tau = 2 * Math.PI;
  const reading = '파리 떼가 왕궁과 신하들의 집까지 가득 채웠어요. 이스라엘 백성이 살던 고센 땅에는 파리 떼가 없었어요.';

  // 전화기 스피커로도 구분되는 낮은 여러 날갯소리와 발밑 모래 마찰음.
  function samples(ctx, duration, fill) {
    const buffer = ctx.createBuffer(1, Math.ceil(duration * sampleRate), sampleRate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = fill(i / sampleRate, i);
    return buffer;
  }

  function swarm(ctx) {
    const voices = [
      [171, .6, .4], [196, 1.4, .7], [225, 2, .46], [256, 2.5, .32]
    ];
    return samples(ctx, 4, time => {
      let mix = 0;
      for (const [pitch, phase, level] of voices) {
        const wobble = 1.7 * Math.sin(tau * time * .75 + phase) + .42 * Math.sin(tau * time * 4.5 + phase);
        const wing = tau * pitch * time + wobble;
        const distance = .56 + .23 * Math.cos(tau * time * .5 + phase * 2.2) + .16 * Math.sin(tau * time * 1.25 + phase);
        mix += distance * level * (Math.sin(wing) + .48 * Math.sin(wing * 2) + .24 * Math.sin(wing * 4));
      }
      return mix * .16;
    });
  }

  function breeze(ctx) {
    let air = 0;
    const buffer = samples(ctx, 3, time => {
      air = .91 * air + .09 * (Math.random() * 2 - 1);
      return air * (.46 + .12 * Math.cos(tau * time / 3));
    });
    // 루프 경계에서 생기는 짧은 찌걱음을 없앤다.
    const wind = buffer.getChannelData(0);
    for (let i = 0; i < 128; i++) wind[wind.length - 128 + i] += (wind[0] - wind[wind.length - 1]) * i / 127;
    return buffer;
  }

  function step(ctx, alternate) {
    let sand = 0;
    const base = alternate ? 106 : 117;
    return samples(ctx, .17, time => {
      sand = .52 * sand + .48 * (Math.random() * 2 - 1);
      const heel = Math.sin(tau * (base * time + 1.9 * (1 - Math.exp(-31 * time)))) * Math.exp(-31 * time);
      const sole = Math.exp(-Math.pow((time - .054) / .032, 2));
      const envelope = Math.min(1, time / .005, (.17 - time) / .02);
      return (.26 * heel + .39 * sand * sole) * envelope;
    });
  }

  function create() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    const synth = window.speechSynthesis;
    let muted = false;
    try { muted = localStorage.getItem(settingsKey) === 'off'; } catch (_) {}
    let ctx, bus, wingGain, windGain, steps, clickSound;
    let active = false, paused = false, away = false, closed = false, requested = null;
    let region = 'egypt', lastStep = -Infinity, side = 0;
    let clip = null, utterance = null;
    const loopSources = [];
    const shots = new Set();

    function speaking() { return Boolean(clip || utterance); }
    function canHear() { return active && !muted && !closed && !away && !document.hidden; }
    function running() { return canHear() && !paused && !speaking(); }

    function loop(buffer, volume) {
      const gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(bus);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
      loopSources.push(source);
      return gain;
    }
    function openAudio() {
      if (ctx || !AudioCtor) return;
      try {
        ctx = new AudioCtor();
        bus = ctx.createGain();
        bus.gain.value = 0;
        bus.connect(ctx.destination);
        wingGain = loop(swarm(ctx), region === 'egypt' ? .86 : 0);
        windGain = loop(breeze(ctx), region === 'egypt' ? .065 : .10);
        steps = [step(ctx, false), step(ctx, true)];
        clickSound = samples(ctx, .118, t => {
          const snap = Math.exp(-165 * t) + (t > .049 ? .65 * Math.exp(-135 * (t - .049)) : 0);
          return (Math.random() * 2 - 1) * snap * .26;
        });
      } catch (_) {
        if (ctx) ctx.close().catch(() => {});
        ctx = null;
        bus = null;
      }
    }

    function synchronize() {
      if (!ctx || !bus || closed) return;
      const audible = running();
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.value = audible ? .73 : 0;
      const changed = audible !== requested;
      requested = audible;
      if (audible) {
        if (changed || ctx.state !== 'running') ctx.resume().catch(() => {});
      } else {
        // 다음 화면에서 이전 발소리나 징글의 끝이 갑자기 들리지 않게 한다.
        for (const node of shots) { try { node.stop(); } catch (_) {} }
        shots.clear();
        if (changed || ctx.state === 'running') ctx.suspend().catch(() => {});
      }
    }

    function gesture(event) {
      if (!event.isTrusted || event.repeat || document.hidden || closed) return;
      away = false;
      active = true;
      if (running()) openAudio();
      synchronize();
    }

    function geography() {
      if (!wingGain || !ctx) return;
      const t = ctx.currentTime;
      wingGain.gain.cancelScheduledValues(t);
      wingGain.gain.setTargetAtTime(region === 'egypt' ? .86 : 0, t, .030);
      windGain.gain.setTargetAtTime(region === 'egypt' ? .065 : .10, t, .1);
    }

    function oneShot(buffer, volume) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(bus);
      shots.add(source);
      source.onended = () => { shots.delete(source); source.disconnect(); gain.disconnect(); };
      source.start();
    }

    function note(hz, delay, duration, level, target = hz) {
      const node = ctx.createOscillator(), gain = ctx.createGain();
      const t = ctx.currentTime + delay;
      node.type = 'sine';
      node.frequency.setValueAtTime(hz, t);
      node.frequency.exponentialRampToValueAtTime(target, t + duration);
      gain.gain.setValueAtTime(.00001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + .008);
      gain.gain.exponentialRampToValueAtTime(.00001, t + duration);
      node.connect(gain); gain.connect(bus);
      shots.add(node);
      node.onended = () => { shots.delete(node); node.disconnect(); gain.disconnect(); };
      node.start(t); node.stop(t + duration + .015);
    }

    function effect(kind) {
      if (!ctx || !running() || ctx.state !== 'running') return;
      if (kind === 'shutter') oneShot(clickSound, .8);
      if (kind === 'pack') { oneShot(steps[1], .49); note(290, .045, .09, .10, 195); }
      if (kind === 'knock') note(205, 0, .13, .16, 83);
      if (kind === 'find' || kind === 'done') {
        note(587, 0, .16, .12); note(784, .09, .24, .105);
        if (kind === 'done') note(988, .21, .29, .10);
      }
    }

    function frame(info) {
      if (info.region !== region) { region = info.region; geography(); }
      if (!ctx || !running() || ctx.state !== 'running' || !info.moving) return;
      const interval = info.concealed ? .55 : .39;
      if (ctx.currentTime - lastStep < interval) return;
      lastStep = ctx.currentTime;
      side = 1 - side;
      oneShot(steps[side], info.concealed ? .35 : .67);
    }

    function koreanVoice() {
      if (!synth || !window.SpeechSynthesisUtterance) return null;
      const voices = synth.getVoices().filter(v => /^ko(?:[-_]|$)/i.test(v.lang) && v.localService &&
        !/espeak|robot|eloquence/i.test(v.name));
      return voices.find(v => /enhanced|premium|natural|neural|고품질/i.test(v.name)) || voices[0];
    }

    function stopVoice() {
      if (clip) {
        const player = clip;
        clip = null;
        player.onended = player.onerror = null;
        player.pause();
      }
      if (utterance) {
        const line = utterance;
        utterance = null;
        line.onend = line.onerror = null;
        synth.cancel();
      }
      synchronize();
    }

    function say(text) {
      stopVoice();
      if (!canHear() || !text) return false;
      if (text === reading) {
        const player = new Audio(window.GoshenYoungAudio || '../assets/audio/palace/04-02.mp3');
        clip = player;
        player.onended = player.onerror = () => { if (clip === player) stopVoice(); };
        synchronize();
        player.play().catch(() => { if (clip === player) stopVoice(); });
        return true;
      }
      const selected = koreanVoice();
      if (!selected) return false;
      const line = new SpeechSynthesisUtterance(text);
      line.lang = selected.lang; line.voice = selected; line.rate = .94;
      line.onend = line.onerror = () => {
        if (utterance !== line) return;
        utterance = null;
        synchronize();
      };
      utterance = line;
      synchronize();
      synth.speak(line);
      return true;
    }

    function pause(value) {
      if (paused === Boolean(value)) return;
      paused = Boolean(value);
      if (running()) openAudio();
      synchronize();
    }
    function setMuted(value) {
      muted = Boolean(value);
      try { localStorage.setItem(settingsKey, muted ? 'off' : 'on'); } catch (_) {}
      if (muted) stopVoice();
      if (running()) openAudio();
      synchronize();
    }

    function hide() { away = true; stopVoice(); }
    function show() { away = false; synchronize(); }
    function visibility() { if (document.hidden) hide(); else show(); }
    const listeners = [
      [document,'pointerdown',gesture],[document,'pointerup',gesture],[document,'keydown',gesture],[document,'click',gesture],
      [window,'blur',hide],[window,'focus',show],[window,'pagehide',hide],[window,'pageshow',show],
      [document,'visibilitychange',visibility]
    ];
    // 창 수준 blur/focus만 듣는다. 버튼 사이의 초점 이동은 배경 전환이 아니다.
    for (const [target, event, callback] of listeners) target.addEventListener(event,callback,target === document);
    function dispose() {
      if (closed) return;
      closed = true;
      stopVoice();
      for (const [target, event, callback] of listeners) target.removeEventListener(event,callback,target === document);
      for (const source of loopSources) { source.stop(); source.disconnect(); }
      for (const node of shots) { try { node.stop(); } catch (_) {} }
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    }

    return {frame, pause, effect, setMuted, dispose, get muted(){return muted;},
      voice:{say,stop:stopVoice,canSay:text=>text===reading || Boolean(koreanVoice()),get speaking(){return speaking();}}};
  }

  window.GoshenAudio = {create};
})();
