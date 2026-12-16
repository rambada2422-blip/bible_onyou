#!/usr/bin/env node
/* 목회자 감수본 뽑기 (2차-10, 2026-12-11).
 *   node docs/출애굽기/감수본/뽑기.js
 * 게임 파일은 읽기만 한다. 이 폴더의 장면별 .md 파일 (00_감수_안내.md 제외)을 새로 쓴다.
 *   node docs/출애굽기/감수본/뽑기.js --snapshot 새폴더
 * 새 폴더에 현재 커밋의 문구만 뽑고 기존 감수 기록과 작업 중인 파일을 그대로 둔다.
 *
 * 무엇을 뽑는가
 *  1. 2D 장면 대본 (web/js/content.js)과 3D 문구 (web3d/js/content3d.js)는 자료 구조 그대로 읽어
 *     대목 글(나이별)·동료의 말·물음과 보기·정답·말씀 카드·근거 장절을 옮긴다.
 *  2. 나머지 게임 파일은 따옴표 안의 한글 글을 모두 꺼낸 뒤, 아래 셋 가운데 하나에 걸리는 것만 싣는다.
 *     - 성경 인용: 성경 원문 파일(…scripture.js, verses.js 등)의 글, 또는 개역 문체로 끝나는 글
 *     - 장절이 붙은 글: '출 8:19', '(9:6)'처럼 장절이 들어 있는 글
 *     - 성경 사실을 말하는 글: 하나님·모세·바로·재앙 이름처럼 성경 인물·사건 낱말이 든 글
 *     걸리지 않은 글 (단추 이름, 조작 안내 등)은 개수만 적는다.
 *  3. 장면마다 '다른 파일에서 이 장면의 장절을 단 글'을 장절로 찾아 함께 싣는다.
 *  4. (손질-06) 잠긴 초안 파일 web/js/content-ex*.js (EX-02~EX-05)도 content.js와 함께 읽는다. 파일이 없으면 그 장면은 '아직 화면이 없다'.
 *  5. (손질-06) 목사님이 먼저 보실 '감수 필수 줄'만 모은 요약본 00_먼저_볼_것.md를 함께 쓴다
 *     (하나님의 이름·바로의 마음·심판·장자의 죽음·하나님 말씀을 옮긴 줄·review: true 대목).
 * 기계적으로 뽑은 것이라 같은 글이 두 번 나올 수 있고, 아이에게 실제로 보이지 않는 글(개발용 문구)이 섞일 수 있다.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '../../..');
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--snapshot' || !args[1])) {
  throw new Error('사용법  뽑기.js [--snapshot 새폴더]');
}
const here = args.length ? path.resolve(args[1]) : __dirname;
function git(...params) {
  const result = spawnSync('git', params, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) throw result.error || new Error(result.stderr);
  return result.stdout;
}
const revision = args.length ? git('rev-parse', '--verify', 'HEAD').trim() : '';
const names = revision ? new Set(git('ls-tree', '-rz', '--name-only', revision, '--', 'web', 'web3d').split('\0')) : null;
const exists = (f) => revision ? names.has(f) : fs.existsSync(path.join(root, f));
const read = (f) => revision ? git('show', revision + ':' + f) : fs.readFileSync(path.join(root, f), 'utf8');
if (revision) fs.mkdirSync(here); // 기존 폴더이면 덮어쓰지 않고 중단한다.

/* ── 장면과 파일 ─────────────────────────────────────────────── */
// ranges: [책, 장, 절부터, 장, 절까지]. 장면목록(docs/01_출애굽기_장면목록.md) 1절의 근거 장절.
const SCENES = [
  { id: 'EX-00', file: '01_EX-00_종살이와_부르짖음.md', title: '애굽의 종살이와 부르짖음', ref: '출 1:8-14, 2:23-25',
    ranges: [['출', 1, 1, 2, 25]], content: 'EX-00', files: ['web/js/bondage-field.js', 'web/js/bondage-scripture.js', 'web/js/nile-game.js'] },
  { id: 'EX-01', file: '02_EX-01_불붙은_떨기나무.md', title: '불붙은 떨기나무와 부르심', ref: '출 3:1-12',
    ranges: [['출', 3, 1, 3, 12]], content: 'EX-01', content3d: ['horeb', 'sharon', 'route'],
    files: ['web/js/horeb-field.js', 'web/js/horeb-scripture.js', 'web/js/order-question.js', 'web3d/js/game-story.js', 'web3d/js/game-prologue.js',
      'web3d/js/game-exploration.js', 'web3d/js/game-awe.js', 'web3d/js/game-travel.js', 'web3d/js/game-ui.js', 'web3d/js/world.js', 'web3d/js/fx-audio.js'] },
  { id: 'EX-02', content: 'EX-02', draftFile: 'web/js/content-ex02-03.js', file: '03_EX-02_하나님의_이름과_표징.md', title: '하나님의 이름과 세 가지 표징', ref: '출 3:13-4:17', ranges: [['출', 3, 13, 4, 17]], files: [] },
  { id: 'EX-03', content: 'EX-03', draftFile: 'web/js/content-ex02-03.js', file: '04_EX-03_애굽으로_돌아감.md', title: '애굽으로 돌아감, 아론을 만남', ref: '출 4:18-23, 4:27-31', ranges: [['출', 4, 18, 4, 31]], files: [] },
  { id: 'EX-04', content: 'EX-04', draftFile: 'web/js/content-ex04-05.js', file: '05_EX-04_바로_앞에_처음.md', title: '바로 앞에 처음 서다', ref: '출 5:1-6:13', ranges: [['출', 5, 1, 6, 13]], files: [] },
  { id: 'EX-05', content: 'EX-05', draftFile: 'web/js/content-ex04-05.js', file: '06_EX-05_아론의_지팡이.md', title: '아론의 지팡이', ref: '출 7:1-13', ranges: [['출', 7, 1, 7, 13]], files: [] },
  { id: 'EX-06', file: '07_EX-06_아홉_재앙_왕궁.md', title: '아홉 가지 재앙 (2D 왕궁·관찰 일지)', ref: '출 7:14-10:29', ranges: [['출', 7, 14, 10, 29]], crossSkip: 'PLAGUE',
    files: ['web/js/palace.js', 'web/js/palace-story.js', 'web/js/palace-first.js', 'web/js/palace-first-scripture.js', 'web/js/palace-frogs.js',
      'web/js/palace-frogs-scripture.js', 'web/js/palace-dust.js', 'web/js/palace-flies.js', 'web/js/palace-cattle.js', 'web/js/palace-kiln.js',
      'web/js/palace-hail.js', 'web/js/palace-locust.js', 'web/js/palace-darkness.js', 'web/js/darkness-family.js', 'web/expedition/darkness-family.json',
      'web/js/palace-watch.js', 'web/js/palace-watch-scenes.js', 'web/js/plague-evidence-film.js'] },
  { id: 'PLAGUE', file: '08_열_재앙_원정.md', title: '열 재앙 원정 (강기슭·부두·개구리·티끌·고센·두 목장·작업장·밝은 집)', ref: '출 7:14-10:29', ranges: [],
    files: ['web/js/campaign.js', 'web/goshen/river-mission.js', 'web/goshen/river-scenery.js', 'web/goshen/content.js', 'web/goshen/mission.js', 'web/goshen/album.js',
      'web/goshen/world.js', 'web/goshen/ui.js', 'web/expedition/quay.js', 'web/expedition/frog-manuscript.js', 'web/expedition/frog-field.js',
      'web/expedition/frog-court.js', 'web/expedition/frog-landing.js', 'web/expedition/dust-manuscript.js', 'web/expedition/dust-field.js',
      'web/expedition/pasture-manuscript.js', 'web/expedition/pasture-field.js', 'web/expedition/kiln-records.js', 'web/expedition/kiln-lookout.js',
      'web/expedition/bright-case.js'] },
  { id: 'EX-07', file: '09_EX-07_EX-08_유월절과_그_밤.md', title: '유월절을 준비하다 · 그 밤, 애굽에서 나오다 (EX-07, EX-08)', ref: '출 11:1-12:42',
    ranges: [['출', 11, 1, 12, 42]], files: ['web/js/passover.js', 'web/js/passover-field.js', 'web/js/palace-midnight.js', 'web/expedition/departure-pack.js'] },
  { id: 'EX-09', file: '10_EX-09_구름_기둥과_불_기둥.md', title: '구름 기둥과 불 기둥', ref: '출 13:17-22', ranges: [['출', 13, 17, 13, 22]], content: 'EX-09',
    files: ['web/js/pillar-field.js'] },
  { id: 'EX-10', file: '11_EX-10_EX-11_바다.md', title: '바다 앞에 갇히다 · 바다가 갈라지다 (EX-10, EX-11)', ref: '출 14:1-31', ranges: [['출', 14, 1, 14, 31]],
    files: ['web/js/red-sea.js', 'web/js/red-sea-landscape.js', 'web/js/red-sea-play.js', 'web/js/coast-record.js', 'web/js/passage-record.js', 'web/expedition/crossing.js'] },
  { id: 'EX-12', file: '12_EX-12_모세와_미리암의_노래.md', title: '모세와 미리암의 노래', ref: '출 15:1-21', ranges: [['출', 15, 1, 15, 21]], files: ['web/js/miriam-record.js'] },
  { id: 'ALT-02', file: '13_ALT-02_요단_강.md', title: '요단 강을 건너는 백성 (여호수아 길)', ref: '수 3:1-17', ranges: [['수', 1, 1, 4, 24]], content: 'ALT-02', content3d: ['jordan'],
    files: ['web3d/js/jordan.js', 'web3d/js/game-jordan.js', 'web3d/js/models_jordan.js', 'web3d/js/models_jordan-people.js', 'web3d/js/models_jordan-world.js', 'web3d/js/models_jordan-ark-water.js'] },
  { id: 'ALT-03', file: '14_ALT-03_요셉.md', title: '요셉이 애굽을 다스리게 됨 (요셉 길)', ref: '창 41:37-46', ranges: [['창', 37, 1, 50, 26]], content: 'ALT-03', files: [] },
  { id: 'WILD', file: '15_광야_길과_답사.md', title: '광야 길 원정과 광야 답사 (마라·엘림·만나·르비딤·시내산·금송아지·성막)', ref: '출 15:22-40:38',
    ranges: [['출', 15, 22, 40, 38]],
    files: ['web/js/wilderness.js', 'web/js/wilderness-scripture.js', 'web/data/wilderness.json', 'web/js/wilderness-landscape.js', 'web/js/wilderness-feel.js',
      'web/js/elim-study.js', 'web/js/manna-record.js', 'web/js/rephidim-field.js', 'web/js/sinai-field.js', 'web/js/sinai-record.js', 'web/js/calf-field.js',
      'web/js/curtain-study.js', 'web/js/tabernacle-record.js', 'web/js/tablet-study.js', 'web/js/exodus-trail.js', 'web/expedition/app.js',
      'web/expedition/chapters.js', 'web/expedition/play.js', 'web/expedition/road.js', 'web/expedition/road-maps.js', 'web/expedition/verses.js'] },
  { id: 'COMMON', file: '16_공용_화면.md', title: '처음 화면·시간표·우회 길·수첩 (여러 장면이 함께 쓰는 화면)', ref: '', ranges: [],
    content: 'route', files: ['web/js/app.js', 'web/js/app-scene.js', 'web/js/app-questions.js', 'web/js/app-core.js', 'web/js/field-record.js', 'web/js/return-voyage.js'] }
];

