/* 『탐험대 이야기』 휴의 두 장 사진첩.
 * 짐을 내려놓은 뒤 꺼낸 카메라로 애굽 집 앞과 고센 밭길에서 탐험대의 같은 물건을 한 장씩 찍고, 두 장을 겹쳐 문질러 본다.
 * 파리는 애굽 쪽 사진에만 그린다 (출 8:21–24). 아이의 조작은 재앙과 구별을 바꾸지 않고 세 친구의 사진첩에만 남는다.
 * 그림: GPT 시안 docs/시안/고센_두장사진첩/egypt.jpg, goshen.jpg (위아래를 잘라 web/assets/goshen-album/에 둔다). */
(function () {
  'use strict';
  const places = Object.freeze({egypt:'애굽 집 앞', goshen:'고센 밭길'});
  const toward = Object.freeze({egypt:'애굽 집 앞으로', goshen:'고센 밭길로'});
  const subjects = Object.freeze({bowl:'그릇', cord:'가방끈'});
  // 두 그림에서 탐험대 그릇과 가방은 같은 자리에 있다. 짚은 곳과 상관없이 물건 가운데로 맞춰 찍어 두 장이 포개지게 한다.
  const centers = Object.freeze({bowl:{x:.27,y:.75}, cord:{x:.755,y:.75}});
  const marks = Object.freeze({wing:{glyph:'✤',name:'날갯짓'}, still:{glyph:'≈',name:'고요'}});
  // 도장은 아이가 사진에서 본 것을 적는다. 날갯짓은 애굽 쪽 사진, 고요는 고센 쪽 사진에서 보인다 (출 8:22).
  const fits = Object.freeze({wing:'egypt', still:'goshen'});
  // 애굽 집 앞의 파리. 그릇 둘레와 가방 둘레에 모인다. 동작 줄이기에서도 날개와 몸통이 보이는 크기로 그린다.
  const swarm = [[.13,.70],[.27,.675],[.40,.72],[.20,.81],[.35,.80],[.62,.60],[.79,.625],[.72,.74],[.88,.70],[.56,.84]];
  const W = 768, H = 900, OUT_W = 440, OUT_H = 326;
  const other = place => place === 'egypt' ? 'goshen' : 'egypt';
  const isPlace = value => Object.hasOwn(places, value);
  const isSubject = value => Object.hasOwn(subjects, value);
  const isPicture = value => typeof value === 'string' && /^data:image\/(jpeg|webp|png);base64,/.test(value);
  const unit = value => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : .5;

  function fresh(tier, replay) {
    // 어린 단계는 애굽 집 앞에서 시작해 큰 단추 하나로 고센 밭길에 간다. 큰 단계는 짐을 내려놓은 밭길에서 시작하고 순서를 고른다.
    return {v:1, place:tier === 'young' ? 'egypt' : 'goshen', focus:null, photos:[], split:50, compared:false,
      mark:null, inking:false, stamp:null, wrong:0, replay:Boolean(replay)};
  }
  function photoOk(p) {
    return p && isPlace(p.place) && isSubject(p.id) && isPicture(p.url);
  }
  // 저장에서 읽은 사진첩을 고친다. 망가진 칸은 버리되 남은 첫 사진은 지킨다.
  function repair(album, tier) {
    if (!album || album.v !== 1 || typeof album !== 'object') return fresh(tier);
    const photos = Array.isArray(album.photos) ? album.photos.filter(photoOk).slice(0, 2) : [];
    if (photos.length === 2 && (photos[0].id !== photos[1].id || photos[0].place === photos[1].place)) photos.length = 1;
    const next = {...fresh(tier, album.replay), ...album, photos};
    if (!isPlace(next.place)) next.place = photos[0] ? other(photos[0].place) : fresh(tier).place;
    if (next.focus && !isSubject(next.focus.id)) next.focus = null;
    if (!Object.hasOwn(marks, next.mark)) next.mark = null;
    next.split = Number.isFinite(next.split) ? Math.min(100, Math.max(0, next.split)) : 50;
    if (photos.length < 2) {next.compared = false; next.stamp = null; next.inking = false;}
    if (next.stamp && (!Object.hasOwn(marks, next.stamp.kind) || fits[next.stamp.kind] !== next.stamp.place)) next.stamp = null;
    return next;
  }
  function complete(album) {
    return Boolean(album && album.photos?.length === 2 && album.stamp);
  }
  function inOrder(photos) {
    return ['egypt','goshen'].map(place => photos.find(p => p.place === place));
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function stampNode(stamp, extra) {
    const node = el('span', 'ga-stamp' + (extra ? ' ' + extra : ''), marks[stamp.kind].glyph);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', marks[stamp.kind].name + ' 도장');
    node.style.left = 100 * unit(stamp.x) + '%';
    node.style.top = 100 * unit(stamp.y) + '%';
    return node;
  }
  // 수첩·가족 카드에 끼우는 두 장. 애굽은 왼쪽, 고센은 오른쪽에 둔다.
  // 사진은 탐험대 이야기다. 말씀 곁에 놓여도 본문과 구분되게 표시하고, 사진이 보여 주는 사실의 장절을 붙인다 (규칙서 12절).
  function pair(record, {legacy=null}={}) {
    const box = el('div', 'ga-pair');
    box.append(el('p', 'ga-pair-label', '『탐험대 이야기』 휴의 사진첩 · 출 8:21–24'));
    if (legacy) {
      // 예전 수첩의 한 장은 그대로 두고 빈칸을 남긴다. 한 장을 두 장으로 복제하지 않는다.
      const empty = el('figure', 'ga-print ga-empty');
      empty.append(el('span', 'ga-hole', '빈칸'), el('figcaption', '', places.egypt));
      const kept = el('figure', 'ga-print');
      const image = el('img'); image.src = legacy; image.alt = '예전 수첩에 남은 고센 사진';
      const shot = el('div', 'ga-shot'); shot.append(image);
      kept.append(shot, el('figcaption', '', '예전 수첩 · 고센'));
      box.append(empty, kept);
      return box;
    }
    for (const p of inOrder(record.photos)) {
      const print = el('figure', 'ga-print');
      if (!p) { print.classList.add('ga-empty'); print.append(el('span', 'ga-hole', '빈칸')); box.append(print); continue; }
      const image = el('img'); image.src = p.url; image.alt = places[p.place] + '에서 찍은 ' + subjects[p.id] + ' 사진';
      image.dataset.place = p.place;
      const shot = el('div', 'ga-shot');
      shot.append(image);
      if (record.stamp?.place === p.place) shot.append(stampNode(record.stamp));
      print.append(shot, el('figcaption', '', places[p.place]));
      box.append(print);
    }
    return box;
  }
  function summary(record) {
    const first = record.photos[0];
    return subjects[first.id] + ' 두 장 · ' + places[record.stamp.place] + '에 ' + marks[record.stamp.kind].name + ' 도장';
  }

  function loadImages(sources) {
    const images = {};
    const ready = Promise.all(Object.keys(places).map(key => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { images[key] = img; resolve(); };
      img.onerror = reject;
      img.src = sources[key];
    })));
    ready.catch(() => {});
    return {images, ready};
  }

  // get: 진행 중 사진첩(저장 객체). show: 패널 열기. save: 저장(충돌이면 false). paste: 도장 뒤 수첩에 끼우기.
  function create({sources, tier, get, show, save, effect=()=>{}, travel=()=>{}, paste}) {
    const {images, ready} = loadImages(sources);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, canvas = null, live = false, lastDraw = -Infinity;

    function draw(g, place, time) {
      if (!images[place]) return false;
      g.drawImage(images[place], 0, 0, W, H);
      if (place !== 'egypt') return true;
      swarm.forEach(([x, y], i) => {
        g.save();
        g.translate((x + Math.sin(time + i * 2) * .013) * W, (y + Math.cos(time * 1.1 + i) * .011) * H);
        g.rotate(Math.sin(i * 3 + time) * .7);
        g.lineWidth = 2.4; g.strokeStyle = '#4b3e2d'; g.fillStyle = '#f8f0dd';
        for (const side of [-1, 1]) {
          g.beginPath(); g.ellipse(side * 7, -5, 8.5, 4.6, side * .6, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        g.fillStyle = '#2f2a22';
        g.beginPath(); g.ellipse(0, 1.5, 5.6, 9.5, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      });
      return true;
    }
    function clock() { return still.matches ? 0 : performance.now() / 850; }
    function animate(now=performance.now()) {
      if (!live || !canvas?.isConnected) { live = false; return; }
      const place=get().place;
      // 밭길은 정지 화면이다. 집 앞의 작은 날갯짓만 초당 최대 24회 다시 그린다.
      if (now-lastDraw>=1000/24) {
        draw(canvas.getContext('2d'),place,clock());
        lastDraw=now;
      }
      if (!still.matches && place==='egypt') frame = requestAnimationFrame(animate);
    }
    function stop() { live = false; cancelAnimationFrame(frame); canvas = null; }
    function snapshot(place, id) {
      const scene = document.createElement('canvas');
      scene.width = W; scene.height = H;
      if (!draw(scene.getContext('2d',{willReadFrequently:true}), place, clock())) return null;
      const out = document.createElement('canvas');
      out.width = OUT_W; out.height = OUT_H;
      const w = W * .61, h = w * OUT_H / OUT_W, c = centers[id];
      const x = Math.min(W - w, Math.max(0, W * c.x - w / 2)), y = Math.min(H - h, Math.max(0, H * c.y - h / 2));
      out.getContext('2d',{willReadFrequently:true}).drawImage(scene, x, y, w, h, 0, 0, OUT_W, OUT_H);
      try { return out.toDataURL('image/jpeg', .78); } catch (_) { return null; }
    }
    function button(label, run, className) {
      const node = el('button', className || '', label);
      node.type = 'button';
      node.addEventListener('click', run);
      return node;
    }
    function say(box, text) {
      const line = box.querySelector('.ga-feedback');
      if (line) line.textContent = text;
    }
    function write() { return save() !== false; }

    function camera() {
      const s = get(), first = s.photos[0], atSecond = Boolean(first) && s.place !== first.place;
      const choosing = !first && tier() !== 'young';
      const heading = first ? (atSecond ? '짝이 될 한 장' : '첫 사진을 챙겼어요') : '첫 사진';
      const lead = first
        ? (atSecond ? '첫 사진의 ' + subjects[first.id] + '을 여기서도 찾아 톡 짚어요.' : places[other(s.place)] + '에서도 같은 ' + subjects[first.id] + '을 찍어요.')
        : '사진에 담고 싶은 물건을 톡 짚어요.';
      show({title:heading, onClose:true, mount(box) {
        box.classList.add('ga-box');
        if (choosing) box.classList.add('ga-choose');
        const head = el('div', 'ga-head');
        head.append(el('span', 'ga-step', '휴의 카메라'), el('span', 'ga-counter', s.photos.length + ' / 2장'));
        box.append(head);
        if (choosing) {
          const chips = el('div', 'ga-chips');
          chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '먼저 찍을 곳');
          for (const key of Object.keys(places)) {
            const chip = button(places[key] + '부터', () => {
              if (get().photos.length) return;
              get().place = key; get().focus = null; travel(key); write(); camera();
              say(document, places[key] + '에서 먼저 찍어요.');
            });
            chip.setAttribute('aria-pressed', String(key === s.place));
            chip.dataset.place = key;
            chips.append(chip);
          }
          box.append(chips);
        }
        const figure = el('figure', 'ga-camera');
        const scene = el('div', 'ga-scene');
        scene.dataset.place = s.place;
        canvas = el('canvas');
        canvas.width = W; canvas.height = H;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', places[s.place] + '에 놓인 탐험대 그릇과 가방');
        scene.append(canvas, el('span', 'ga-location', places[s.place]));
        const spots = [];
        if (!first || atSecond) {
          for (const id of Object.keys(subjects)) {
            const spot = el('button', 'ga-spot' + (s.focus?.id === id ? ' selected' : ''));
            spot.type = 'button'; spot.dataset.id = id;
            spot.setAttribute('aria-label', subjects[id] + '에 초점 맞추기');
            spot.setAttribute('aria-pressed', String(s.focus?.id === id));
            spot.addEventListener('click', event => {
              event.stopPropagation();
              const r = scene.getBoundingClientRect();
              const point = event.detail && r.width
                ? {x:unit((event.clientX - r.left) / r.width), y:unit((event.clientY - r.top) / r.height)}
                : centers[id];
              aim(id, point, {scene, spots, reticle, box});
            });
            spots.push(spot); scene.append(spot);
          }
        }
        const reticle = el('span', 'ga-reticle');
        reticle.setAttribute('aria-hidden', 'true');
        reticle.hidden = !s.focus;
        if (s.focus) { reticle.style.left = 100 * centers[s.focus.id].x + '%'; reticle.style.top = 100 * centers[s.focus.id].y + '%'; }
        scene.append(reticle);
        scene.addEventListener('click', event => {
          if (event.target !== canvas && event.target !== scene) return;
          if (!spots.length) { say(box, lead); return; }
          // 빈 곳을 누르면 두 물건의 테두리를 한 번 더 보여 준다.
          spots.forEach(spot => { spot.classList.remove('ga-glow'); void spot.offsetWidth; spot.classList.add('ga-glow'); });
          say(box, '그릇이나 가방끈을 톡 짚어 봐요.');
        });
        const strip = el('figcaption', 'ga-strip');
        if (first) {
          const thumb = el('img', 'ga-thumb'); thumb.src = first.url;
          thumb.alt = '첫 사진 · ' + places[first.place] + '의 ' + subjects[first.id];
          strip.append(thumb);
        } else strip.append(el('small', '', '짐을 내려놓고 꺼낸 카메라'));
        const slots = el('span', 'ga-slots'); slots.setAttribute('aria-hidden', 'true');
        slots.append(el('i', first ? 'filled' : ''), el('i'));
        strip.append(slots);
        figure.append(scene, strip);
        box.append(figure);
        const feedback = el('p', 'ga-feedback', lead); feedback.setAttribute('role', 'status');
        box.append(feedback);
        const tray = el('div', 'ga-tray');
        if (first && !atSecond) {
          tray.append(button('다시 찍기', () => {
            const a = get(); a.photos = []; a.focus = null; write(); camera();
          }), button(toward[other(s.place)] + ' →', () => {
            const a = get(); a.place = other(a.place); a.focus = null; travel(a.place); write(); camera();
          }, 'primary'));
        } else {
          const shutter = button('◎ 사진 찍기', () => shoot(box), 'primary ga-shutter');
          shutter.setAttribute('aria-label', '사진 찍기');
          tray.append(shutter);
        }
        box.append(tray);
        live = true; cancelAnimationFrame(frame);
        const current=canvas; lastDraw=-Infinity;
        ready.then(() => { if (current===canvas&&canvas?.isConnected) animate(); })
          .catch(() => say(box, '그림을 열 수 없어요. 창을 다시 열어 주세요.'));
      }});
    }
    function aim(id, point, {spots, reticle, box}) {
      const s = get(), first = s.photos[0];
      if (first && first.id !== id) {
        // 두 번째 장소에서 다른 물건을 짚어도 첫 사진은 그대로다. 그 테두리만 흔들고 이 자리에서 다시 고른다.
        s.focus = null; s.wrong = (s.wrong || 0) + 1; write();
        reticle.hidden = true;
        spots.forEach(spot => {
          spot.classList.remove('selected', 'ga-nudge'); spot.setAttribute('aria-pressed', 'false');
          if (spot.dataset.id === id) { void spot.offsetWidth; spot.classList.add('ga-nudge'); }
        });
        say(box, '첫 사진은 ' + subjects[first.id] + ' 사진이에요. 여기서도 ' + subjects[first.id] + '을 톡 짚어요.');
        return;
      }
      s.focus = {id, x:Number(point.x.toFixed(3)), y:Number(point.y.toFixed(3))};
      write();
      spots.forEach(spot => {
        const on = spot.dataset.id === id;
        spot.classList.toggle('selected', on); spot.classList.remove('ga-nudge');
        spot.setAttribute('aria-pressed', String(on));
      });
      // 초점 원은 짚은 곳에서 물건 가운데로 모인다.
      reticle.hidden = false;
      reticle.classList.remove('ga-gather');
      reticle.style.left = 100 * s.focus.x + '%'; reticle.style.top = 100 * s.focus.y + '%';
      void reticle.offsetWidth;
      reticle.classList.add('ga-gather');
      reticle.style.left = 100 * centers[id].x + '%'; reticle.style.top = 100 * centers[id].y + '%';
      say(box, subjects[id] + '에 초점을 맞췄어요. 사진 찍기를 눌러요.');
      effect('find');
    }
    function shoot(box) {
      const s = get();
      if (!s.focus) { say(box, '찍고 싶은 물건을 먼저 톡 짚어요.'); box.querySelectorAll('.ga-spot').forEach(spot => {spot.classList.remove('ga-glow'); void spot.offsetWidth; spot.classList.add('ga-glow');}); return; }
      if (!images[s.place]) { say(box, '휴의 카메라가 준비되면 다시 눌러요.'); return; }
      const url = snapshot(s.place, s.focus.id);
      if (!url) { say(box, '이 창에서는 사진을 수첩에 담을 수 없어요. 게임을 다시 열어 주세요.'); return; }
      s.photos.push({place:s.place, id:s.focus.id, x:s.focus.x, y:s.focus.y, url});
      s.focus = null;
      effect('shutter');
      if (!write()) return;
      stop();
      if (s.photos.length === 2) compare(); else camera();
      document.querySelector('.ga-camera,.ga-album')?.classList.add('ga-flash');
    }

    let view = null;
    function compare() {
      const s = get(), [egypt, goshen] = inOrder(s.photos);
      show({title:'겹쳐 보는 두 장', onClose:true, mount(box) {
        box.classList.add('ga-box');
        const head = el('div', 'ga-head');
        head.append(el('span', 'ga-step', subjects[egypt.id] + ' 두 장'), el('span', 'ga-counter', '2 / 2장'));
        const album = el('div', 'ga-album');
        const photos = el('div', 'ga-photos');
        photos.style.setProperty('--split', s.split + '%');
        const under = el('img'); under.src = goshen.url; under.alt = '고센 밭길에서 찍은 ' + subjects[goshen.id] + ' 사진';
        const top = el('img', 'ga-top'); top.src = egypt.url; top.alt = '애굽 집 앞에서 찍은 ' + subjects[egypt.id] + ' 사진';
        const divider = el('span', 'ga-divider'); divider.setAttribute('aria-hidden', 'true');
        const slide = el('input', 'ga-slide');
        Object.assign(slide, {type:'range', min:'0', max:'100', step:'1', value:String(s.split)});
        slide.setAttribute('aria-label', '두 사진을 좌우로 문질러 비교하기');
        photos.append(under, top, divider, slide);
        const labels = el('div', 'ga-labels');
        labels.append(el('span', '', places.egypt), el('span', '', places.goshen));
        album.append(photos, labels);
        const feedback = el('p', 'ga-feedback'); feedback.setAttribute('role', 'status');
        const controls = el('div', 'ga-controls');
        box.append(head, album, feedback, controls);
        let shown = null, layer = null;
        function side(x) { return 100 * unit(x) < s.split ? 'egypt' : 'goshen'; }
        function slid() {
          photos.style.setProperty('--split', s.split + '%');
          slide.value = String(s.split);
          slide.setAttribute('aria-valuetext', '애굽 집 앞 사진 ' + s.split + '퍼센트');
          if (shown) shown.hidden = side(s.stamp.x) !== s.stamp.place;
        }
        // 사진은 그대로 두고 아래 단추와 도장 자리만 고친다. 문지르는 손가락이 끊기지 않는다.
        function refresh(message) {
          slid();
          shown?.remove(); shown = null;
          if (s.stamp) { shown = stampNode(s.stamp); shown.hidden = side(s.stamp.x) !== s.stamp.place; photos.append(shown); }
          layer?.remove(); layer = null;
          if (s.inking && s.mark) {
            layer = button('', event => {
              const r = layer.getBoundingClientRect();
              const point = event.detail && r.width
                ? {x:unit((event.clientX - r.left) / r.width), y:unit((event.clientY - r.top) / r.height)}
                : {x:s.split > 50 ? .3 : .7, y:.6};
              ink(side(point.x), point);
            }, 'ga-ink');
            layer.setAttribute('aria-label', '이 자리에 ' + marks[s.mark].name + ' 도장 찍기');
            photos.append(layer);
          }
          feedback.textContent = message || (s.inking ? '도장을 찍을 자리를 사진에서 콕 짚어요.'
            : s.stamp ? places[s.stamp.place] + '에 ' + marks[s.stamp.kind].name + ' 도장을 찍었어요.'
            : s.compared ? '두 장에서 다른 곳을 찾았나요? 본 것과 맞는 도장을 골라, 그 모습이 보인 사진에 콕 찍어요.'
            : '손가락으로 사진을 좌우로 문질러 봐요.');
          controls.replaceChildren();
          if (s.compared) {
            const stickers = el('div', 'ga-stickers');
            stickers.setAttribute('role', 'group'); stickers.setAttribute('aria-label', '관찰 도장');
            for (const kind of Object.keys(marks)) {
              const sticker = button(marks[kind].glyph + ' ' + marks[kind].name, () => {
                s.mark = kind; s.inking = true; write(); refresh();
              });
              sticker.dataset.mark = kind;
              sticker.setAttribute('aria-pressed', String(s.mark === kind));
              stickers.append(sticker);
            }
            controls.append(stickers);
          }
          const tray = el('div', 'ga-tray');
          if (!s.compared) {
            tray.append(button('반대쪽 보기 ↔', () => {
              s.split = s.split >= 50 ? 0 : 100; s.compared = true; write(); refresh();
            }));
          } else if (s.mark && s.inking) {
            // 사진을 짚기 어려우면 장소 단추로도 찍을 수 있다.
            tray.append(button('애굽 사진에 콕', () => ink('egypt', {x:.5, y:.56})),
              button('고센 사진에 콕', () => ink('goshen', {x:.5, y:.56})));
          }
          if (tray.childElementCount) controls.append(tray);
          if (s.stamp && !s.inking) {
            controls.append(button('수첩에 끼우기', () => {
              if (!complete(get())) return;
              stop(); view = null; paste();
            }, 'primary ga-wide'));
          }
        }
        slide.addEventListener('input', () => {
          s.split = Number(slide.value);
          slid();
          if (!s.compared && Math.abs(s.split - 50) >= 8) { s.compared = true; write(); refresh(); }
        });
        slide.addEventListener('change', () => write());
        view = {refresh};
        refresh();
      }});
    }
    function ink(place, point) {
      const s = get();
      if (!s.mark || !view) return;
      if (fits[s.mark] !== place) {
        // 도장은 남기지 않고, 같은 사진첩에서 다시 문질러 보고 찍게 한다.
        // 도장을 고르면 짚기 판이 사진을 덮어 손가락으로 문지를 수 없다. 그래서 맞지 않는 사진을 짚으면 사진을 대신 밀어 준다:
        // 처음에는 두 장이 반씩 보이게, 두 번째부터는 고른 도장의 모습이 보이는 사진이 다 보이게.
        // (12-17 아이 흉내 7판: '반대쪽 보기'로 고센 사진만 보이는 채 날갯짓을 골라, 덮인 사진의 같은 곳만 계속 짚었다.)
        s.inkMiss = (s.inkMiss || 0) + 1;
        s.split = s.inkMiss < 2 ? 50 : fits[s.mark] === 'egypt' ? 100 : 0;
        s.inking = true; write();
        view.refresh(place === 'goshen'
          ? '고센 밭길 사진에서 날갯짓이 보였나요? 사진을 다시 문질러 봐요.'
          : '애굽 집 앞 사진도 고요했나요? 사진을 다시 문질러 봐요.');
        return;
      }
      s.stamp = {kind:s.mark, place, x:Number(unit(point.x).toFixed(3)), y:Number(unit(point.y).toFixed(3))};
      s.inking = false;
      // 장소 단추로 찍으면 그 사진이 다 보이게 민다.
      if ((place === 'egypt') !== (100 * s.stamp.x < s.split)) s.split = place === 'egypt' ? 100 : 0;
      effect('find');
      if (!write()) return;
      view.refresh();
    }
    function open() {
      stop();
      const s = get();
      if (s.photos.length < 2) camera(); else compare();
    }
    return {open, stop};
  }

  window.GoshenAlbum = Object.freeze({create, fresh, repair, complete, pair, summary, places, subjects, marks});
})();
