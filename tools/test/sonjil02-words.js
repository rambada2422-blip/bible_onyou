/* 손질-02 · 아이에게 보이는 게임 글 어디에도 '꿀밤'이 없다 (어른이 아이 머리를 때리는 말 · 아동 보호).
   강기슭 관찰 카드에 출 7:24에 없는 '물항아리를 발견'이 없다. 화면 조작 시험은 goshen-border·riverbank·wilderness-survey-ages에 있다. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', '..');
const hits = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (/\.(js|html|json)$/.test(e.name)) {
      const text = fs.readFileSync(f, 'utf8');
      // 주석이 아닌 글만 본다: 한 줄 주석과 /* */ 주석을 걷어 낸다.
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
      if (code.includes('꿀밤')) hits.push(path.relative(root, f));
    }
  }
}
for (const d of ['web', 'web3d']) if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));
assert.deepEqual(hits, [], "게임 글에 '꿀밤'이 남아 있다");
const river = fs.readFileSync(path.join(root, 'web/goshen/river-mission.js'), 'utf8');
assert(!river.includes('물항아리를 발견'), "강기슭 관찰 카드에 '물항아리를 발견'이 남아 있다");
assert(river.includes('강가를 두루 파 놓은 자리'));
console.log("게임 글 '꿀밤' 0곳 · 강기슭 관찰 카드 출 7:24대로 · no errors");
