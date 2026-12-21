'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { checkGame } = require('./game-ui.cjs');

const folder = path.resolve('대표 검토', '바이블 온유 선물판');
const base = new URL('http://127.0.0.1:38471/bible_onyou/');
async function main() {
  assert.equal(process.platform, 'win32');
  const exe = spawn(path.join(folder, 'Onyou.exe'), [], { cwd: path.dirname(folder), stdio: ['pipe','pipe','pipe'] });
  let log = '';
  exe.stdout.on('data', chunk => { log += chunk.toString(); });
  exe.stderr.on('data', chunk => { log += chunk.toString(); });
  try {
    for (let attempt = 0; attempt < 80 && !log.includes('Open in your browser:'); attempt++) {
      assert.equal(exe.exitCode, null, log);
      await delay(250);
    }
    assert(log.includes('Open in your browser: ' + new URL('preview.html', base).href), log);
    const intro = await fetch(base);
    assert.equal(intro.url, new URL('preview.html', base).href);
    assert.equal(intro.status, 200);
    assert.deepEqual(Buffer.from(await intro.arrayBuffer()), fs.readFileSync(path.join(folder,'game','preview.html')));
    const movie = 'videos/exodus-palace/01.mp4';
    const original = fs.readFileSync(path.join(folder, 'game', movie));
    const response = await fetch(new URL(movie, base), { headers: {Range: 'bytes=1000-1099'} });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), 'bytes 1000-1099/' + original.length);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), original.subarray(1000,1100));
    console.log('Windows x64 launcher started, verified intro, verified same 100 MP4 bytes via Range 206.');
    await checkGame(base, true);
  } finally {
    exe.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
