// 홍해 한 구간을 자동으로 놀며 한 장면씩 그려 영상과 사진으로 남긴다.
// 시계, 난수, 소리를 모두 가짜 시계에 맞추므로 느린 컴퓨터에서도 매번 같은 놀이가 매끄러운 영상이 된다.
// 이 영상은 기기의 실제 속도를 보여 주지 않는다. 속도는 따로 잰다.
//   node tools/film/red-sea.js shots <폴더> <때,때,...>     예: cover beach:9 open:4 cross:20 song:2.5 heave:push shore end:3
//   node tools/film/red-sea.js film <폴더> <조각번호>/<조각수>  그림(jpg)을 폴더에 쓴다. 조각 0에서는 소리(wav)도 만든다
// 환경 변수: URL(기본 http://127.0.0.1:8899/web/red-sea/index.html) SIZE=432x768 DPR=1.25 WHO=choeon FPS=30 LAZY=1(새 놀이를 지나침) TOTAL=전체 장 수(film의 앞 단계가 알려 준다) START·COUNT=그 장면만
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');

function virtualClock({ fps }) { // 놀이 화면 안에서 먼저 실행된다
  const V = window.FILM = { now: 0, skip: true, frames: [], timers: [], id: 1, fps, step: 0 }, real = { raf: requestAnimationFrame.bind(window) };
  let seed = 20261223; const dice = Math.random, fixed = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; Math.random = fixed;
  const aside = f => { Math.random = dice; try { return f(); } finally { Math.random = fixed; } }; // 그리기가 난수를 써도 놀이의 차례는 바뀌지 않는다
  performance.now = () => V.now; window.RedSeaFull = true;
  window.requestAnimationFrame = f => { V.frames.push([V.id, f]); return V.id++; }; window.cancelAnimationFrame = id => { V.frames = V.frames.filter(o => o[0] !== id); };
  const wait = window.setTimeout.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => { if (!V.run) return wait(f, ms, ...a); V.timers.push({ id: V.id, at: V.now + (+ms || 0), f, a }); return V.id++; };
  const clear = window.clearTimeout.bind(window); window.clearTimeout = id => { V.timers = V.timers.filter(o => o.id !== id); clear(id); };
  // 소리: 미리 정한 길이의 녹음판에 가짜 시계의 시각으로 적어 두었다가 마지막에 한꺼번에 굽는다
  V.audio = null; const Off = window.OfflineAudioContext;
  window.AudioContext = window.webkitAudioContext = function () {
    const c = new Off(2, 44100 * 130, 44100); Object.defineProperty(c, 'currentTime', { get: () => V.now / 1000 }); Object.defineProperty(c, 'state', { get: () => 'running' }); c.resume = c.suspend = c.close = () => Promise.resolve();
    for (const k of ['createOscillator', 'createBufferSource']) { const make = c[k].bind(c); c[k] = () => { const n = make(), start = n.start.bind(n); n.start = (w, ...a) => start(w === undefined ? V.now / 1000 : w, ...a); return n; }; }
    V.audio = c; return c;
  };
  V.music = []; window.Audio = function (src) { return { src, volume: 1, loop: false, currentTime: 0, play() { V.music.push([V.now / 1000, 1, this.volume, this.currentTime]); return Promise.resolve(); }, pause() { V.music.push([V.now / 1000, 0]); } }; };
  let world = null; Object.defineProperty(window, 'RedSeaWorld', { configurable: true, get: () => world, set(v) { const make = v.create; v.create = (...a) => { const w = make(...a), draw = w.render, shot = w.photo; w.render = () => { if (!V.skip) aside(draw); }; w.photo = (...b) => aside(() => shot(...b)); return V.world = w; }; world = v; } });

  /* 로봇: 처음 해 보는 아이처럼 양을 데려다주고, 물벽을 만지고, 새 놀이를 한다 */
  const R = { down: false, x: 0, y: 0, wall: 0, back: 0 };
  function send(type, x, y) { const c = document.getElementById('rw-view'); c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true, cancelable: true })); }
  function push(x, y, power = 1) { const l = Math.hypot(x, y) || 1, ox = innerWidth / 2, oy = innerHeight * 0.8, tx = x / l * 46 * power, ty = -y / l * 46 * power; R.x += (tx - R.x) * 0.35; R.y += (ty - R.y) * 0.35; if (!R.down) { R.down = true; R.x = R.y = 0; send('pointerdown', ox, oy); } send('pointermove', ox + R.x, oy + R.y); }
  function lift() { if (R.down) { R.down = false; send('pointerup', innerWidth / 2 + R.x, innerHeight * 0.8 + R.y); } }
  function toward(s, g, slow = 0.9) { const x = g.x - s.x, y = g.d - s.d, l = Math.hypot(x, y); push(x, y, Math.max(0.32, Math.min(1, l / slow))); return l; }
  function robot(s, dt) {
    R.since = R.phase === s.phase ? R.since + dt : 0; R.phase = s.phase;
    if (s.phase === 'cover') { if (R.since > 3.4) document.querySelector('.rw-friends [data-friend=' + V.who + ']').click(); return; }
    if (s.phase === 'beach') {
      if (R.since < 1.1) return;
      const l = s.lambs.find(o => o.state === 'follow'), f = l && s.families.find(o => o.ribbon === l.ribbon), g = f ? { x: f.x, d: f.d - 1.2 } : s.lambs.filter(o => o.state !== 'home').sort((a, b) => Math.hypot(a.x - s.x, a.d - s.d) - Math.hypot(b.x - s.x, b.d - s.d))[0];
      if (!g) return lift(); let x = g.x - s.x, y = g.d - s.d; if (g.way === 'hide' && s.d < -4.6 && Math.abs(s.x + 1.95) < 1.5 && Math.abs(y) > 0.3) { x = s.x > -1.95 ? 1 : -1; y = 0.8; } return push(x, y);
    }
    if (s.phase !== 'cross') return lift();
    const o = s.song, h = s.heave;
    if (s.d > 9 && s.d < 15.5 && !s.seen.includes('wall') && R.wall < 3) { R.wall += dt; return push(1.0, 0.75); }
    if (!V.lazy && o.state !== 'done' && s.d > 18.6 && s.d < 27) { if (o.state === 'play' || o.at > 0) toward(s, o.shells[o.order[Math.min(2, o.at)]], 1.1); else if (Math.hypot(s.x - o.shells[1].x, s.d - 20) > 0.4) toward(s, { x: o.shells[1].x, d: 20 }, 1); else lift(); return; }
    if (!V.lazy && o.state === 'done') { R.watch = (R.watch || 0) + dt; if (R.watch < 3.5) return lift(); }
    if (!V.lazy && h.state !== 'done' && h.state !== 'left' && h.state !== 'none' && s.d > 27 && s.d < 40) { if (h.state === 'push' || h.state === 'roll') return push(0, 1); if (Math.hypot(h.x - s.x, h.d - 1.55 - s.d) > 0.3) return toward(s, { x: h.x, d: h.d - 1.55 }, 1); return lift(); }
    if (!V.lazy && s.d > 38 && s.d < 45 && !s.seen.includes('wave') && s.pal.d > s.d - 1.5) return toward(s, { x: s.pal.x * 0.75, d: s.pal.d + 0.6 }, 1);
    if (h.state === 'done') { R.rest = (R.rest || 0) + dt; if (R.rest < 2.2) return lift(); }
    if (s.d > 46) R.turn = true; if (!V.lazy && R.turn && !s.seen.includes('back')) return push(0, -1);
    if (s.seen.includes('back')) { R.back += dt; if (R.back < 2.2) return lift(); }
    push(-s.x * 0.35, 2);
  }
  V.go = n => { // n칸 앞으로 간다
    let s = null; if (!V.run) { V.run = true; seed = 20261223; } // 모델을 읽는 차례와 상관없이 같은 놀이
    for (let i = 0; i < n; i++) {
      V.now += 1000 / fps; V.step++; const due = V.timers.filter(o => o.at <= V.now).sort((a, b) => a.at - b.at); V.timers = V.timers.filter(o => o.at > V.now); due.forEach(o => o.f(...o.a));
      const list = V.frames; V.frames = []; list.forEach(o => o[1](V.now)); s = RedSeaRun.peek(); s.song = s.song || { state: 'done', shells: [] }; s.heave = s.heave || { state: 'none' }; robot(s, 1 / fps); // 옛 판에는 새 놀이가 없다
      for (const a of document.getAnimations()) { if (a.film === undefined) { a.film = V.now; a.pause(); } const e = a.effect.getComputedTiming(); if (V.now - a.film >= e.endTime) { try { a.finish(); } catch (_) { a.currentTime = V.now - a.film; } } else a.currentTime = V.now - a.film; }
    }
    return { ...s, step: V.step, now: V.now, since: R.since };
  };
  V.shown = () => new Promise(done => real.raf(() => real.raf(done)));
  V.wav = async () => {
    const c = V.audio; if (!c) return null; const end = V.now / 1000 + 0.2;
    if (V.music.length) { const bytes = await (await fetch(V.musicUrl)).arrayBuffer(), buffer = await c.decodeAudioData(bytes); let from = null; for (const [at, on, vol] of [...V.music, [end, 0]]) { if (on && from === null) { from = [at, vol]; } else if (!on && from) { const n = c.createBufferSource(), g = c.createGain(); n.buffer = buffer; n.loop = true; g.gain.value = from[1]; n.connect(g).connect(c.destination); n.start(from[0], 0); n.stop(at); from = null; } } }
    const out = await c.startRendering(), len = Math.min(out.length, Math.ceil(end * 44100)), data = new Int16Array(len * 2), a = out.getChannelData(0), b = out.getChannelData(1); for (let i = 0; i < len; i++) { data[i * 2] = Math.max(-1, Math.min(1, a[i])) * 32767; data[i * 2 + 1] = Math.max(-1, Math.min(1, b[i])) * 32767; }
    let s = ''; const u = new Uint8Array(data.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
  };
}

