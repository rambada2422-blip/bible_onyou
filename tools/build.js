#!/usr/bin/env node
/* 그림(SVG)을 한 파일(web/js/art.js)로 묶고, 한 파일짜리 미리보기 페이지(dist/preview.html)를 만든다.
 * 실행: node tools/build.js
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const web = path.join(root, 'web');

function clean(svg) {
  return svg.replace(/<\?xml[^>]*\?>/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '').replace(/\n\s*/g, '\n').trim();
}
function list(dir, ext) {
  const p = path.join(web, 'assets', dir);
  return fs.existsSync(p) ? fs.readdirSync(p).filter((f) => f.endsWith(ext)).sort() : [];
}
function rasterSize(buf, ext) {
  if (ext === '.png') {
    if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4E || buf[3] !== 0x47) return null;
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  if (ext === '.jpg') {
    if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
    let i = 2;
    while (i + 1 < buf.length) {
      if (buf[i] !== 0xFF) return null;
      while (i < buf.length && buf[i] === 0xFF) i++;
      if (i >= buf.length) return null;
      const m = buf[i++];
      if (m === 0xD8 || m === 0xD9 || (m >= 0xD0 && m <= 0xD7) || m === 0x01) continue;
      if (i + 1 >= buf.length) return null;
      const len = buf.readUInt16BE(i);
      if (len < 2 || i + len > buf.length) return null;
      if ((m >= 0xC0 && m <= 0xC3) || (m >= 0xC5 && m <= 0xC7) || (m >= 0xC9 && m <= 0xCB) || (m >= 0xCD && m <= 0xCF)) {
        if (len < 7) return null;
        return { h: buf.readUInt16BE(i + 3), w: buf.readUInt16BE(i + 5) };
      }
      i += len;
    }
  }
  return null;
}

const art = {}, meta = {}, handSvg = {}, bgByKey = {};
for (const ext of ['.svg', '.jpg', '.png']) {
  for (const f of list('bg', ext)) {
    const k = f.slice(0, -ext.length);
    (bgByKey[k] = bgByKey[k] || []).push(f);
  }
}
for (const [k, files] of Object.entries(bgByKey)) {
  if (files.length > 1) {
    console.error(`같은 키의 배경 그림 파일이 함께 있습니다: ${k} (${files.join(', ')})`);
    process.exit(1);
  }
}

for (const f of list('bg', '.svg')) {
  const k = f.replace('.svg', '');
  art[k] = handSvg[k] = clean(fs.readFileSync(path.join(web, 'assets/bg', f), 'utf8'));
}

let rasterTotal = 0;
for (const ext of ['.jpg', '.png']) {
  const mime = ext === '.jpg' ? 'image/jpeg' : 'image/png';
  for (const f of list('bg', ext)) {
    const k = f.slice(0, -ext.length);
    const buf = fs.readFileSync(path.join(web, 'assets/bg', f));
    if (buf.length > 300 * 1024) {
      console.error(`사진형 배경 그림 파일이 300KB를 넘습니다: ${f} (${(buf.length / 1024).toFixed(1)}KB)`);
      process.exit(1);
    }
    const sz = rasterSize(buf, ext);
    // 재앙 관찰 그림과 유월절 방은 단서가 가로로 배치되어 있다.
    const [width, height] = k.startsWith('plague-') ? [720, 480]
      : k === 'ex07-room' ? [1200, 800] : [900, 1200];
    if (!sz || sz.w !== width || sz.h !== height) {
      console.error(`사진형 배경 그림 크기가 가로 ${width} × 세로 ${height} 픽셀이 아닙니다: ${f} (${sz ? sz.w + '×' + sz.h : '크기 확인 불가'})`);
      process.exit(1);
    }
    rasterTotal += buf.length;
    if (rasterTotal > 1.5 * 1024 * 1024) {
      console.error(`사진형 배경 그림 파일을 모두 합친 크기가 1.5MB를 넘습니다 (${(rasterTotal / (1024 * 1024)).toFixed(2)}MB)`);
      process.exit(1);
    }
    art[k] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice"><g id="${k}-state-main"><image href="data:${mime};base64,${buf.toString('base64')}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice"/></g></svg>`;
  }
}

