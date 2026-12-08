/* 터치 시안의 기록은 본편과 독립된 한 키에 저장한다. */
'use strict';
const $ = (selector) => document.querySelector(selector);
const storageKey = 'onyou.review.two-photo-album.v1';
const places = { egypt: '애굽 집 앞', goshen: '고센 밭길' };
const subjects = { bowl: '그릇', cord: '가방끈' };
const glyphs = { wing: '✤', still: '≈' };
const marks = { wing: '날갯짓', still: '고요' };
const other = (place) => (place === 'egypt' ? 'goshen' : 'egypt');
const fresh = () => ({
  phase: 'camera',
  place: 'egypt',
  focus: null,
  photos: [],
  split: 50,
  compared: false,
  stamp: null,
  mark: 'wing',
});
let data = { tier: 'young', sound: false, books: {} };
try {
  const value = JSON.parse(localStorage.getItem(storageKey));
  if (value?.books && ['young', 'middle', 'older'].includes(value.tier))
    data = value;
} catch {}
function book() {
  const b = (data.books[data.tier] ??= {
    run: fresh(),
    pages: {},
    active: null,
  });
  b.pages ??= {};
  if (b.record) {
    b.active = b.record.photos[0].id;
    b.pages[b.active] = b.record;
    delete b.record;
  }
  return b;
}
const run = () => book().run;
function write() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    $('#warning').hidden = true;
  } catch {
    $('#warning').hidden = false;
    $('#warning').textContent =
      '이 기기에 저장할 공간이 부족해요. 창을 닫기 전에 사진을 확인해요.';
  }
}
const button = (act, label, cls = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  act +
  '">' +
  label +
  '</button>';
function feedback(text) {
  const line = $('#feedback');
  if (line) line.textContent = text;
}
let audio;
function clickSound() {
  if (!data.sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.connect(g);
    g.connect(audio.destination);
    o.frequency.setValueAtTime(390, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(235, audio.currentTime + 0.07);
    g.gain.value = 0.045;
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.075);
    o.start();
    o.stop(audio.currentTime + 0.08);
  } catch {}
}
const images = {};
const ready = Promise.all(
  Object.keys(places).map(async (key) => {
    const img = new Image();
    img.src = key + '.jpg';
    await img.decode();
    images[key] = img;
  }),
);
const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
function sceneDraw(canvas) {
  if (!canvas || !images[run().place]) return;
  const g = canvas.getContext('2d'),
    page = run(),
    w = canvas.width,
    h = canvas.height;
  g.drawImage(images[page.place], 0, 72, 768, 900, 0, 0, w, h);
  if (page.place !== 'egypt') return;
  const time = stillMotion.matches ? 0 : performance.now() / 850;
  // 날개와 몸통은 무음·동작 줄이기에서도 읽히는 크기로 남긴다.
  [
    [0.14, 0.67],
    [0.31, 0.68],
    [0.39, 0.74],
    [0.64, 0.6],
    [0.8, 0.64],
    [0.74, 0.75],
  ].forEach(([x, y], i) => {
    g.save();
    g.translate(
      (x + Math.sin(time + i * 2) * 0.014) * w,
      (y + Math.cos(time * 1.1 + i) * 0.012) * h,
    );
    g.rotate(Math.sin(i * 3 + time) * 0.7);
    g.fillStyle = '#f7edd9';
    g.strokeStyle = '#514432';
    g.lineWidth = 2;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * 4, -3, 5, 2.8, side * 0.6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#342e25';
    g.beginPath();
    g.ellipse(0, 1, 3.4, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
}
function animate() {
  const canvas = $('#view');
  if (!canvas) return;
  sceneDraw(canvas);
  if (!stillMotion.matches) frame = requestAnimationFrame(animate);
}
function snapshot() {
  const source = $('#view');
  sceneDraw(source);
  const out = document.createElement('canvas');
  out.width = 440;
  out.height = 326;
  const w = source.width * 0.61,
    h = (w * out.height) / out.width;
  const x = Math.min(
    source.width - w,
    Math.max(0, source.width * run().focus.x - w / 2),
  );
  const y = Math.min(
    source.height - h,
    Math.max(0, source.height * run().focus.y - h / 2),
  );
  out
    .getContext('2d')
    .drawImage(source, x, y, w, h, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.76);
}
function position(evt, el) {
  const r = el.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (evt.clientX - r.x) / r.width)),
    y: Math.min(1, Math.max(0, (evt.clientY - r.y) / r.height)),
  };
}
function setFocus(id, point) {
  const s = run();
  if (s.photos.length && s.photos[0].id !== id) {
    s.focus = null;
    render();
    const wrong = $('.spot[data-id="' + id + '"]');
    wrong.classList.add('bounce');
    feedback(
      '첫 사진의 ' + subjects[s.photos[0].id] + '에 테두리를 맞춰 봐요.',
    );
    write();
    return;
  }
  s.focus = { id, ...point };
  write();
  render();
  feedback(subjects[id] + '에 초점을 맞췄어요.');
  clickSound();
}
function camera() {
  const s = run(),
    first = s.photos[0],
    atSecond = first && s.place !== first.place;
  const spots = Object.keys(subjects)
    .map(
      (id) =>
        '<button class="spot ' +
        (s.focus?.id === id ? 'selected' : '') +
        '" data-id="' +
        id +
        '" aria-label="' +
        subjects[id] +
        '에 초점 맞추기"></button>',
    )
    .join('');
  const targeting = s.focus
    ? '<span class="reticle" style="left:' +
      s.focus.x * 100 +
      '%;top:' +
      s.focus.y * 100 +
      '%"></span>'
    : '';
  const heading = first
    ? atSecond
      ? '짝이 될 한 장'
      : '첫 사진을 챙겼어요'
    : '첫 사진';
  const hasChoice = !first && data.tier !== 'young';
  const lead = first
    ? atSecond
      ? '첫 사진과 같은 물건을 찾아요.'
      : places[other(s.place)] + '에서도 찾아볼까요?'
    : '사진에 담고 싶은 물건을 톡.';
  $('#play').innerHTML =
    '<div class="page-head"><strong>' +
    heading +
    '</strong><span class="counter">' +
    s.photos.length +
    ' / 2장</span></div>' +
    (hasChoice
      ? '<div class="chips">' +
        Object.keys(places)
          .map(
            (key) =>
              '<button data-place="' +
              key +
              '" aria-pressed="' +
              String(key === s.place) +
              '">' +
              places[key] +
              '부터</button>',
          )
          .join('') +
        '</div>'
      : '') +
    '<figure class="camera"><div class="scene"><canvas id="view" width="576" height="675" aria-label="' +
    places[s.place] +
    '의 탐험대 그릇과 가방끈"></canvas><span class="location">' +
    places[s.place] +
    '</span>' +
    (!first || atSecond ? spots + targeting : '') +
    '</div>' +
    '<figcaption class="strip">' +
    (first
      ? '<img class="thumb" alt="첫 사진" src="' + first.url + '">'
      : '<small>짐을 내리고 꺼낸 카메라</small>') +
    '<span class="slots" aria-hidden="true"><i class="' +
    (first ? 'filled' : '') +
    '"></i><i></i></span></figcaption></figure>' +
    '<p id="feedback" role="status">' +
    lead +
    '</p><div class="tray">' +
    (first && !atSecond
      ? button('retake', '다시 찍기') +
        button('cross', places[other(s.place)] + '로 →', 'primary')
      : button('shutter', '<b>◎</b> 사진 찍기', 'primary')) +
    '</div>';
  ready
    .then(() => {
      if ($('#view')) {
        cancelAnimationFrame(frame);
        animate();
      }
    })
    .catch(() => feedback('그림을 열 수 없어요. 페이지를 다시 열어 주세요.'));
}
function aligned(photos) {
  return ['egypt', 'goshen'].map((place) =>
    photos.find((p) => p.place === place),
  );
}
function pair(record) {
  return (
    '<div class="pair">' +
    aligned(record.photos)
      .map(
        (p) =>
          '<figure class="print"><img alt="' +
          places[p.place] +
          '에서 찍은 ' +
          subjects[p.id] +
          '" src="' +
          p.url +
          '">' +
          (record.stamp?.place === p.place
            ? '<span class="stamp print-stamp" style="left:' +
              100 * (record.stamp.x ?? 0.7) +
              '%;top:' +
              100 * (record.stamp.y ?? 0.6) +
              '%" aria-label="' +
              marks[record.stamp.kind] +
              ' 도장">' +
              glyphs[record.stamp.kind] +
              '</span>'
            : '') +
          '<figcaption>' +
          places[p.place] +
          '</figcaption></figure>',
      )
      .join('') +
    '</div>'
  );
}
function compare() {
  const s = run(),
    [egypt, goshen] = aligned(s.photos);
  $('#play').innerHTML =
    '<div class="page-head"><strong>겹쳐 보는 두 장</strong><span class="counter">2 / 2장</span></div>' +
    '<div class="album"><div class="photos" style="--split:' +
    s.split +
    '%"><img src="' +
    goshen.url +
    '" alt="고센에서 찍은 ' +
    subjects[goshen.id] +
    '"><img class="photo-top" src="' +
    egypt.url +
    '" alt="애굽에서 찍은 ' +
    subjects[egypt.id] +
    '"><span class="divider"></span>' +
    '<input type="range" id="slide" aria-label="사진을 좌우로 문질러 비교" min="0" max="100" value="' +
    s.split +
    '"></div><div class="place-labels"><span>애굽 집 앞</span><span>고센 밭길</span></div></div>' +
    '<p id="feedback" role="status">' +
    (s.inking
      ? '도장을 남길 자리를 사진에서 콕 짚어요.'
      : s.compared
        ? '도장을 골라 사진 위에 콕 찍어요.'
        : '손가락으로 사진을 좌우로 밀어요.') +
    '</p>' +
    (s.compared
      ? '<div class="stickers">' +
        Object.keys(marks)
          .map(
            (k) =>
              '<button data-mark="' +
              k +
              '" aria-pressed="' +
              String(s.mark === k) +
              '">' +
              glyphs[k] +
              ' ' +
              marks[k] +
              '</button>',
          )
          .join('') +
        '</div>'
      : '') +
    '<div class="tray">' +
    (s.compared
      ? button('place-egypt', '애굽에 콕') + button('place-goshen', '고센에 콕')
      : button('flip', '반대쪽 보기 ↔')) +
    '</div>' +
    (s.stamp
      ? '<p class="post">' +
        places[s.stamp.place] +
        '에 ' +
        marks[s.stamp.kind] +
        ' 도장을 찍었어요.</p>' +
        button('paste', '수첩에 끼우기', 'primary replay')
      : '');
  const slide = $('#slide');
  slide.oninput = () => {
    s.split = Number(slide.value);
    $('.photos').style.setProperty('--split', s.split + '%');
    if (Math.abs(s.split - 50) >= 8) s.compared = true;
    write();
  };
  slide.onchange = () => {
    render();
    $('#slide')?.focus({ preventScroll: true });
  };
  if (s.inking) {
    const layer = document.createElement('button');
    layer.className = 'ink-layer';
    layer.setAttribute('aria-label', '이 자리에 관찰 도장 찍기');
    layer.onclick = (evt) => {
      const point = evt.detail ? position(evt, layer) : { x: 0.5, y: 0.6 };
      s.stamp = {
        kind: s.mark,
        place: point.x * 100 < s.split ? 'egypt' : 'goshen',
        ...point,
      };
      s.inking = false;
      clickSound();
      write();
      render();
    };
    $('.photos').append(layer);
  }
  if (s.stamp) {
    const stamp = document.createElement('span');
    stamp.className = 'stamp';
    stamp.textContent = glyphs[s.stamp.kind];
    const x = s.stamp.x ?? (s.stamp.place === 'egypt' ? 0.22 : 0.78),
      y = s.stamp.y ?? 0.75;
    stamp.style.left = 100 * x + '%';
    stamp.style.top = 100 * y + '%';
    const visible = () =>
      (stamp.hidden =
        s.stamp.place !== (x * 100 < s.split ? 'egypt' : 'goshen'));
    visible();
    slide.addEventListener('input', visible);
    $('.photos').append(stamp);
  }
}
function scripture() {
  const s = run();
  $('#play').innerHTML =
    '<h2>온우의 말씀 수첩</h2>' +
    pair(s) +
    '<p class="note">출애굽기 8:22–24<br>두 장소에서 살핀 모습을 말씀과 함께 보아요.</p>' +
    (data.tier === 'older'
      ? '<p id="feedback" role="status">두 땅의 차이를 말한 구절을 사진에 붙일까요?</p><div class="chips">' +
        button('ref22', '출 8:22') +
        button('ref32', '출 8:32') +
        '</div>'
      : '') +
    button(
      'keep',
      data.tier === 'older' ? '사진만 기록하기' : '가족 카드에 담기',
      'primary replay',
    );
}
function family() {
  const b = book(),
    r = b.pages[b.active];
  $('#play').innerHTML =
    '<div class="page-head"><strong>나의 고센 가족 카드</strong><span class="counter">출 8:22</span></div>' +
    pair(r) +
    '<div class="family"><p><b>' +
    subjects[r.photos[0].id] +
    ' 두 장</b> · ' +
    places[r.stamp.place] +
    '에 ' +
    marks[r.stamp.kind] +
    ' 도장</p>' +
    '<p>이스라엘 백성이 살던 고센 땅에는 파리 떼가 없었어요.</p>' +
    (r.ref ? '<p>내가 붙인 말씀 · 출 ' + r.ref + '</p>' : '') +
    '<p class="post">고센 도감 1개 · 부속 조각 1개</p></div>' +
    (Object.keys(b.pages).length > 1
      ? '<div class="chips">' +
        Object.keys(b.pages)
          .map(
            (id) =>
              '<button data-page="' +
              id +
              '" aria-pressed="' +
              String(id === b.active) +
              '">' +
              subjects[id] +
              ' 펼치기</button>',
          )
          .join('') +
        '</div>'
      : '') +
    button('next', '다섯째 재앙으로 →', 'primary replay') +
    button('again', '다른 사진 찍기', 'replay');
}
function nextScene() {
  $('#play').innerHTML =
    '<div class="note"><small>다섯째 재앙 · 출 9:1–7</small><h2>두 목장의 기록</h2><p>언덕에서 두 목장이 어떻게 다른지 살펴요.</p></div>' +
    button('record', '내 고센 가족 카드', 'replay');
}
function replace() {
  $('#play').innerHTML =
    '<h2>같은 물건을 또 찍었어요</h2>' +
    pair(run()) +
    '<p>이 물건의 어느 사진을 수첩에 끼울까요?</p><div class="tray">' +
    button('original', '지난 사진') +
    button('replace', '이번 사진', 'primary') +
    '</div>';
}
function render() {
  cancelAnimationFrame(frame);
  ({ camera, compare, scripture, replace, family, next: nextScene })[
    run().phase
  ]();
}
function commit(ref) {
  const s = run();
  if (s.phase !== 'scripture') return;
  const b = book(),
    id = s.photos[0].id;
  if (b.pages[id] && !s.replace) {
    s.pendingRef = ref;
    s.phase = 'replace';
    write();
    render();
    return;
  }
  b.pages[id] = { photos: s.photos, stamp: s.stamp, ref };
  b.active = id;
  b.run = { phase: 'family' };
  write();
  render();
}
$('#play').addEventListener('click', (e) => {
  const spot = e.target.closest('.spot'),
    s = run();
  if (spot) {
    const id = spot.dataset.id;
    setFocus(
      id,
      e.detail
        ? position(e, $('.scene'))
        : { x: id === 'bowl' ? 0.26 : 0.76, y: 0.74 },
    );
    return;
  }
  if (e.target.id === 'view' && s.phase === 'camera') {
    feedback('그릇이나 가방끈을 톡 짚어 봐요.');
    return;
  }
  const el = e.target.closest('button');
  if (!el) return;
  if (el.dataset.page) {
    book().active = el.dataset.page;
  }
  if (el.dataset.place) {
    s.place = el.dataset.place;
    s.focus = null;
  }
  if (el.dataset.mark) {
    s.mark = el.dataset.mark;
    s.inking = true;
  }
  switch (el.dataset.act) {
    case 'shutter':
      if (!s.focus || !images[s.place]) {
        feedback('찍고 싶은 물건을 먼저 톡 짚어요.');
        return;
      }
      s.photos.push({
        place: s.place,
        id: s.focus.id,
        x: s.focus.x,
        y: s.focus.y,
        url: snapshot(),
      });
      s.focus = null;
      clickSound();
      if (s.photos.length === 2) s.phase = 'compare';
      break;
    case 'retake':
      s.photos = [];
      s.focus = null;
      break;
    case 'cross':
      s.place = other(s.place);
      s.focus = null;
      break;
    case 'flip':
      s.split = s.split >= 50 ? 0 : 100;
      s.compared = true;
      break;
    case 'place-egypt':
    case 'place-goshen':
      s.inking = false;
      s.stamp = {
        kind: s.mark,
        place: el.dataset.act.slice(6),
        x: 0.5,
        y: 0.56,
      };
      s.split = s.stamp.place === 'egypt' ? 100 : 0;
      clickSound();
      break;
    case 'paste':
      if (!s.stamp) return;
      s.phase = 'scripture';
      break;
    case 'ref32':
      feedback(
        '출 8:32는 바로의 뒤이은 반응이에요. 사진의 두 장소를 다시 봐요.',
      );
      return;
    case 'ref22':
      commit('8:22');
      return;
    case 'keep':
      commit(null);
      return;
    case 'replace':
      s.replace = true;
      s.phase = 'scripture';
      commit(s.pendingRef);
      return;
    case 'original':
      book().active = s.photos[0].id;
      book().run = { phase: 'family' };
      break;
    case 'next':
      s.phase = 'next';
      break;
    case 'record':
      s.phase = 'family';
      break;
    case 'again':
      book().run = fresh();
      break;
  }
  write();
  render();
  if (el.dataset.act === 'shutter') $('.camera,.album')?.classList.add('flash');
});
const dialog = $('#settings');
function updateSettings() {
  const b = book(),
    shelf = $('#shelf');
  shelf.replaceChildren();
  if (Object.keys(b.pages).length) {
    const caption = document.createElement('h3');
    caption.textContent = '저장된 사진';
    shelf.append(caption);
    Object.values(b.pages).forEach((page) => {
      const item = document.createElement('div');
      item.innerHTML = pair(page);
      shelf.append(item);
    });
  }
  dialog
    .querySelectorAll('[data-tier]')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.tier === data.tier)),
    );
  $('#sound').textContent = data.sound ? '효과음 끄기' : '효과음 켜기';
}
$('#options').onclick = () => {
  updateSettings();
  dialog.showModal();
};
dialog.onclick = (e) => {
  if (e.target.dataset.tier) {
    data.tier = e.target.dataset.tier;
    write();
    render();
    updateSettings();
  }
};
$('#sound').onclick = () => {
  data.sound = !data.sound;
  write();
  updateSettings();
  clickSound();
};
$('#close').onclick = () => dialog.close();
render();