// 새로 나눈 현장, 그림, 영상, 접근성 안내의 화면 문구도 해당 장면에 붙인다.
// (2026-12-16) 3차에서 새로 생긴 글 파일 16개를 장면별로 더했다.
const extra = {
  'EX-00': ['web/js/nile-art.js', 'web/js/nile-rapids.js', 'web/js/brickyard-story.js',
    // (2026-12-16 최종판 P4) 3D 고센 마을 현장의 글 (출 1장 배경)
    'web/goshen/village-mission.js', 'web/goshen/village-scenery.js'],
  'EX-06': ['web/js/kiln-window.js', 'web/js/hail-window.js', 'web/js/locust-notebook.js', 'web/js/darkness-notebook.js'],
  PLAGUE: ['web/expedition/dust-stage.js', 'web/expedition/frog-stage.js', 'web/expedition/kiln-stage.js',
    'web/expedition/pasture-stage.js', 'web/goshen/start.js', 'web/js/field-observations.js',
    'web/goshen/paper-map.js', 'web/expedition/river-map.js'],
  'EX-07': ['web/js/passover-story.js'],
  'EX-09': ['web/js/pillar-trail.js'],
  'EX-10': ['web/expedition/crossing-art.js', 'web/js/sea-family.js'],
  'ALT-02': ['web3d/js/jordan-story.js'],
  WILD: ['web/expedition/road-art.js', 'web/js/wilderness-games.js', 'web/js/morning-dew.js', 'web/js/cloud-lift.js',
    'web/js/water-study.js', 'web/js/elim-lens.js', 'web/js/manna-table.js', 'web/expedition/road-traces.js',
    'web/js/sinai-story.js', 'web/js/weave-study.js'],
  COMMON: ['web/js/field-resolution.js', 'web/js/scene-music.js', 'web3d/js/game-controls.js', 'web3d/js/game-loop.js',
    'web3d/js/game-save.js', 'web3d/js/game-scene.js', 'web3d/js/game.js', 'web/js/lab-story.js']
};
for (const scene of SCENES) scene.files.push(...(extra[scene.id] || []).filter(exists));

