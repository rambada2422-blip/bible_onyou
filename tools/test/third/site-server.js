'use strict';
// 동일한 /bible_onyou/ 경로와 압축 방식으로 제공하는 로컬 검증 서버.
const fs=require('node:fs'), path=require('node:path'), http=require('node:http'), zlib=require('node:zlib');
const {once}=require('node:events');
const types={js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8', mp4:'video/mp4', mp3:'audio/mpeg', webp:'image/webp', jpg:'image/jpeg', png:'image/png', woff2:'font/woff2', txt:'text/plain', json:'application/json'};
async function serve(dir, port=0) {
  const root=fs.realpathSync(dir), zipped=new Map(), prefix='/bible_onyou/';
  const server=http.createServer((req,res)=>{
    const fail=code=>res.writeHead(code).end();
    if(!['GET','HEAD'].includes(req.method))return fail(405);
    let url;
    try{ url=decodeURIComponent(new URL(req.url,'http://localhost').pathname); }catch{return fail(400);}
    if(url==='/favicon.ico')return fail(204);
    if(!url.startsWith(prefix))return fail(404);
    const rel=url.slice(prefix.length)||'index.html';
    if(!/^[\w./-]+$/.test(rel)||rel.includes('..'))return fail(404);
    const ext=rel.split('.').pop();
    if(!Object.hasOwn(types,ext))return fail(404);
    let f,st;
    try {f=fs.realpathSync(path.join(root,rel));st=fs.statSync(f);}catch{return fail(404);}
    if(!f.startsWith(root+path.sep)||!st.isFile())return fail(404);
    res.setHeader('Content-Type',types[ext]);
    res.setHeader('Cache-Control','no-store');
    if((ext==='html'||ext==='js') && /\bgzip\b/.test(req.headers['accept-encoding']||'')){
      // 같은 경로로 다시 빌드해도 직전 HTML의 압축본을 내보내지 않는다.
      const revision=[st.ino,st.ctimeMs,st.mtimeMs,st.size].join('/');
      if(zipped.get(f)?.revision!==revision){
        zipped.set(f,{revision,bytes:zlib.gzipSync(fs.readFileSync(f),{level:6})});
      }
      const {bytes}=zipped.get(f);
      res.writeHead(200,{'Content-Length':bytes.length,'Content-Encoding':'gzip','Vary':'Accept-Encoding'});
      return res.end(req.method==='HEAD'?undefined:bytes);
    }
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    const len=st.size;
    let start=0,end=len-1;
    res.setHeader('Accept-Ranges','bytes');
    if(match){
      start=match[1]?Number(match[1]):Math.max(0,len-Number(match[2]));
      if(match[1]&&match[2])end=Math.min(end,Number(match[2]));
      if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+len}).end();
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+len);
    }
    res.writeHead(match?206:200,{'Content-Length':end-start+1});
    if(req.method==='HEAD')return res.end();
    const stream=fs.createReadStream(f,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',e=>res.destroy(e)).pipe(res);
  });
  server.listen(port,'127.0.0.1');await once(server,'listening');
  return {url:'http://127.0.0.1:'+server.address().port+prefix, close:()=>{server.closeAllConnections();server.close();}};
}
module.exports={serve};
if(require.main===module)serve(process.argv[2],Number(process.argv[3])||0).then(({url})=>console.log(url));
