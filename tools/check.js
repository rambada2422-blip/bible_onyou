#!/usr/bin/env node
/* 한 줄 점검. 작업을 넘기기 전에 어느 AI든 이 명령을 돌리고 마지막 요약을 진행판에 적는다.
 *   node tools/check.js          빠른 점검: 문법, 묶기(빌드), 바뀐 파일 목록
 *   node tools/check.js --full   전체 점검: 위에 더해 게임을 처음부터 끝까지 자동으로 조작 (10~25분)
 * 마지막 줄이 "점검 결과: 합격"이면 통과다. 화면 사진은 dist/check/ 에 남는다.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const full = process.argv.includes('--full');
const rows = [];
const add = (name, state, note) => { rows.push([name, state, note || '']); console.log(state, name, note ? '· ' + note : ''); };
const run = (args, ms, env = process.env) => spawnSync('node', args, { cwd: root, encoding: 'utf8', timeout: ms || 120000, env });
const last = (s) => (s || '').trim().split('\n').filter(Boolean).slice(-3).join(' / ').slice(0, 300);

/* 1. 문법 */
const skip = (f) => /vendor|art\.js$|avatars\.js$|glbdata\.js$/.test(f);
const jsFiles = [];
for (const dir of ['web/js', 'web3d/js', 'tools', 'tools/test']) {
  const d = path.join(root, dir);
  if (!fs.existsSync(d)) continue;
  for (const f of fs.readdirSync(d)) if (f.endsWith('.js') && !skip(f)) jsFiles.push(path.join(dir, f));
}
const bad = jsFiles.filter((f) => run(['--check', f]).status !== 0);
add('문법 (' + jsFiles.length + '개 파일)', bad.length ? '❌' : '✅', bad.join(', '));

/* 2. 묶기 */
for (const b of ['tools/build.js', 'tools/build3d.js']) {
  const r = run([b]);
  add('묶기 ' + b, r.status === 0 ? '✅' : '❌', r.status === 0 ? '' : last(r.stderr || r.stdout));
}

/* 3. 바뀐 파일 (main과 비교). 내용 파일이 바뀌었으면 알린다 */
const guarded = ['web/js/content.js', 'web3d/js/content3d.js', 'docs/00_공통규칙서.md', 'docs/01_출애굽기_장면목록.md'];
let changed = [];
try {
  const git = (a) => { const r = spawnSync('git', ['-c', 'core.quotepath=off'].concat(a), { cwd: root, encoding: 'utf8' }); if (r.status !== 0) throw new Error('git'); return r.stdout.split('\n').filter(Boolean); };
  let base = '';
  for (const b of ['origin/main', 'main']) { try { git(['rev-parse', '--verify', '-q', b]); base = b; break; } catch (e) { /* 다음 후보 */ } }
  const set = new Set();
  if (base) git(['diff', '--name-only', base + '...HEAD']).forEach((f) => set.add(f));
  git(['status', '--porcelain']).forEach((l) => set.add(l.slice(3).replace(/^"|"$/g, '')));
  changed = [...set];
  add('바뀐 파일 ' + changed.length + '개', '✅', changed.slice(0, 12).join(', ') + (changed.length > 12 ? ' …' : ''));
  const hit = changed.filter((f) => guarded.includes(f));
  if (hit.length) add('내용 파일이 바뀜', '⚠️', hit.join(', ') + ' → Claude가 쓰고 별도 검증을 거쳐야 한다 (AGENTS.md 업무 분담)');
} catch (e) { add('바뀐 파일', '⚠️', 'git을 쓸 수 없어 확인하지 못함'); }

/* 4. 전체 점검: 자동 조작 */
if (full) {
  let hasPw = true;
  try { require.resolve('playwright'); } catch (e) { hasPw = false; }
  if (!hasPw) add('자동 조작', '⚠️', 'Playwright가 없어 실행하지 못함. 통과로 치지 않는다');
  else {
    const out = path.join(root, 'dist/check');
    fs.rmSync(out, { recursive: true, force: true });
    const walks = [
      ['2D 시범판', ['tools/test/walk2d.js', '1', '모세', path.join(out, '2d')]],
      ['홍해 연속 영상', ['tools/test/red-sea.js']],
      ['모세와 미리암의 노래', ['tools/test/shore-song.js']],
      ['애굽을 떠나는 행렬', ['tools/test/departure.js']],
      ['광야 행렬 영상', ['tools/test/pillars-film.js']],
      ['바다 앞의 진영', ['tools/test/sea-camp.js']],
      // 로컬 HTML을 직접 여는 검사에는 file: 재생이 가능한 Chromium을 지정할 수 있다.
      ['홍해를 건너는 대행렬', ['tools/test/crossing-crowd.js'], process.env.CROWD_PLAYWRIGHT_BROWSERS_PATH],
      ['사진형 배경', ['tools/test/bgraster.js', path.join(out, 'bgraster')]],
      // 각 연령대의 전체 탐험에 같은 제한 시간을 준다.
      ...[1, 0, 2].map(i => ['3D 호렙 산 ' + (i + 1) + '단계',
        ['tools/test/walk3d.js', '1', path.join(out, 'horeb'), '--only-tier=' + i]]),
      ['3D 요단 강', ['tools/test/walkJ.js', '1', path.join(out, 'jordan')]]
    ];
    for (const [name, args, browserPath] of walks) {
      const t0 = Date.now();
      const env = browserPath ? { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browserPath } : process.env;
      const r = run(args, 20 * 60 * 1000, env);
      const text = (r.stdout || '') + (r.stderr || '');
      const ok = r.status === 0 && /no errors/.test(text) && !/\nERR |FAIL/.test(text);
      add('자동 조작 ' + name, ok ? '✅' : '❌', Math.round((Date.now() - t0) / 1000) + '초' + (ok ? '' : ' · ' + (r.error ? String(r.error.message) : last(text))));
    }
  }
}

const fail = rows.filter((r) => r[1] === '❌').length;
const warn = rows.filter((r) => r[1] === '⚠️').length;
console.log('\n점검 종류: ' + (full ? '전체' : '빠른') + ' · 통과 ' + rows.filter((r) => r[1] === '✅').length + '/' + rows.length + (warn ? ' · 확인 필요 ' + warn : ''));
console.log('점검 결과: ' + (fail ? '불합격' : warn ? '합격 (확인 필요 ' + warn + '건)' : '합격'));
process.exit(fail ? 1 : 0);