/* ── 따옴표 안의 글 꺼내기 (게임 파일은 읽기만) ───────────────────── */
function strings(src) {
  const out = [];
  let i = 0, line = 1, prev = '';
  const n = src.length;
  const isRegexStart = () => /^$|[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || /\b(return|typeof|case|in|of)$/.test(prev);
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; line += (src.slice(i, end).match(/\n/g) || []).length; i = end; continue; }
    if (c === '\'' || c === '"' || c === '`') {
      const start = line; let j = i + 1, s = '', depth = 0;
      while (j < n) {
        const d = src[j];
        if (d === '\\') { const e = src[j + 1]; s += e === 'n' ? '\n' : e === 'u' ? String.fromCharCode(parseInt(src.slice(j + 2, j + 6), 16)) : e; j += e === 'u' ? 6 : 2; continue; }
        if (d === '\n') line++;
        if (c === '`' && d === '$' && src[j + 1] === '{') { depth++; s += '${'; j += 2; continue; }
        if (c === '`' && depth && d === '}') { depth--; s += '}'; j++; continue; }
        if (d === c && !depth) break;
        s += d; j++;
      }
      out.push({ text: s, line: start });
      i = j + 1; prev = 'x'; continue;
    }
    if (c === '/' && isRegexStart()) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break; j++; }
      i = j + 1; prev = 'x'; continue;
    }
    if (!/\s/.test(c)) { prev = /[A-Za-z0-9_$]/.test(c) ? (/[A-Za-z0-9_$]$/.test(prev) ? prev + c : c) : c; if (prev.length > 12) prev = prev.slice(-12); }
    i++;
  }
  return out;
}

