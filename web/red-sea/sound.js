/* 홍해 한 구간의 소리. 바람·물·양 울음은 그 자리에서 만들고, 건널 때만 기존 악곡 하나를 튼다. */
(function () {
  'use strict';
  window.RedSeaSound = {
    create() {
      const settings = window.OnyouCampaign;
      let on = settings ? settings.sound() : true, ctx = null, out = null, wind = null, rumble = null, music = null, wanted = false;
      function ready() {
        if (!on) return false;
        try {
          if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
            const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            const bed = (type, freq, q) => {
              const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
              s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
              s.connect(f).connect(g).connect(out); s.start(); return { f, g };
            };
            wind = bed('bandpass', 420, 0.7); rumble = bed('lowpass', 130, 0.4); wind.noise = noise;
          }
          if (ctx.state === 'suspended') ctx.resume();
          return true;
        } catch (_) { return false; }
      }
      function tone(freq, start, len, vol, type = 'sine', slide = 0) {
        if (!ready()) return;
        const t = ctx.currentTime + start, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + len);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
      }
      function hiss(start, len, vol, freq, q = 0.8, type = 'bandpass') {
        if (!ready()) return;
        const t = ctx.currentTime + start, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = wind.noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * 0.45, t + len); f.Q.value = q;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
      }
      // 떨리는 목소리에 모음 두 개를 걸러 '매애' 하고 운다
      function bleat(pitch = 1, vol = 0.16) {
        if (!ready()) return;
        const t = ctx.currentTime, o = ctx.createOscillator(), trem = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), len = 0.42;
        o.type = 'sawtooth'; o.frequency.setValueAtTime(430 * pitch, t); o.frequency.linearRampToValueAtTime(360 * pitch, t + len);
        trem.frequency.value = 13; depth.gain.value = 26 * pitch; trem.connect(depth).connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        for (const [f, k] of [[850, 1], [1750, 0.5]]) { const b = ctx.createBiquadFilter(), v = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; v.gain.value = k; o.connect(b).connect(v).connect(g); }
        g.connect(out); o.start(t); trem.start(t); o.stop(t + len); trem.stop(t + len);
      }
      const ease = (node, v, sec = 0.4) => { if (node && ctx) node.g.gain.setTargetAtTime(v, ctx.currentTime, sec); };
      function playMusic(yes) {
        wanted = yes;
        if (!yes || !on) { if (music) { music.pause(); } return; }
        if (!music) { music = new Audio(window.RedSeaMusic || '../assets/audio/score/red-sea-passage.mp3'); music.loop = true; music.volume = 0.5; }
        music.play().catch(() => {});
      }
      const api = {
        get on() { return on; }, unlock: ready,
        set(value) {
          on = !!value; settings?.enter(null, { sound: on });
          if (!on) { if (ctx) ctx.suspend(); if (music) music.pause(); } else { ready(); if (wanted) playMusic(true); }
        },
        wind(v) { if (on && ctx) { ease(wind, v * 0.22); wind.f.frequency.setTargetAtTime(320 + v * 420, ctx.currentTime, 0.6); } },
        rumble(v) { if (on) ease(rumble, v * 0.5, 0.25); },
        music: playMusic, bleat,
        rewindMusic() { if (music) try { music.currentTime = 0; } catch (_) {} },
        step(wet) { hiss(0, 0.07, wet ? 0.05 : 0.035, wet ? 900 : 1500, 0.6); },
        hop() { tone(330, 0, 0.16, 0.05, 'triangle', 240); },
        found(n = 0) { [523, 659, 784, 1047].forEach((f, i) => tone(f * (1 + n * 0.06), i * 0.075, 0.32, 0.09, 'triangle')); },
        home(n = 0) { const root = [392, 440, 523][n % 3]; [1, 1.25, 1.5, 2].forEach((k, i) => tone(root * k, i * 0.09, 0.5, 0.1, 'triangle')); tone(root * 3, 0.36, 0.6, 0.05); },
        other() { tone(300, 0, 0.13, 0.06, 'sine', -40); tone(260, 0.16, 0.18, 0.06, 'sine', -30); },
        note(f) { tone(f, 0, 0.7, 0.13, 'triangle'); tone(f * 2, 0.01, 0.5, 0.045); },
        deep() { tone(92, 0, 1.9, 0.20, 'sine', 46); tone(138, 0.5, 1.6, 0.10, 'sine', -40); },
        heave() { tone(150, 0, 0.2, 0.12, 'triangle', -50); hiss(0.02, 0.22, 0.09, 420, 0.7); },
        rolling() { for (let i = 0; i < 7; i++) hiss(i * 0.13, 0.16, 0.16 - i * 0.015, 260 - i * 12, 0.8); },
        bray() { tone(430, 0, 0.22, 0.05, 'sawtooth', -120); tone(290, 0.24, 0.34, 0.05, 'sawtooth', -90); },
        pick() { tone(587, 0, 0.12, 0.09, 'triangle'); tone(880, 0.09, 0.26, 0.09, 'triangle'); },
        splash() { hiss(0, 0.5, 0.2, 2600, 0.5); hiss(0.05, 0.7, 0.1, 900, 0.7); tone(1250, 0.03, 0.12, 0.035, 'sine', 500); tone(1650, 0.13, 0.12, 0.03, 'sine', 600); },
        shutter() { hiss(0, 0.05, 0.22, 3800, 1.2); hiss(0.1, 0.06, 0.16, 2700, 1.2); },
        arrive() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * 0.12, 0.9, 0.09, 'triangle'); tone(f / 2, i * 0.12, 0.9, 0.05); }); },
        pause(yes) { if (ctx) yes ? ctx.suspend() : on && ctx.resume(); if (music) yes ? music.pause() : wanted && on && music.play().catch(() => {}); },
        dispose() { if (music) music.pause(); if (ctx) ctx.close().catch(() => {}); }
      };
      return api;
    }
  };
})();
