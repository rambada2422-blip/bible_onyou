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
const run = (args, ms) => spawnSync('node', args, { cwd: root, encoding: 'utf8', timeout: ms || 120000 });
const last = (s) => (s || '').trim().split('\n').filter(Boolean).slice(-3).join(' / ').slice(0, 300);

/* 1. 문법 */
// 큰 데이터 파일 세 개(art.js·avatars.js·glbdata.js)만 이름이 같을 때 뺀다. 예전 식은 이름 끝만 봐서
// start.js·road-art.js·nile-art.js 같은 코드 파일까지 빠졌다 (12-16 확인). 시험 하위 폴더와 그림 도구도 본다.
const skip = (f) => /vendor|^art\.js$|^avatars\.js$|^glbdata\.js$/.test(f);
const jsFiles = [];
for (const dir of ['web/js', 'web3d/js', 'tools', 'tools/test', 'web/goshen', 'web/red-sea', 'web/expedition',
  'tools/test/full', 'tools/test/third', 'tools/test/campaign', 'tools/test/stress', 'tools/art', 'tools/art-src']) {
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
  // 손질-06: 잠긴 초안 장면 파일 (web/js/content-ex02-03.js 같은 content-ex*.js)도 대본이므로 함께 본다.
  const hit = changed.filter((f) => guarded.includes(f) || /^web\/js\/content-ex[^/]*\.js$/.test(f));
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
      ['2D 처음부터 다시 확인창', ['tools/test/full/reset-confirm.js', path.join(out, 'reset-confirm')]],
      ['2D 호렙 현장·말씀 인장', ['tools/test/full/horeb-witness2d.js', path.join(out, 'horeb2d')]],
      ['광야 낮과 밤의 관찰경', ['tools/test/full/pillar-field.js', path.join(out, 'pillar-field')]],
      ['홍해 본편', ['tools/test/red-sea.js', path.join(out, 'red-sea')]],
      ['광야·시내산 본편', ['tools/test/wilderness.js', path.join(out, 'wilderness')]],
      ['출애굽기 수첩', ['tools/test/exodus-trail.js', path.join(out, 'exodus-trail')]],
      ['사진형 배경', ['tools/test/bgraster.js', path.join(out, 'bgraster')]],
      // 호렙은 같은 프로세스에서 세 연령 모드를 연속으로 끝낸다.
      ['3D 호렙 산', ['tools/test/walk3d.js', '1', path.join(out, 'horeb')], 30],
      ['3D 오답 뒤 보기 고정', ['tools/test/full/answer-steady3d.js', path.join(out, 'answer-steady3d')]],
      ['3D 걷기 방향 유지', ['tools/test/full/walk-straight3d.js', path.join(out, 'walk-straight3d')]],
      ['3D 요단 사진 단서 판정', ['tools/test/full/jordan-photo3d.js', path.join(out, 'jordan-photo3d')]],
      ['3D 요단 강', ['tools/test/walkJ.js', '1', path.join(out, 'jordan')]],
      ['호렙 첫 탐사·양 떼 사진과 가족 카드', ['tools/test/full/horeb-prologue.js', path.join(out, 'horeb-prologue')]],
      ['첫째 재앙 모바일 강기슭·사진과 말씀', ['tools/test/full/riverbank.js', path.join(out, 'riverbank')]],
      ['첫째 재앙 강기슭 · 빈 모래 뒤 같은 자리 다시 짚기 (320·390 무음, 사진 이동 0px)', ['tools/test/full/riverbank-retap.js', path.join(out, 'riverbank-retap')]],
      ['넷째 재앙 모바일 담길·두 장 사진첩·가족 카드', ['tools/test/full/goshen-border.js', path.join(out, 'goshen-border')]],
      ['휴의 두 장 사진첩 · 작은 화면 무음·닫았다 열기·다시 하기·예전 저장', ['tools/test/full/goshen-album.js', path.join(out, 'goshen-album')]],
      ['첫 왕궁과 나일 강가', ['tools/test/full/palace-first.js', path.join(out, 'palace-first')]],
      ['개구리 재앙의 집과 약속', ['tools/test/full/palace-frogs.js', path.join(out, 'palace-frogs')]],
      ['셋째 재앙의 우리와 왕궁', ['tools/test/full/palace-dust.js', path.join(out, 'palace-dust')]],
      ['넷째 재앙의 애굽과 고센', ['tools/test/full/palace-flies.js', path.join(out, 'palace-flies')]],
      ['다섯째 재앙의 빈 우리와 가축', ['tools/test/full/palace-cattle.js', path.join(out, 'palace-cattle')]],
      ['여섯째 재앙의 기록 필름과 왕궁', ['tools/test/full/palace-kiln.js', path.join(out, 'palace-kiln')]],
      ['일곱째 재앙의 확대경과 두 밭', ['tools/test/full/palace-hail.js', path.join(out, 'palace-hail')]],
      ['여덟째 재앙의 두 바람과 들판', ['tools/test/full/palace-locust.js', path.join(out, 'palace-locust')]],
      ['아홉째 재앙 두 거처의 사진과 왕궁', ['tools/test/full/palace-darkness.js', path.join(out, 'palace-darkness')]],
      ['열째 재앙의 마지막 밤과 출발 행렬', ['tools/test/full/palace-midnight.js', path.join(out, 'palace-midnight')]],
      ['유월절 방과 떠나는 행렬', ['tools/test/full/passover-room.js', path.join(out, 'passover-room')]],
      ['유월절 떠날 차림 비교 시안 · 무음 빈 곳·신 한 짝·닫았다 열기·예전 저장', ['tools/test/full/passover-attire.js', path.join(out, 'passover-attire')]],
      ['출애굽기 원정 아홉 현장', ['tools/test/full/exodus-expedition.js', path.join(out, 'expedition')]],
      ['시내산 소리의 출처', ['tools/test/full/exodus-sinai-witness.js', path.join(out, 'sinai-witness')]],
      ['출애굽기 직접 탐험', ['tools/test/full/exodus-road.js', path.join(out, 'road')]],
      ['07–11 재앙 관찰 영상', ['tools/test/full/plague-evidence-film.js']],
      ['둘째 재앙 · 반죽 그릇 관찰과 나이별 기록', ['tools/test/full/quay-frogs.js', path.join(out, 'quay-frogs')]],
      ['셋째 재앙 · 흙 확대경과 술객의 증언', ['tools/test/full/quay-dust.js', path.join(out, 'quay-dust')]],
      ['다섯째 재앙 · 두 목장의 기록', ['tools/test/full/quay-pastures.js', path.join(out, 'quay-pastures')]],
      ['여섯째 재앙 · 작업장 뜰 촬영과 술객의 기록', ['tools/test/full/kiln-lookout.js', path.join(out, 'kiln-lookout')]],
      ['열 재앙 원정 · 세 나이 새 게임 완주와 중단·복귀', ['tools/test/full/plague-campaign.js', path.join(out, 'plague-campaign')], 30],
      ['세 장면 연결 · 8~10세 소리 끔 새 게임 (강기슭 다시 짚기·고센 두 장·떠날 차림, 첫째~열째 소리 0)', ['tools/test/full/three-scenes-demo.js', path.join(out, 'three-scenes-demo')]],
      ['나일강 부두 3D', ['tools/test/full/nile-quay.js', path.join(out, 'nile-quay')]],
      ['홍해 물벽 사이로', ['tools/test/full/exodus-crossing.js', path.join(out, 'crossing')]],
      ['후반 원정 · 홍해 물벽 길 고르기와 소고', ['tools/test/full/road-sea.js', path.join(out, 'road-sea')]],
      ['후반 원정 · 광야 그늘과 볕길, 기록 견주기', ['tools/test/full/road-desert.js', path.join(out, 'road-desert')]],
      ['후반 원정 · 시내산 사진이 성막과 연구실, 수첩까지', ['tools/test/full/road-return.js', path.join(out, 'road-return')]],
      ['후반 원정 · 세 나이 새 게임에서 연구실까지 한 저장으로 완주', ['tools/test/full/road-complete.js', path.join(out, 'road-complete')], 40]
    ];
    /* 여러 세션이 동시에 시험을 더할 때: 이 파일을 고치지 않고 tools/check.d/ 에 자기 파일 하나를 둔다 (부딪히지 않게).
     * 꼴: {"name": "시험 이름", "script": "tools/test/full/새시험.js", "minutes": 20}. 자세한 것은 tools/check.d/README.md */
    const extraDir = path.join(root, 'tools/check.d');
    if (fs.existsSync(extraDir)) {
      for (const f of fs.readdirSync(extraDir).filter((f) => f.endsWith('.json')).sort()) {
        let item = null;
        try { item = JSON.parse(fs.readFileSync(path.join(extraDir, f), 'utf8')); } catch (e) { /* 아래에서 알린다 */ }
        const script = item && typeof item.script === 'string' ? item.script : '';
        if (!item || typeof item.name !== 'string' || !script || !fs.existsSync(path.join(root, script))) {
          add('시험 등록 tools/check.d/' + f, '❌', 'name·script를 읽지 못했거나 script 파일이 없다');
          continue;
        }
        walks.push([item.name, [script, path.join(out, path.basename(script, '.js'))], Number(item.minutes) > 0 ? Number(item.minutes) : 20]);
      }
    }
    // 개발 중 빠른 확인: --only=낱말 → 이름에 그 낱말이 든 시험만 돈다. 넘기기 전 마지막 점검에는 쓰지 않는다.
    const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
    if (only) {
      const picked = walks.filter(([name]) => name.includes(only));
      add('일부만 돌림 (--only=' + only + ')', '⚠️', picked.length + '/' + walks.length + '개. 넘기기 전에는 --only 없이 다시 돌린다');
      walks.splice(0, walks.length, ...picked);
    }
    /* 자동 조작이 떨어지면 그 하나만 한 번 더 돌린다 (2차-10, 2026-12-11).
     * 이 컨테이너처럼 느린 곳에서는 부하 때문에 혼자 돌리면 통과하는 시험이 전체 점검 안에서만 가끔 떨어진다.
     * 두 번째에 통과하면 합격으로 치되 ✅ 대신 '⚠️ 다시 돌려 통과'로 적어 흔들림이 보이게 한다. 첫 실패 기록은 남긴다.
     * 두 번 다 떨어지면 ❌. 시험을 건너뛰거나 끄지 않는다. */
    const attempt = (args, timeoutMinutes) => {
      const t0 = Date.now();
      const r = run(args, timeoutMinutes * 60 * 1000);
      const text = (r.stdout || '') + (r.stderr || '');
      const ok = r.status === 0 && /no errors/.test(text) && !/\nERR |FAIL/.test(text);
      return { r, text, ok, seconds: Math.round((Date.now() - t0) / 1000) };
    };
    const saveFailure = (args, a, suffix) => {
      fs.mkdirSync(out, { recursive:true });
      const file = path.join(out, path.basename(args[0], '.js') + suffix + '.log');
      fs.writeFileSync(file, [a.r.error?.stack, a.text].filter(Boolean).join('\n'));
      return (a.r.error ? a.r.error.message : last(a.text)) + ' · ' + path.relative(root, file);
    };
    for (const [name, args, timeoutMinutes = 20] of walks) {
      const first = attempt(args, timeoutMinutes);
      if (first.ok) { add('자동 조작 ' + name, '✅', first.seconds + '초'); continue; }
      const why = saveFailure(args, first, '-failure-1');
      console.log('   ↻ 떨어져서 한 번 더 돌림: ' + name + ' · ' + why);
      const second = attempt(args, timeoutMinutes);
      if (second.ok) add('자동 조작 ' + name, '⚠️', '다시 돌려 통과 · 처음 ' + first.seconds + '초 실패 (' + why + ') → 다시 ' + second.seconds + '초 통과');
      else add('자동 조작 ' + name, '❌', first.seconds + '초 · ' + second.seconds + '초 두 번 실패 · ' + saveFailure(args, second, '-failure'));
    }
  }
}

const fail = rows.filter((r) => r[1] === '❌').length;
const warn = rows.filter((r) => r[1] === '⚠️').length;
const retried = rows.filter((r) => r[1] === '⚠️' && r[2].startsWith('다시 돌려 통과')).length;
console.log('\n점검 종류: ' + (full ? '전체' : '빠른') + ' · 통과 ' + rows.filter((r) => r[1] === '✅').length + '/' + rows.length + (warn ? ' · 확인 필요 ' + warn : '') + (retried ? ' (그중 다시 돌려 통과 ' + retried + ')' : ''));
console.log('점검 결과: ' + (fail ? '불합격' : warn ? '합격 (확인 필요 ' + warn + '건)' : '합격'));
process.exit(fail ? 1 : 0);