/* ── 장절 읽기 ─────────────────────────────────────────────── */
const BOOKS = { '출': '출', '출애굽기': '출', '창': '창', '창세기': '창', '수': '수', '여호수아': '수', '민': '민', '신': '신', '시': '시', '히': '히', '요': '요', '고전': '고전' };
function refsOf(text, defaultBook) {
  const found = [];
  const re = /(?:(출애굽기|창세기|여호수아|출|창|수|민|신|시|히|요|고전)\s*)?(\d{1,2}):(\d{1,3})(?:\s*[-–~]\s*(?:(\d{1,2}):)?(\d{1,3}))?/g;
  let m, book = null;
  while ((m = re.exec(text))) {
    if (m[1]) book = BOOKS[m[1]];
    const b = book || defaultBook;
    const ch = +m[2], v = +m[3], ch2 = m[4] ? +m[4] : ch, v2 = m[5] ? +m[5] : v;
    if (ch < 1 || ch > 50 || v < 1) continue;
    found.push([b, ch, v, ch2, v2]);
  }
  return found;
}
const key = (ch, v) => ch * 1000 + v;
const overlaps = (r, s) => r[0] === s[0] && key(r[1], r[2]) <= key(s[3], s[4]) && key(s[1], s[2]) <= key(r[3], r[4]);

