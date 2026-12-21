'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');

const root = path.resolve(process.argv[2]);
const shard = Number(process.argv[3]);
const total = 2;
assert(Number.isInteger(shard) && shard >= 0 && shard < total);
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
  'a5ad98fde291052bd07fd0b97fb5fd774c61b947');
const out = path.join(root,'dist/check');
const checker = fs.readFileSync(path.join(root, 'tools/check.js'), 'utf8');
const literal = checker.match(/const walks = (\[[\s\S]+?\n    \]);/);
assert(literal, 'Missing frozen built-in definitions');
const walks = require('node:vm').runInNewContext(literal[1], {path, out});
assert.equal(walks.length, 46);
const checks = walks.slice(0,10).map(([name,args,minutes=20],index) => ({
  index,name,args,minutes,script:args[0]
})).filter(item => item.index % total === shard);
assert.equal(checks.length,5);

const audit = path.join(root, 'dist/qa-audit');
fs.mkdirSync(out,{recursive:true});
fs.mkdirSync(audit,{recursive:true});
const records = [];
for (const item of checks) {
  const result = {...item, attempts:[]};
  const args = item.args;
  console.log('START ' + JSON.stringify({...item,args}));
  for (let attempt = 1; attempt <= 2; attempt++) {
    const then = Date.now();
    // This is the original tools/check.js per-case command, timeout and grading rule.
    const child = spawnSync('node',args,{cwd:root,encoding:'utf8',timeout:item.minutes*60000});
    const output = (child.stdout || '') + (child.stderr || '');
    const ok = child.status === 0 && /no errors/.test(output) && !/\nERR |FAIL/.test(output);
    result.attempts.push({ok,status:child.status,signal:child.signal,error:child.error?.message,seconds:Math.round((Date.now()-then)/1000)});
    const log = [child.error?.stack,output].filter(Boolean).join('\n');
    fs.writeFileSync(path.join(audit,item.index+'-attempt-'+attempt+'.log'),log);
    if (ok) break;
    console.log('::group::Failed attempt ' + attempt + ' – ' + item.name);
    console.log(log);
    console.log('::endgroup::');
  }
  result.state = !result.attempts.at(-1).ok ? 'failed' : result.attempts.length === 2 ? 'retry-pass' : 'passed';
  records.push(result);
  console.log('CASE_RESULT ' + JSON.stringify(result));
  fs.writeFileSync(path.join(audit,'builtins-'+shard+'.json'),JSON.stringify(records,null,2));
}
assert.equal(records.length,checks.length);
process.exitCode = records.some(r=>r.state==='failed') ? 1 : 0;
