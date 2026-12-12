// 실험용 단일 HTML을 제자리에서 다시 빌드한 뒤에도 압축과 비압축 응답이 같은지 확인.
'use strict';
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {serve}=require('./site-server'),assert=require('node:assert/strict');
(async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'onyou-refresh-'));
  const server=await serve(root);
  try{
    for(const value of ['갑','을','저장을 마친 뒤']){
      await fs.writeFile(path.join(root,'preview.html'),value);
      for(const accept of ['gzip','identity']){
        const r=await fetch(server.url+'preview.html',{headers:{'Accept-Encoding':accept}});
        assert.equal(await r.text(),value);
        assert.equal(r.headers.get('content-encoding'),accept==='gzip'?accept:null);
      }
    }
    console.log('같은 길이와 다른 길이로 갱신 · 압축/원본 각 3회 일치');
  }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
