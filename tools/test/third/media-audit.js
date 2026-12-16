'use strict';
// Two local directory arguments, then an evidence directory. No network requests outside loopback.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./site-server');
const [older,site,out,mode]=process.argv.slice(2);
const sha=data=>createHash('sha256').update(data).digest('hex');
const output=(file,value)=>fs.writeFileSync(path.join(out,file),JSON.stringify(value,null,2)+'\n');
function inventory(dir){
  const bag=new Map();
  function add(file,bytes,mime){
    const hash=sha(bytes);
    if(!bag.has(hash))bag.set(hash,{sha256:hash,mime,bytes:bytes.length,files:[]});
    const exposed=bag.get(hash).files;
    if(!exposed.includes(file))exposed.push(file);
  }
  for (const file of fs.readdirSync(dir,{recursive:true}).sort()){
    if(!/\.(html|mp4|mp3|webp|jpg|png|woff2)$/.test(file))continue;
    const data=fs.readFileSync(path.join(dir,file));
    if(!file.endsWith('.html'))add(file,data,file.split('.').pop());
    else{
      const text=data.toString();
      const uris=/data:([\w+.-]+\/[\w+.-]+);base64,([a-zA-Z0-9+/]+=*)/g;
      for(const m of text.matchAll(uris)){
        if(m[2].length<64)continue;
        add(file+' (내장)',Buffer.from(m[2],'base64'),m[1]);
      }
    }
  }
  return bag;
}
function media(){
  const previous=inventory(older),next=inventory(site);
  const manifest=JSON.parse(fs.readFileSync(path.join(site,'manifest.json')));
  for(const {file,bytes,sha256} of manifest.files){
    const b=fs.readFileSync(path.join(site,file));
    assert.equal(b.length,bytes,file);assert.equal(sha(b),sha256,file);
  }
  const pairs=Array.from(previous.values(),item=>({...item,candidates:next.get(item.sha256)?.files||[]}));
  const missing=pairs.filter(x=>!x.candidates.length);
  output('기존내장과개별자산.json',pairs);
  output('기존미대응.json',missing);
  output('새자산.json',[...next.values()].filter(x=>!previous.has(x.sha256)));
  console.log('배포본 고유 자산',pairs.length,'후보',next.size,'같음',pairs.length-missing.length,'미대응',missing.length);
  const films=manifest.files.filter(x=>x.file.endsWith('.mp4')).map(row=>{
    const record=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height,nb_frames,avg_frame_rate','-of','json',path.join(site,row.file)]));
    return {...row,source:previous.get(row.sha256)?.files||[],duration:Number(record.format.duration),streams:record.streams};
  });
  output('영상사양.json',films);
  const retained=films.filter(f=>f.source.length);
  console.log('영상 원본 대조',retained.length,'편',retained.reduce((s,f)=>s+f.duration,0),'초');
  assert.equal(new Set(retained.map(f=>f.sha256)).size,17);
  // 변경 근거를 확인한 두 경우만 별도로 기록한다. 그 밖의 차이는 실패다.
  const approvedPairs={
    'e3c40c02172512203d9153c304e2da47a47adfdc1a1e422b12e1a23cb7992eef':'3b503a253fd205b9749929a07ad20f5425e64ee69bc77b954e794d8b0276a200', // favicon CRLF → LF
    'bd80673f711faf4bc8caf35480dceae66d8efebfc2318b22cb19603eaad9f378':'08451424b547e6be8d5cf3fe67f431de329cfb5d4454c7cdb4e080b80d93f385' // main 4548ecd, ex07-room
  };
  const gaps=missing.filter(item=>!next.has(approvedPairs[item.sha256]));
  console.log('차이 분석 완료',missing.length-gaps.length,'미확인 차이',gaps.length);
  if(gaps.length)process.exitCode=1;
  return films;
}
async function play(films){
  const server=await serve(site);
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const data=[];
  try{
    const p=await b.newPage({viewport:{width:960,height:540}});
    await p.goto(server.url+'manifest.json',{waitUntil:'commit'});
    await p.setContent('<!doctype html><html lang="ko"><title>영상 재생 검증</title><body style="margin:0;background:#000"><video controls playsinline muted style="width:100vw;height:100vh;object-fit:contain"></video>');
    p.setDefaultTimeout(120000);
    for(const film of films){
      const started=new Date().toISOString();
      const pending=p.evaluate(async url=>{
        const video=document.querySelector('video');
        const start=performance.now(),events=[],rates=[];
        const outcome=new Promise((resolve,reject)=>{
          video.onended=resolve;
          video.onerror=()=>reject(Error(video.error.message));
          setTimeout(()=>reject(Error('시간 초과')),110000);
        });
        for(const key of ['loadedmetadata','playing','waiting','seeking','ratechange','stalled','ended']){
          video['on'+key]=key==='ended'?video.onended:()=>{events.push({key,at:video.currentTime});};
        }
        video.ontimeupdate=()=>rates.push(video.playbackRate);
        video.src=url;video.muted=true;
        await video.play();await outcome;
        const stats=video.getVideoPlaybackQuality();
        return {elapsed:(performance.now()-start)/1000,duration:video.duration,ended:video.ended,
          played:Array.from({length:video.played.length},(_,i)=>[video.played.start(i),video.played.end(i)]),
          muted:video.muted,rates:[...new Set(rates)],events,frames:stats.totalVideoFrames,dropped:stats.droppedVideoFrames};
      },server.url+film.file);
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.85);
      await p.screenshot({path:path.join(out,path.basename(film.file,'.mp4')+'-재생.jpg'),quality:88});
      const row={file:film.file,started,...await pending};
      data.push(row);output('원속재생.json',data);
      console.log(row.file,row.ended,row.elapsed,row.frames,'누락',row.dropped);
      assert.deepEqual(row.rates,[1]);assert(row.ended&&row.frames>0&&row.played.length===1&&row.played[0][0]<.1);
      assert(row.elapsed>=row.duration-.3&&Math.abs(row.played[0][1]-row.duration)<.3);
    }
  }finally{await b.close();server.close();}
}
fs.mkdirSync(out,{recursive:true});
const films=media();
if(mode!=='inventory')play(films).catch(e=>{console.error(e);process.exitCode=1;});
