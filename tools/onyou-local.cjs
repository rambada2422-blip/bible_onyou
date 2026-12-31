'use strict';
// 바이블 온유 · Windows용 오프라인 런처. Node.js 내장 모듈만 사용.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { strict: assert } = require('node:assert');

const HOST = '127.0.0.1', PORT = 38472, PREFIX = '/bible_onyou/';
const BASE = 'http://' + HOST + ':' + PORT;
const ADDRESS = BASE + PREFIX + 'index.html';
const MIME = {
  html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8',
  mp4:'video/mp4', mp3:'audio/mpeg', webp:'image/webp', jpg:'image/jpeg',
  png:'image/png', woff2:'font/woff2', txt:'text/plain; charset=utf-8',
  json:'application/json; charset=utf-8', css:'text/css; charset=utf-8'
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const extension = name => path.extname(name).slice(1);
const mismatch = name => Error('게임 파일이 누락 또는 변경되었습니다. ZIP을 새 폴더에 다시 풀어 주세요. [' + name + ']');

function checkedPath(root, file) {
  const parts = file.split('/');
  if (file !== '.nojekyll' && parts.some(p => !/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(p)
     || p.endsWith('.') || /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(p))) throw mismatch(file);
  const source = path.join(root, ...parts);
  if (fs.realpathSync.native(source) !== source || !fs.lstatSync(source).isFile()) throw mismatch(file);
  return source;
}

// 패키지 작성과 실제 실행에서 동일한 목록·길이·SHA-256 검사를 수행한다.
function verify(directory, pin, copyTo) {
  if (!fs.lstatSync(directory).isDirectory()) throw mismatch('game');
  const root = fs.realpathSync.native(directory);
  const manifest = fs.readFileSync(checkedPath(root, 'manifest.json'));
  if (hash(manifest) !== pin) throw mismatch('manifest.json');
  const spec = JSON.parse(manifest);
  if (spec.format !== 1 || !Array.isArray(spec.files)) throw mismatch('manifest.json');
  const files = new Map(), names = new Set(['manifest.json']);
  for (const entry of spec.files) {
    const name = entry.file;
    if (typeof name !== 'string' || names.has(name.toLowerCase()) ||
        (name !== '.nojekyll' && !Object.hasOwn(MIME, extension(name)))) throw mismatch('manifest.json');
    names.add(name.toLowerCase());
    const source = checkedPath(root, name);
    const st = fs.statSync(source);
    if (st.size !== entry.bytes) throw mismatch(name);
    const data = fs.readFileSync(source);
    if (hash(data) !== entry.sha256) throw mismatch(name);
    if (copyTo) {
      const destination = path.join(copyTo, name);
      fs.mkdirSync(path.dirname(destination), {recursive:true});
      fs.writeFileSync(destination, data, {flag:'wx'});
    }
    if (name !== '.nojekyll') files.set(name, {source, st, sha256:entry.sha256});
  }
  for (const page of ['index.html','preview.html','goshen.html']) {
    if (!files.has(page)) throw mismatch(page);
  }
  if (copyTo) fs.writeFileSync(path.join(copyTo, 'manifest.json'), manifest, {flag:'wx'});
  return {root,files,count:spec.files.length};
}

function handle(game, req, res) {
  const end = code => res.writeHead(code, {'Content-Length':0}).end();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.headers.host !== HOST + ':' + PORT || (req.headers.origin && req.headers.origin !== BASE))
    return end(403);
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { return end(400); }
  if (url === '/favicon.ico') return end(204);
  if (!url.startsWith(PREFIX)) return end(404);
  const name = url.slice(PREFIX.length) || 'index.html';
  const file = game.files.get(name);
  if (!file) return end(404);
  let fd;
  try {
    const f = checkedPath(game.root, name);
    fd = fs.openSync(f, 'r');
    const current = fs.fstatSync(fd);
    if (['dev','ino','size','ctimeMs','mtimeMs'].some(k => file.st[k] !== current[k])) return end(409);
    const size = file.st.size;
    let start = 0, last = size-1;
    const range = req.headers.range;
    if (range !== undefined) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match && (match[1] || match[2])) {
        if (!match[1]) start = Math.max(0,size-Number(match[2]));
        else {
          start = Number(match[1]);
          if (match[2]) last = Math.min(last, Number(match[2]));
        }
      } else start = size;
      if (start > last) {
        res.setHeader('Content-Range', 'bytes */' + size);
        return end(416);
      }
      res.setHeader('Content-Range','bytes ' + start + '-' + last + '/' + size);
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type':MIME[extension(name)], 'Accept-Ranges':'bytes', 'Content-Length':last-start+1
    });
    if (req.method === 'HEAD' || !size) return res.end();
    const stream = fs.createReadStream(f, {fd,start,end:last,autoClose:true});
    fd = undefined;
    res.once('close', () => stream.destroy());
    stream.once('error', () => res.destroy()).pipe(res);
  } catch {
    if (res.headersSent) res.destroy();
    else end(409);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

async function test(game) {
  function request(route, method='GET', headers={}) {
    return new Promise((resolve,reject) => {
      const req = http.request({host:HOST,port:PORT,method,headers,agent:false,path:PREFIX+route}, res => {
        const chunks=[];
        res.on('data',chunk=>chunks.push(chunk));
        res.on('end',()=>resolve({status:res.statusCode, headers:res.headers, body:Buffer.concat(chunks)}));
        res.on('error',reject);
      });
      req.on('error',reject);
      req.setTimeout(20000,()=>req.destroy(Error('HTTP time limit')));
      req.end();
    });
  }
  const home = await request('index.html');
  assert.equal(home.status, 200);
  assert.equal(hash(home.body),game.files.get('index.html').sha256);
  console.log('PASS GET index.html SHA-256',home.body.length);
  let pages=0;
  for (const [page,item] of game.files) if (page.endsWith('.html')) {
    const head = await request(page,'HEAD');
    assert.equal(head.status,200);
    assert.equal(+head.headers['content-length'],item.st.size);
    assert.equal(head.body.length,0);
    pages++;
  }
  console.log('PASS HEAD all HTML pages',pages);
  for (const ext of ['mp3','mp4']) {
    const name = [...game.files.keys()].find(file=>extension(file)===ext);
    const entry = game.files.get(name);
    const bytes = fs.readFileSync(entry.source);
    for (const range of ['bytes=0-31','bytes=-32']) {
      const clip = await request(name,'GET',{range});
      assert.equal(clip.status,206);
      assert.equal(clip.headers['content-type'],MIME[ext]);
      assert.ok(clip.body.equals(range.endsWith('31') ? bytes.subarray(0,32) : bytes.subarray(-32)));
    }
    assert.equal((await request(name,'GET',{range:'bytes='+bytes.length+'-'})).status,416);
    console.log('PASS media range 206/416',ext);
  }
  assert.equal((await request('../launcher.cjs')).status,404);
  assert.equal((await request('%2E%2E%2FOnyou.cmd')).status,404);
  assert.equal((await request('index.html','POST')).status,405);
  assert.equal((await request('index.html','GET',{host:'wrong.invalid'})).status,403);
  console.log('PASS file allowlist, method, loopback host. Browser opening disabled.');
}

async function main() {
  if (Number(process.versions.node.split('.')[0])<18) throw Error('Node.js 18 이상이 필요합니다.');
  const testing = process.argv.includes('--test');
  console.log('바이블 온유  ·  게임 파일을 확인하고 있습니다.');
  const folder = require('./build-site.js')();
  const PIN = hash(fs.readFileSync(path.join(folder,'manifest.json')));
  if (path.basename(folder) !== 'site-'+PIN.slice(0,16)) throw mismatch('manifest.json');
  const game = verify(folder,PIN);
  console.log('게임 파일 확인 완료',game.count,'개',PIN.slice(0,16));
  const server = http.createServer((req,res)=>handle(game,req,res));
  server.listen(PORT,HOST);
  await once(server,'listening');
  console.log(ADDRESS);
  if (testing) {
    try { await test(game); }
    finally { server.close(); }
    return;
  }
  console.log('게임 중에는 이 창을 열어 두세요. 끝낼 때는 게임 탭을 닫은 뒤 이 창을 닫으세요.');
  console.log('게임이 자동으로 열리지 않으면 위 주소를 같은 PC의 브라우저에 입력하세요.');
  const open = spawn(path.join(process.env.SystemRoot,'explorer.exe'),[ADDRESS],{
    windowsHide:true,stdio:'ignore'
  });
  open.on('error',()=>console.log('브라우저에서 위 주소를 열어 주세요.'));
  open.unref();
}

module.exports = { verify, hash };
if (require.main === module) main().catch(error=>{
  if (error.code === 'EADDRINUSE')
    console.error('이미 38472번을 사용 중입니다. 기존 온유 실행 창을 닫고 다시 시도하세요.');
  else if (error.code === 'ENOENT' || error.code === 'ENOTDIR')
    console.error('필요한 파일이 없습니다. ZIP을 모두 압축 해제한 뒤 다시 시작하세요.');
  else console.error(error.message);
  process.exitCode = 1;
});
