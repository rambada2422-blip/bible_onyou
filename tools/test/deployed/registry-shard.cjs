'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');

const root = path.resolve(process.argv[2]);
const shard = Number(process.argv[3]);
const total = 6;
const first = 28;
assert(Number.isInteger(shard) && shard >= 0 && shard < total);
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
  'a5ad98fde291052bd07fd0b97fb5fd774c61b947');
const registry = path.join(root, 'tools/check.d');
const names = fs.readdirSync(registry).filter(f => f.endsWith('.json')).sort();
assert.equal(names.length, 122);
const checks = names.map((file, index) => {
  const item = JSON.parse(fs.readFileSync(path.join(registry, file), 'utf8'));
  assert(typeof item.name === 'string' && typeof item.script === 'string' && fs.existsSync(path.join(root,item.script)),file);
  return {index, file, name:item.name, script:item.script, minutes:Number(item.minutes)>0 ? Number(item.minutes) : 20};
}).filter(item => item.index >= first && (item.index-first) % total === shard);

const out = path.join(root,'dist/check');
const audit = path.join(root, 'dist/qa-audit');
fs.mkdirSync(out,{recursive:true});
fs.mkdirSync(audit,{recursive:true});
const records = [];
for (const item of checks) {
  const result = {...item, attempts:[]};
  const args = [item.script,path.join(out,path.basename(item.script,'.js'))];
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
  fs.writeFileSync(path.join(audit,'shard-'+shard+'.json'),JSON.stringify(records,null,2));
}
assert.equal(records.length,checks.length);
process.exitCode = records.some(r=>r.state==='failed') ? 1 : 0;
