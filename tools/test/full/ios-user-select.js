// 크리스마스 최종판 고침 103 (12-19) · 아이폰·아이패드 사파리는 글자 선택 막기를 접두어 붙인 '-webkit-user-select'로만 안다
// (MDN 호환 자료: 접두어 없는 'user-select'는 사파리 27.3부터). 그래서 'user-select: none'만 적은 곳은 아이폰에서 듣지 않아,
// 길게 누르는 단추 (홍해 '몸 낮추기'·'짐 함께 들기', 원정 행동 단추)와 끌어 옮기는 조각·그림판에서 글자가 선택될 수 있었다.
// 이 시험은 글로 읽어 확인한다 (이 PC에는 사파리가 없다. 크롬에서는 두 이름이 같은 값을 가리켜 바뀌는 것이 없다).
// ① 원본 스타일 (web/, web3d/의 .css, 바깥 도구 vendor 제외)에서 'user-select: none'이 있는 규칙마다 '-webkit-user-select: none'도 있다.
// ② 묶은 문서 (dist/의 .html)에서도 같다.
// ③ 홍해 건너기의 단추·고리 규칙에는 길게 누를 때 아이폰 메뉴가 뜨지 않게 '-webkit-touch-callout: none'이 있다.
// node tools/build.js && node tools/build3d.js && node tools/test/full/ios-user-select.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..');

// 'user-select: none' (앞에 '-'나 글자가 붙지 않은 것)을 찾아, 그 선언이 든 규칙 { … } 안에 접두어 판이 있는지 본다.
function missing(text) {
  const bad = [];
  let count = 0;
  for (const match of text.matchAll(/(?<![-\w])user-select\s*:\s*none/g)) {
    count++;
    const open = text.lastIndexOf('{', match.index);
    const close = text.indexOf('}', match.index);
    const block = text.slice(open + 1, close < 0 ? text.length : close);
    if (!/-webkit-user-select\s*:\s*none/.test(block)) {
      const head = text.slice(Math.max(0, text.lastIndexOf('}', open) + 1), open).trim().replace(/\s+/g, ' ');
      bad.push(head.slice(-80) + ' { … }');
    }
  }
  return { count, bad };
}
function files(dir, pattern) {
  const list = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'vendor') list.push(...files(file, pattern)); }
    else if (pattern.test(entry.name)) list.push(file);
  }
  return list;
}

try {
  // ① 원본.
  let total = 0;
  const problems = [];
  for (const file of [...files(path.join(root, 'web'), /\.css$/), ...files(path.join(root, 'web3d'), /\.css$/)]) {
    const { count, bad } = missing(fs.readFileSync(file, 'utf8'));
    total += count;
    for (const text of bad) problems.push(path.relative(root, file) + ' · ' + text);
  }
  assert.deepEqual(problems, [], "아이폰이 모르는 'user-select: none'만 적은 규칙");
  assert(total >= 40, `원본의 'user-select: none' ${total}곳 (40곳 이상이어야 글 읽기가 제대로 된 것)`);
  console.log(`원본 스타일의 글자 선택 막기 ${total}곳 모두 아이폰용 접두어 판이 함께 있음`);

  // ② 묶은 문서.
  const bundles = ['preview.html', 'goshen.html', 'expedition.html', 'nile.html', 'river-quay.html', 'kiln-lookout.html', 'preview3d.html'];
  const counts = [];
  for (const name of bundles) {
    const file = path.join(root, 'dist', name);
    assert(fs.existsSync(file), `dist/${name}이 없다 (먼저 node tools/build.js와 node tools/build3d.js)`);
    const { count, bad } = missing(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(bad, [], `dist/${name}에 아이폰이 모르는 'user-select: none'만 적은 규칙`);
    counts.push(`${name} ${count}`);
  }
  assert(/^preview\.html [1-9]/.test(counts[0]), '묶은 본편에 글자 선택 막기가 있어야 한다 (묶기 확인)');
  console.log(`묶은 문서 일곱 개도 같음 (${counts.join(' · ')})`);

  // ③ 홍해 건너기의 길게 누르는 단추.
  const crossing = fs.readFileSync(path.join(root, 'web/expedition/crossing.css'), 'utf8');
  const rule = crossing.match(/#crossing button,\s*#crossing a\s*\{([^}]*)\}/);
  assert(rule, '홍해 건너기의 단추·고리 규칙을 찾지 못했다');
  assert(/-webkit-user-select\s*:\s*none/.test(rule[1]) && /-webkit-touch-callout\s*:\s*none/.test(rule[1]),
    "홍해 건너기 단추에 '-webkit-user-select: none'과 '-webkit-touch-callout: none'이 있어야 한다");
  console.log("홍해 건너기 단추 (몸 낮추기·짐 함께 들기를 길게 누름) · 글자 선택·아이폰 메뉴 막음");
  console.log('아이폰 글자 선택 막기 · no errors');
} catch (error) {
  console.error('아이폰 글자 선택 막기 시험 실패 · ' + error.message);
  process.exitCode = 1;
}