/* ── 글 고르기 ─────────────────────────────────────────────── */
const HANGUL = /[가-힣]/;
const KEYWORDS = /하나님|여호와|주께서|모세|아론|미리암|바로|애굽|이스라엘|히브리|요셉|여호수아|언약궤|궤|제사장|요단|홍해|유월절|어린 양|재앙|개구리|파리|가축|악질|독종|종기|우박|메뚜기|흑암|장자|처음 난|구름 기둥|불 기둥|만나|메추라기|반석|시내산|떨기나무|호렙|성막|십계명|증거판|금송아지|술객|요술사|고센|마라|엘림|르비딤|아말렉|이드로|미디안|라암셋|비돔|숙곳|바알스본|믹돌|비하히롯|기도|말씀|성경/;
const ARCHAIC = /(니라|하니|하매|하되|이르되|가라사대|하시니|하시매|하리라|리라|지라|노라|도다|더라|이라|으라|하라|느니라|하였고|하였더라|하신지라|이니|이요|하겠느냐)[.?!」』"”']*\s*$/;
const SCRIPTURE_FILE = /scripture|verses\.js|goshen\/content\.js|manuscript|darkness-family\.json|kiln-records/;
function classify(file, text) {
  const t = text.trim();
  if (!HANGUL.test(t) || t.length < 4) return null;
  if (/^[\w\-.#\s/:]*$/.test(t.replace(/[가-힣]/g, ''))) { /* 한글이 든 글 */ }
  if (/^(data:|https?:|\.\/|#)/.test(t)) return null;
  if ((SCRIPTURE_FILE.test(file) && t.length >= 12) || (ARCHAIC.test(t) && t.length >= 12)) return '인용';
  if (refsOf(t, '출').length && /[가-힣]{2}/.test(t)) return '장절';
  if (KEYWORDS.test(t)) return '사실';
  return null;
}
const defaultBook = (file) => /jordan/.test(file) ? '수' : '출';

/* ── 자료 구조 읽기 (content.js, content3d.js) ─────────────────── */
function loadData(file, pick, extra) {
  const sandbox = { window: {}, console };
  sandbox.window.BO = sandbox.BO = {};
  sandbox.window.BO3D = sandbox.BO3D = {};
  vm.createContext(sandbox);
  for (const f of [file].concat(extra || [])) vm.runInContext(read(f), sandbox, { filename: f });
  return pick(sandbox.BO);
}
// 잠긴 초안 파일 (손질-04·05가 만든다): BO.content.scenes['EX-0N'] = {...}. content.js 다음에 차례로 읽는다.
const draftFiles = () => revision
  ? [...names].filter(f => /^web\/js\/content-ex[^/]*\.js$/.test(f)).sort()
  : fs.readdirSync(path.join(root, 'web/js')).filter(f => /^content-ex.*\.js$/.test(f)).sort().map(f => 'web/js/' + f);
const TIER = { t1: '8~10세', t2: '11~13세', t3: '14~19세' };
const WHO = { choeon: '최온(10)', hyu: '휴(13)', onwoo: '온우(16)' };
function renderTree(value, lines, counter, label, depth) {
  const pad = '  '.repeat(depth);
  if (value == null) return;
  if (typeof value === 'string') {
    if (!HANGUL.test(value)) return;
    lines.push(pad + '- [ ] ' + counter() + ' ' + (label ? '`' + label + '` ' : '') + value.replace(/\n/g, ' '));
    return;
  }
  if (Array.isArray(value)) {
    // 보기 묶음: ok 표시가 있으면 정답을 밝힌다.
    if (value.length && value.every((o) => o && typeof o === 'object' && 'label' in o)) {
      lines.push(pad + '- ' + (label ? '`' + label + '` ' : '') + '보기:');
      value.forEach((o) => lines.push(pad + '  - [ ] ' + counter() + ' ' + String(o.label).replace(/\n/g, ' ') + (o.ok ? ' **← 정답**' : '') + (o.to ? ' (→ ' + o.to + ')' : '')));
      return;
    }
    if (value.every((v) => typeof v === 'string')) {
      const hs = value.filter((v) => HANGUL.test(v) || /\d+:\d+/.test(v));
      if (!hs.length) return;
      if (label === 'accept' || label === 'answer') { lines.push(pad + '- `' + label + '` 정답: **' + hs.join(' / ') + '**'); return; }
      if (hs.every((v) => v.length < 30)) { lines.push(pad + '- [ ] ' + counter() + ' `' + (label || '') + '` ' + hs.join(' · ')); return; }
      hs.forEach((v) => lines.push(pad + '- [ ] ' + counter() + ' ' + (label ? '`' + label + '` ' : '') + v.replace(/\n/g, ' ')));
      return;
    }
    value.forEach((v, i) => renderTree(v, lines, counter, (label || '') + '[' + (i + 1) + ']', depth));
    return;
  }
  if (typeof value === 'object') {
    // 나이별 글 {t1,t2,t3}
    const ks = Object.keys(value);
    if (ks.length && ks.every((k) => TIER[k]) && ks.every((k) => typeof value[k] === 'string')) {
      lines.push(pad + '- ' + (label ? '`' + label + '`' : '') + (value.ref ? ' (' + value.ref + ')' : ''));
      ks.forEach((k) => lines.push(pad + '  - [ ] ' + counter() + ' **' + TIER[k] + '** ' + value[k].replace(/\n/g, ' ')));
      return;
    }
    if (value.who && typeof value.text === 'string') { lines.push(pad + '- [ ] ' + counter() + ' 동료의 말 · ' + (WHO[value.who] || value.who) + ': ' + value.text); return; }
    const head = [value.title, value.ref && '근거 ' + value.ref, value.type && '종류 ' + value.type, value.focus && '그림 자리 ' + value.focus,
      value.review === true && '**⚑ 감수 필수 (review)**'].filter(Boolean);
    if (depth > 0 && (label || head.length)) lines.push(pad + '- ' + (label ? '**' + label + '**' : '') + (head.length ? ' · ' + head.join(' · ') : ''));
    const reviewFrom = value.review === true ? lines.length : -1;
    for (const k of ks) {
      if (['title', 'ref', 'type', 'focus', 'art', 'id', 'icon', 'who', 'playable', 'alt', 'state', 'book'].concat(depth === 0 ? ['place'] : []).includes(k)) continue;
      const v = value[k];
      if (TIER[k] && v && typeof v === 'object') { lines.push(pad + '  - **' + TIER[k] + '**'); renderTree(v, lines, counter, '', depth + 2); continue; }
      renderTree(v, lines, counter, TIER[k] || k, depth + 1);
    }
    if (reviewFrom >= 0) for (let i = reviewFrom; i < lines.length; i++) REVIEW.add(lines[i]);
  }
}
const REVIEW = new Set(); // review: true 대목 안에서 나온 줄 (요약본이 쓴다)

/* ── 쓰기 ──────────────────────────────────────────────────── */
function gitInfo() {
  if (revision) return revision;
  const r = spawnSync('git', ['log', '-1', '--format=%h %cd', '--date=short'], { cwd: root, encoding: 'utf8' });
  return (r.stdout || '').trim() || '알 수 없음';
}
function main() {
  const commit = gitInfo();
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const drafts = draftFiles();
  const content = loadData('web/js/content.js', (BO) => BO.content, drafts);
  const content3d = loadData('web3d/js/content3d.js', (BO) => BO.content3d);
  const sceneTable = read('docs/01_출애굽기_장면목록.md');

  // 모든 파일의 글을 한 번 뽑아 둔다 (장절로 다른 장면에 다시 쓰기 위해).
  const all = new Map();
  const allFiles = [...new Set(SCENES.flatMap((s) => s.files))];
  for (const f of allFiles) {
    if (!exists(f)) { all.set(f, { missing: true, items: [], skipped: 0 }); continue; }
    const src = read(f);
    const raw = strings(src);
    const seen = new Set();
    const items = []; let skipped = 0;
    for (const s of raw) {
      const t = s.text.trim().replace(/\s+/g, ' ');
      if (!HANGUL.test(t)) continue;
      if (seen.has(t)) continue; seen.add(t);
      const kind = classify(f, t);
      if (!kind) { skipped++; continue; }
      items.push({ text: t, line: s.line, kind, refs: refsOf(t, defaultBook(f)) });
    }
    all.set(f, { items, skipped });
  }

  const summary = [];
  for (const sc of SCENES) {
    let no = 0;
    const counter = () => sc.id.replace('-', '') + '-' + String(++no).padStart(3, '0');
    const L = [];
    L.push('# ' + (sc.id.startsWith('EX') || sc.id.startsWith('ALT') ? sc.id + ' ' : '') + sc.title);
    L.push('');
    L.push('- 근거 장절: ' + (sc.ref || '여러 장면') + (sc.ranges.length ? '' : ''));
    L.push('- 뽑은 날: ' + today + ' · 기준 커밋: `' + commit + '` · 만든 도구: `docs/출애굽기/감수본/뽑기.js` (게임 파일을 기계적으로 옮겼다. 새로 쓴 문구가 없다)');
    L.push('- 표시 방법: 줄마다 `[ ]` 칸에 **○** (맞음) · **✎** (고칠 곳, 옆에 고칠 말) · **?** (물음)을 적어 주세요. 번호(예: `' + sc.id.replace('-', '') + '-001`)로 말씀해 주시면 됩니다. 자세한 것은 `00_감수_안내.md`.');
    L.push('');
    // 장면목록의 '본문에 있는 사실'
    const m = sc.id.startsWith('EX-') ? sceneTable.match(new RegExp('### ' + sc.id + ' [^\\n]*\\n([\\s\\S]*?)(?=\\n### |\\n## )')) : null;
    let sec = 1;
    if (m) {
      L.push('## ' + sec++ + '. 장면 배치의 근거 (장면목록 `docs/01_출애굽기_장면목록.md`의 이 장면 절)');
      L.push('');
      L.push(m[1].trim().split('\n').map((l) => l.replace(/^(\s*)- /, '$1- ')).join('\n'));
      L.push('');
    }
    if (sc.id === 'EX-07') {
      const m8 = sceneTable.match(/### EX-08 [^\n]*\n([\s\S]*?)(?=\n### |\n## )/);
      if (m8) { L.push('### EX-08 (장면목록)'); L.push(''); L.push(m8[1].trim()); L.push(''); }
    }
    if (sc.id === 'EX-10') {
      const m11 = sceneTable.match(/### EX-11 [^\n]*\n([\s\S]*?)(?=\n### |\n## )/);
      if (m11) { L.push('### EX-11 (장면목록)'); L.push(''); L.push(m11[1].trim()); L.push(''); }
    }
    // 2D 대본
    const data = sc.content ? (sc.content === 'route' ? content.route : content.scenes[sc.content]) : null;
    const hasScreen = Boolean(sc.files.length || (sc.content && (data || !sc.draftFile)));
    if (sc.content && (data || !sc.draftFile)) {
      const src = sc.draftFile && exists(sc.draftFile) ? sc.draftFile : 'web/js/content.js';
      L.push('## ' + sec++ + '. 2D 장면 대본 (`' + src + '`' + (sc.content === 'route' ? ' · 목적지 고르기 `route`' : ' · `' + sc.content + '`') + ')');
      L.push('');
      if (sc.draftFile) {
        L.push('> **잠긴 초안**: 아이의 시간표에는 아직 \'준비 중\'으로 잠겨 있고, 어른용 구성 안내의 \'감수용 미리보기\'에서만 열린다. 목사님 감수 뒤에 연다. **⚑ 감수 필수 (review)** 표시는 감수 필수 주제가 걸린 대목이다.');
        L.push('');
      }
      L.push('대목(beats)은 화면에 차례로 나오는 글, gates는 물음, cards는 말씀 카드, close는 마무리다. **← 정답**은 게임이 맞았다고 판정하는 보기다.');
      L.push('');
      if (data) { if (data.place) L.push('- 장소: ' + data.place); renderTree(data, L, counter, '', 0); } else L.push('⚠️ content.js에서 찾지 못함');
      L.push('');
    }
    if (sc.content3d) {
      L.push('## ' + sec++ + '. 3D 문구 (`web3d/js/content3d.js` · ' + sc.content3d.map((k) => '`' + k + '`').join(', ') + ')');
      L.push('');
      for (const k of sc.content3d) { L.push('### ' + k); L.push(''); renderTree(content3d[k], L, counter, '', 0); L.push(''); }
    }
    // 게임 파일
    if (sc.files.length) {
      L.push('## ' + sec++ + '. 게임 파일에서 뽑은 글');
      L.push('');
      L.push('갈래: **인용** = 성경 원문(개역)으로 보이는 글 · **장절** = 장절이 붙은 안내 · **사실** = 성경 인물·사건을 말하는 글. 줄 끝은 `파일:줄`.');
      L.push('');
      for (const f of sc.files) {
        const got = all.get(f);
        L.push('### `' + f + '`');
        L.push('');
        if (got.missing) { L.push('⚠️ 파일이 없다'); L.push(''); continue; }
        if (!got.items.length) { L.push('(성경 관련 글 없음 · 그 밖의 글 ' + got.skipped + '개는 싣지 않음)'); L.push(''); continue; }
        for (const it of got.items) L.push('- [ ] ' + counter() + ' **' + it.kind + '** ' + it.text + ' — `' + path.basename(f) + ':' + it.line + '`');
        L.push('');
        L.push('(그 밖의 글 ' + got.skipped + '개 — 단추 이름·조작 안내 등 — 는 싣지 않음)');
        L.push('');
      }
    }
    // 다른 파일에서 이 장절을 단 글
    if (sc.ranges.length) {
      const mine = new Set(sc.files.concat(sc.crossSkip ? SCENES.find((x) => x.id === sc.crossSkip).files : []));
      const cross = [];
      for (const [f, got] of all) {
        if (mine.has(f) || got.missing) continue;
        for (const it of got.items) if (it.refs.some((r) => sc.ranges.some((s) => overlaps(r, s)))) cross.push([f, it]);
      }
      L.push('## ' + sec++ + '. 다른 파일에서 이 장면의 장절을 단 글');
      L.push('');
      if (sc.crossSkip) { L.push('(`' + SCENES.find((x) => x.id === sc.crossSkip).file + '`의 파일은 거기서 보므로 여기 다시 싣지 않는다.)'); L.push(''); }
      if (!cross.length) L.push(hasScreen ? '(없음)' : '이 장면은 아직 게임에 자기 화면이 없다 (시간표에 제목과 장절만 있다). 다른 장면에서 이 장절을 다는 글도 없다.');
      for (const [f, it] of cross) L.push('- [ ] ' + counter() + ' **' + it.kind + '** ' + it.text + ' — `' + f + ':' + it.line + '`');
      L.push('');
    }
    const body = L.join('\n');
    fs.writeFileSync(path.join(here, sc.file), body.trimEnd() + '\n');
    summary.push([sc.file, no, body.length]);
    pickFirst(sc, L);
  }
  const firstSize = writeFirst(commit, today);
  // 분량 표 (00_감수_안내.md가 가리킨다)
  const S = ['# 분량 (뽑기.js가 쓴다)', '', '- 뽑은 날: ' + today + ' · 기준 커밋: `' + commit + '`', '- 쪽수는 A4 한 쪽에 한글 약 1,500자로 어림했다 (추정).', '',
    '| 파일 | 감수 줄 | 글자 수 | 쪽 (추정) |', '|---|---:|---:|---:|'];
  let tl = 0, tc = 0;
  for (const [f, n, c] of summary) { S.push('| ' + f + ' | ' + n + ' | ' + c.toLocaleString('ko-KR') + ' | ' + Math.max(1, Math.round(c / 1500)) + ' |'); tl += n; tc += c; }
  S.push('| **합계** | **' + tl + '** | **' + tc.toLocaleString('ko-KR') + '** | **' + Math.round(tc / 1500) + '** |');
  S.push('', '## 요약본', '', '| 파일 | 감수 줄 | 글자 수 | 쪽 (추정) |', '|---|---:|---:|---:|',
    '| ' + FIRST_FILE + ' (먼저 볼 것, 위 장면 파일의 줄을 다시 모은 것) | ' + firstSize[0] + ' | ' + firstSize[1].toLocaleString('ko-KR') + ' | ' + Math.max(1, Math.round(firstSize[1] / 1500)) + ' |');
  fs.writeFileSync(path.join(here, '99_분량.md'), S.join('\n') + '\n');
  console.log(S.slice(5).join('\n'));
}
/* ── 요약본: 먼저 볼 것 (손질-06) ──────────────────────────────────
 * 장면 파일에 실린 감수 줄 가운데 감수 필수 주제에 걸리는 줄만 다시 모은다. 번호는 장면 파일과 같다.
 * 갈래는 낱말로 고른 것이라 빠지거나 더 들어간 줄이 있을 수 있다 (안내 문서에 적는다).
 * 성경 원문을 그대로 옮긴 줄(갈래 '인용')은 글자 대조를 이미 했으므로 review 대목이 아니면 싣지 않는다. */
const FIRST_FILE = '00_먼저_볼_것.md';
const THEMES = [
  ['name', '하나님의 이름', /여호와라는 이름|스스로 있는 자|나는 여호와|하나님의 이름|여호와의 이름|내 이름|이름을 (알려|밝히|물|가르쳐)|전능의 하나님|이름이 무엇|무슨 이름/],
  ['heart', '바로의 마음이 굳어짐 (완악·강퍅)', /완악|강퍅|마음[이을]?\s?(굳|단단|무거|모질)|굳게 하|굳은 그대로|굳어/],
  ['firstborn', '장자의 죽음', /장자|처음 난|맏아들|처음 태어난|첫 아들|첫아들/],
  ['judgment', '심판', /심판|벌하|벌을 내리|멸하|치시|치겠|칠 것|재앙을 내리/],
  ['word', '하나님의 말씀을 옮긴 줄 ("~라고 하셨어요")', /(하나님|여호와|주님?)(께서는?|께서|은|는|이|가)?\s[^.!?]{0,90}(하셨어요|하셨다|하셨습니다|말씀하셨|이르셨|약속하셨|명령하셨|하신다고|하시겠다고|하겠다고 하셨|라고 하셨|이라고 하셨|하라고 하셨)/],
];
const FIRST = []; // [scene, theme key, line, review]
function pickFirst(sc, L) {
  for (const line of L) {
    const m = line.match(/^\s*- \[ \] ([A-Z]+\d*-\d{3}) (.*)$/);
    if (!m || /아직 준비 중/.test(m[2])) continue; // 시간표의 '준비 중' 안내는 주제 낱말(장면 제목)만 걸린 것이다
    const review = REVIEW.has(line);
    const quote = /^\*\*인용\*\*/.test(m[2]);
    const theme = THEMES.find(([, , re]) => re.test(m[2]));
    if (review) FIRST.push([sc, theme ? theme[0] : 'review', line.trim(), true]);
    else if (theme && !quote) FIRST.push([sc, theme[0], line.trim(), false]);
  }
}
function writeFirst(commit, today) {
  const O = ['# 먼저 볼 것 · 감수 필수 줄 요약본', '',
    '- 뽑은 날: ' + today + ' · 기준 커밋: `' + commit + '` · 만든 도구: `뽑기.js` (장면 파일의 줄을 다시 모은 것. 새로 쓴 문구가 없다)',
    '- 목사님께서 시간이 모자라시면 **이 파일만 먼저** 보아 주세요. 줄 번호는 장면 파일과 같습니다. 여기에 표시하셔도 되고 장면 파일에 표시하셔도 됩니다 (○ 맞음 · ✎ 고칠 곳 · ? 물음).',
    '- 고른 기준: 하나님의 이름, 바로의 마음이 굳어짐, 심판, 장자의 죽음, 하나님의 말씀을 옮겨 말한 줄, 그리고 게임 자료에 **⚑ 감수 필수 (review)**로 표시된 대목 (아직 아이에게 잠긴 초안 EX-02~EX-05).',
    '- ⚠️ 낱말로 기계가 고른 것이라 빠진 줄이나 덜 중요한 줄이 섞일 수 있다. 성경 원문을 그대로 옮긴 줄(갈래 \'인용\')은 글자 대조를 이미 했으므로 싣지 않았다 (⚑ 대목 안의 줄은 싣는다).', ''];
  const groups = [['review', '⚑ 감수 필수로 표시된 대목 (잠긴 초안 등, 아래 주제에 걸리지 않은 줄)']].concat(THEMES.map(([k, t]) => [k, t]));
  let n = 0, sec = 1;
  for (const [k, title] of groups) {
    const rows = FIRST.filter((r) => r[1] === k);
    if (!rows.length) continue;
    O.push('## ' + sec++ + '. ' + title + ' (' + rows.length + '줄)', '');
    let last = null;
    for (const [sc, , line, review] of rows) {
      if (sc !== last) { O.push('', '**`' + sc.file + '`** · ' + sc.title + (sc.ref ? ' (' + sc.ref + ')' : ''), ''); last = sc; }
      O.push(line + (review ? ' ⚑' : ''));
      n++;
    }
    O.push('');
  }
  const body = O.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  fs.writeFileSync(path.join(here, FIRST_FILE), body);
  return [n, body.length];
}
main();