for (const f of list('bg', '.meta.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(web, 'assets/bg', f), 'utf8'));
  meta[m.key || f.replace('.meta.json', '')] = m;
}
for (const f of list('char', '.svg')) {
  const k = f.replace('.svg', '');
  art[k] = handSvg[k] = clean(fs.readFileSync(path.join(web, 'assets/char', f), 'utf8'));
}

/* 끼워 넣기 규칙 점검: 손으로 쓴 SVG 파일에 금지 요소가 있으면 멈춘다 */
const bad = [];
for (const [k, s] of Object.entries(handSvg)) {
  for (const tag of ['<script', '<image', '<foreignObject', '<text', 'href="http']) if (s.includes(tag)) bad.push(`${k}: ${tag}`);
}
if (bad.length) { console.error('금지 요소 발견:\n' + bad.join('\n')); process.exit(1); }

const artJs = '/* tools/build.js가 만든 파일. 직접 고치지 말 것. */\nwindow.BO = window.BO || {};\nBO.art = ' +
  JSON.stringify(art) + ';\nBO.artMeta = ' + JSON.stringify(meta) + ';\n';
fs.writeFileSync(path.join(web, 'js/art.js'), artJs);

const read = (p) => fs.readFileSync(path.join(web, p), 'utf8');
const mediaUri = (p, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(path.join(web, p)).toString('base64');
const esc = (js) => js.replace(/<\/script/gi, '<\\/script');
const fontCss = require('./font-css');
const exists = (p) => fs.existsSync(path.join(web, p));
const departureScripts = ['js/departure-observe.js', 'js/departure-player.js'];
const departureCss = 'css/departure.css';
const observeCss = 'assets/departure/observe/observe.css'; // 05 카드에서 필요할 때만 제공한다.
const departureFilm = 'assets/film/departure.mp4';
const departureObjects = 'assets/departure/observe/luggage.jpg';
const departureFiles = [...departureScripts, departureCss, departureFilm, departureObjects];
const hasDeparture = departureFiles.some(exists);
if (hasDeparture) {
  const missing = departureFiles.filter((p) => !exists(p));
  if (missing.length) throw new Error('애굽을 떠나는 행렬 빌드에 필요한 파일: ' + missing.join(', '));
} else {
  console.warn('애굽을 떠나는 행렬 파일을 기다리는 중입니다. 기존 장면만 묶습니다.');
}
const filmStyles = hasDeparture ? [observeCss, departureCss].filter(exists) : [];
const filmScripts = hasDeparture ? departureScripts : [];
const pillarsScript = 'js/pillars-film.js';
const pillarsCss = 'css/pillars-film.css';
const pillarsFilm = 'assets/film/pillars.mp4';
const missingPillars = [pillarsScript, pillarsCss, pillarsFilm].filter((p) => !exists(p));
const hasPillars = missingPillars.length === 0;
if (hasPillars) {
  filmStyles.push(pillarsCss);
  filmScripts.push(pillarsScript);
} else {
  console.warn('광야 행렬 영상 준비 중 · 기다리는 파일:', missingPillars.join(', '));
}
const campScripts = ['js/sea-camp-observe.js', 'js/sea-camp-film.js'];
const campCss = 'css/sea-camp-film.css';
const campObserveCss = 'assets/sea-camp/observe/observe.css';
const campFilm = 'assets/film/sea-camp.mp4';
const campMap = 'assets/sea-camp/observe/camp.jpg';
const missingCamp = [...campScripts, campCss, campFilm, campMap].filter((p) => !exists(p));
const hasCamp = missingCamp.length === 0;
if (hasCamp) {
  filmStyles.push(...[campObserveCss, campCss].filter(exists));
  filmScripts.push(...campScripts);
} else {
  console.warn('바다 앞의 진영 준비 중 · 기다리는 파일:', missingCamp.join(', '));
}
const crowdScript = 'js/crossing-crowd.js';
const crowdCss = 'css/crossing-crowd.css';
const crowdFilm = 'assets/film/crossing-crowd.mp4';
const missingCrowd = [crowdScript, crowdCss, crowdFilm].filter((p) => !exists(p));
const hasCrowd = missingCrowd.length === 0;
if (hasCrowd) {
  filmStyles.push(crowdCss);
  filmScripts.push(crowdScript);
} else {
  console.warn('홍해를 건너는 행렬 준비 중 · 기다리는 파일:', missingCrowd.join(', '));
}
// 일반 웹도 같은 파일 목록을 쓴다. 아직 도착하지 않은 파일을 요청하지 않는다.
const index = read('index.html');
function register(html, kind, tags) {
  const start = '<!-- films ' + kind + ': tools/build.js -->';
  const end = '<!-- /films ' + kind + ' -->';
  const from = html.indexOf(start), to = html.indexOf(end);
  if (from < 0 || to < from) throw new Error('web/index.html에 영상 ' + kind + ' 등록 위치가 없습니다.');
  return html.slice(0, from) + [start, ...tags, end].join('\n') + html.slice(to + end.length);
}
let webIndex = register(index, 'styles', filmStyles.map((p) => '<link rel="stylesheet" href="' + p + '">'));
webIndex = register(webIndex, 'scripts', filmScripts.map((p) => '<script src="' + p + '"></script>'));
if (webIndex !== index) fs.writeFileSync(path.join(web, 'index.html'), webIndex);

const styles = ['css/app.css', 'css/shore-song.css', ...filmStyles];
const scripts = [
  'js/content.js', 'js/icons.js', 'js/order-question.js', 'js/reference-input.js', 'js/art.js',
  'js/app-core.js', 'js/app-questions.js', 'js/app-scene.js', 'js/passover.js', 'js/red-sea.js',
  'js/shore-song-text.js', 'js/shore-song-activity.js', 'js/shore-song.js',
  ...filmScripts, 'js/app.js',
];
const page = [
  '<!doctype html><html lang="ko"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<title>성경 탐험대</title>',
  '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,' + Buffer.from(read('assets/char/timemachine.svg')).toString('base64') + '">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  '<style>\n' + styles.map(read).join('\n') + '\n</style>',
  '</head><body>',
  '<div id="app" class="app"></div>',
  '<script>window.BO = window.BO || {}; Object.assign(window.BO, ' + JSON.stringify({
    redSeaFilm: mediaUri('assets/film/red-sea.mp4', 'video/mp4'),
    shoreSongFilm: mediaUri('assets/film/shore-song.mp4', 'video/mp4'),
    shoreSongTimbrel: mediaUri('assets/song/timbrel.jpg', 'image/jpeg'),
    ...(hasPillars ? { pillarsFilm: mediaUri(pillarsFilm, 'video/mp4') } : {}),
    ...(hasCrowd ? { crossingCrowdFilm: mediaUri(crowdFilm, 'video/mp4') } : {}),
    ...(hasCamp ? {
      seaCampFilm: mediaUri(campFilm, 'video/mp4'),
      seaCampMap: mediaUri(campMap, 'image/jpeg'),
    } : {}),
    ...(hasDeparture ? {
      departureFilm: mediaUri(departureFilm, 'video/mp4'),
      departureObjects: mediaUri(departureObjects, 'image/jpeg'),
    } : {}),
  }) + ');</script>',
  ...scripts.map((p) => '<script>\n' + esc(read(p)) + '\n</script>'),
  '<style>\n' + fontCss() + '\n</style>',
  '</body></html>'
].join('\n');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/preview.html'), page);

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + 'KB';
console.log('그림', Object.keys(art).length + '개:', Object.keys(art).join(', '));
console.log('위치 정보:', Object.keys(meta).join(', ') || '(없음)');
console.log('art.js', kb(artJs), '· dist/preview.html', kb(page));
