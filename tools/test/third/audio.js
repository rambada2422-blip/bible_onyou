'use strict';
// Local audio integrity playback bench. This tests the actual browser decoder, not loudspeakers or narration accuracy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const hash=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const {chromium}=require('playwright'),{serve}=require('./site-server');
const [site,out='dist/check/audio',filter='']=process.argv.slice(2);
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const root=path.resolve(__dirname,'../../../web/assets/audio');
  const source=new Map(fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.mp3')).map(f=>[hash(path.join(root,f)),f]));
  const manifest=JSON.parse(fs.readFileSync(path.join(site,'manifest.json')));
  const audio=manifest.files.filter(row=>row.file.endsWith('.mp3')).map(row=>({...row,name:source.get(row.sha256)}));
  assert.equal(audio.filter(row=>row.name).length,source.size);
  for(const a of audio)assert.equal(hash(path.join(site,a.file)),a.sha256);
  const list=audio.filter(a=>!filter||new RegExp(filter).test(a.name||a.file));
  assert(list.length);console.log('확인',source.size,'개 · 재생 대상',list.length);
  const server=await serve(site);
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const rows=[];
  try{
    const p=await b.newPage({viewport:{width:760,height:440}});
    await p.goto(server.url+'manifest.json',{waitUntil:'domcontentloaded'});
    await p.setContent('<!DOCTYPE html><html lang="ko"><title>음원 재생 검사</title><body><h1>음원 재생 검사</h1><button>재생 시작</button><p id="name"></p><audio controls></audio></body></html>');
    await p.evaluate(()=>{
      const player=document.querySelector('audio');
      const c=new AudioContext(),meter=c.createAnalyser();
      const src=c.createMediaElementSource(player);src.connect(meter);meter.connect(c.destination);
      const buf=new Float32Array(2048);meter.fftSize=buf.length;
      document.querySelector('button').onclick=()=>c.resume();
      window.testClip=async({url,name})=>{
        document.getElementById('name').textContent=name;
        const start=performance.now();
        let peak=0,samples=0,signal=0,seeked=false;
        const meterTick=setInterval(()=>{
          meter.getFloatTimeDomainData(buf);
          let max=0;for(const v of buf)max=Math.max(max,Math.abs(v));
          peak=Math.max(peak,max);samples++;if(max>.0001)signal++;
        },65);
        let timer;
        try{
          const done=new Promise((resolve,reject)=>{
            player.onseeking=()=>{seeked=true;};
            player.onended=resolve;
            player.onerror=()=>reject(Error('decode '+player.error?.message));
            timer=setTimeout(()=>reject(Error('timeout')),155000);
          });
          player.src=url;await player.play();await done;
          return {ended:player.ended,duration:player.duration,seconds:(performance.now()-start)/1000,rate:player.playbackRate,
            seeked,muted:player.muted,peak,samples,signal,context:c.state};
        }finally{clearTimeout(timer);clearInterval(meterTick);}
      };
    });
    await p.getByRole('button').click();
    for(const asset of list){
      const row={...asset,start:new Date().toISOString()};
      try{
        Object.assign(row,await p.evaluate(a=>window.testClip(a),{url:server.url+asset.file,name:asset.name||asset.file}));
        row.pass=row.ended&&!row.seeked&&!row.muted&&row.rate===1&&row.peak>.0001&&row.seconds+.32>=row.duration;
      }catch(e){row.pass=false;row.error=e.message.slice(0,240);}
      rows.push(row);console.log(rows.length,row.name,row.duration,row.peak,row.pass?'통과':'확인 필요');
      fs.writeFileSync(path.join(out,'오디오1배속.json'),JSON.stringify(rows,null,2));
    }
    console.log('전체',rows.length,'편',rows.reduce((v,row)=>v+(row.duration||0),0),'초 · 통과',rows.filter(r=>r.pass).length);
    assert(rows.every(row=>row.pass));
  }finally{await b.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