(async () => {
  const [, , mode, out, arg] = process.argv, fps = +(process.env.FPS || 30), [w, h] = (process.env.SIZE || '432x768').split('x').map(Number), dpr = +(process.env.DPR || 1.25), url = process.env.URL || 'http://127.0.0.1:8899/web/red-sea/index.html';
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, locale: 'ko-KR' })).newPage();
  page.on('pageerror', e => console.log('오류', e.message, (e.stack || '').split('\n')[1])); await page.addInitScript(virtualClock, { fps }); await page.goto(url);
  for (let i = 0; i < 240 && !await page.evaluate(() => !!window.RedSeaRun); i++) await new Promise(r => setTimeout(r, 250));
  await page.evaluate(([who, lazy, music]) => { FILM.who = who; FILM.lazy = lazy; FILM.musicUrl = music; }, [process.env.WHO || 'choeon', !!process.env.LAZY, new URL('../assets/audio/score/red-sea-passage.mp3', url).href]);
  const grab = async name => { await page.evaluate(() => FILM.shown()); await page.screenshot({ path: path.join(out, name), type: name.endsWith('png') ? 'png' : 'jpeg', ...(name.endsWith('png') ? {} : { quality: 93 }) }); };
  const LIMIT = 125 * fps; let s = null;
  if (mode === 'shots') {
    const want = arg.split(',').map(k => { const [a, b] = k.split(':'); return { k, a, b }; }); let song = 0, from = 0;
    while (want.length) {
      await page.evaluate(() => { FILM.skip = true; }); s = await page.evaluate(() => FILM.go(1)); if (s.song.state === 'done' && !song) song = s.now;
      const hit = want.findIndex(o => o.a === 'song' ? song && s.now - song >= (+o.b || 1.8) * 1000 : o.a === 'heave' ? s.heave.state === (o.b || 'push') && ++from % 12 === 0 : o.a === s.phase && (!o.b || (o.a === 'cross' ? s.d >= +o.b : s.since >= +o.b)));
      if (hit >= 0) { const [o] = want.splice(hit, 1); await page.evaluate(() => { FILM.skip = false; FILM.go(1); }); await grab(o.k.replace(':', '_') + '.png'); if (o.a === 'end') for (const [i, src] of (await page.evaluate(() => [...document.querySelectorAll('.rw-found div')].map(e => (e.style.backgroundImage.match(/base64,([^"')]+)/) || [])[1]))).entries()) if (src) fs.writeFileSync(path.join(out, 'album_' + i + '.jpg'), Buffer.from(src, 'base64')); console.log(o.k, '시각', (s.now / 1000).toFixed(1), 'd', s.d.toFixed(1), '그리기', s.calls, '세모', s.triangles, '조개', s.song.state, '돌', s.heave.state); }
      if (s.step > LIMIT) { console.log('못 찾음', want.map(o => o.k).join(' '), JSON.stringify({ phase: s.phase, d: s.d, song: s.song, heave: s.heave })); break; }
    }
  } else {
    // 길이를 모르므로 조각마다 끝까지 셈하되 자기 몫만 그린다. 몫은 번갈아가 아니라 이어진 덩어리로 나눈다.
    const [part, parts] = arg.split('/').map(Number), marks = {}, spins = {}; let view = null; const probe = +(process.env.TOTAL || 0); if (!probe) { // 길이만 재고 소리를 굽는다
      for (;;) { s = await page.evaluate(() => FILM.go(1)); if (!marks[s.phase]) marks[s.phase] = +(s.now / 1000).toFixed(2); if (s.view) { if (view) { const v = Math.acos(Math.min(1, view.reduce((n, x, i) => n + x * s.view[i], 0))) * 180 / Math.PI * fps; if (v > (spins[s.phase]?.[0] || 0)) spins[s.phase] = [Math.round(v), +(s.now / 1000).toFixed(2)]; } view = s.view; } for (const k of s.seen) if (!marks['본 것 ' + k]) marks['본 것 ' + k] = +(s.now / 1000).toFixed(2); if (s.lambs.some(l => l.state === 'home') && !marks['첫 양']) marks['첫 양'] = +(s.now / 1000).toFixed(2); if (s.phase === 'end' && s.since > 5 || s.step > LIMIT) break; }
      const wav = await page.evaluate(() => FILM.wav()); if (wav) fs.writeFileSync(path.join(out, 'sound.s16le'), Buffer.from(wav, 'base64')); console.log(JSON.stringify({ total: s.step, seconds: s.now / 1000, marks, '화면이 도는 빠르기(도/초, 때)': spins, friend: s.friend })); await browser.close(); return;
    }
    const a = +(process.env.START || Math.floor(probe * part / parts)), b = process.env.START ? a + +(process.env.COUNT || 1) : Math.floor(probe * (part + 1) / parts); if (a) await page.evaluate(n => FILM.go(n), a);
    await page.evaluate(() => { FILM.skip = false; });
    for (let i = a; i < b; i++) { await page.evaluate(() => FILM.go(1)); await grab(String(i).padStart(5, '0') + '.jpg'); }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
