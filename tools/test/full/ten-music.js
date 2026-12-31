'use strict';
// node tools/test/full/ten-music.js <built site> [1 2 ... 10]
// Check real playback in one isolated, touch-enabled Chromium tab, using its own clock.
const {serve}=require('../third/site-server');
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), path=require('node:path');
const {createHash}=require('node:crypto'),fs=require('node:fs');

// Observe samples on the music branch without replacing or routing its output.
// Keep old elements until the test ends to detect audio surviving a scene change.
function observeMusic(){
 const sources=new WeakMap(),players=new Set();
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(destination,...rest){
  const result=connect.call(this,destination,...rest);
  if(this instanceof MediaElementAudioSourceNode&&this.mediaElement.matches('.ex-score-audio')){
   const meter=this.context.createAnalyser();
   meter.fftSize=2048;
   connect.call(destination instanceof GainNode?destination:this,meter);
   sources.set(this.mediaElement,meter);
  }
  return result;
 };
 document.addEventListener('play',e=>{
  if(e.target.matches?.('.ex-score-audio'))players.add(e.target);
 },true);
 window.musicTest={
  active:()=>Array.from(players).filter(a=>!a.paused).length,
  level(a){
   const meter=sources.get(a);
   if(!meter||meter.context.state!=='running')return 0;
   const wave=new Float32Array(meter.fftSize);
   meter.getFloatTimeDomainData(wave);
   return wave.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
  }
 };
}

(async()=>{
 const root=path.resolve(process.argv[2]);
 const stages=process.argv.slice(3).map(Number);
 if(!stages.length)stages.push(1,2,3,4,5,6,7,8,9,10);
 const digests=new Set(),served=new Set(),errors=[];
 const server=await serve(root);
 let browser;
 try{
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{
   const name=new URL(r.url()).pathname;
   if(name.includes('/score/')){if(r.ok())served.add(name);else errors.push(name+' '+r.status())}
  });
  await page.addInitScript(observeMusic);
  await page.goto(server.url+'preview.html?adventure=10');
  // Keep gameplay, real time and audio intact. Avoid software rasterization stalls in headless CI.
  await page.evaluate(()=>{
   const Renderer=THREE.WebGLRenderer;
   THREE.WebGLRenderer=class extends Renderer{constructor(...args){super(...args);this.render=()=>{}}};
  });
  const tap=selector=>page.locator(selector).tap();
  const paused=()=>page.waitForFunction(()=>musicTest.active()===0&&document.querySelector('.ex-score-audio')?.paused);
  const playing=after=>page.waitForFunction(t=>{
   const a=document.querySelector('.ex-score-audio');
   return a&&!a.muted&&a.volume>0&&!a.seeking&&a.currentTime>t&&a.readyState>=2&&
    musicTest.active()===1&&musicTest.level(a)>.0002;
  },after);
  const pos=()=>page.locator('.ex-score-audio').evaluate(a=>a.currentTime);
  const leave=async()=>{
   await tap('.ex-leave');
   await page.locator('.ex-hall').waitFor();
   assert.equal(await page.locator('.ex-score-audio').count(),0);
   assert.equal(await page.evaluate(()=>musicTest.active()),0,'music leaked into the menu');
  };
  const launch=async (id,alternate=false)=>{
   await tap('.ex-card[data-scene="'+id+'"]');
   await tap(alternate?'.ex-meadow':'.ex-launch');
   await page.locator('.ex-round').waitFor();
  };
  const save=id=>page.evaluate(n=>JSON.parse(localStorage.getItem('bo:ex10:v1:run'+n)),id);
  for(const id of stages){
   const file='assets/score/'+String(id).padStart(2,'0')+'.mp3';
   const digest=createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
   assert(!digests.has(digest),'track duplicated at '+file);digests.add(digest);
   await launch(id);
   await playing(.2);
   const clip=await page.locator('.ex-score-audio').evaluate(a=>({url:a.currentSrc,duration:a.duration,loop:a.loop}));
   assert.equal(new URL(clip.url).pathname,new URL(file,server.url).pathname);
   assert(served.has(new URL(clip.url).pathname));
   assert(clip.loop&&Number.isFinite(clip.duration)&&clip.duration>0);
   if(id===stages[0]){
    await page.locator('.ex-score-audio').evaluate(a=>{a.currentTime=a.duration-.35});
    await page.waitForFunction(()=>{
     const a=document.querySelector('.ex-score-audio');
     return !a.seeking&&a.currentTime<a.duration/2;
    });
    await playing(.2);
   }
   await tap('.ex-sound');await paused();
   const muted=await pos();
   await tap('.ex-sound');await playing(muted+.1);
   await tap('.ex-pause');await paused();
   const stopped=await pos();
   const previous=await save(id);
   assert.equal(previous.scene,id);
   if(id===stages[0]){
    await tap('.ex-music');
    assert.equal(await page.locator('.ex-music').getAttribute('aria-pressed'),'false');
    await tap('.ex-resume');
    await page.waitForFunction(()=>!document.querySelector('.ex-stop'));
    await paused();
    await tap('.ex-pause');await leave();
    await launch(id);await paused();
    await tap('.ex-pause');
    assert.equal(await page.locator('.ex-music').getAttribute('aria-pressed'),'false');
    assert((await save(id)).elapsed>=previous.elapsed);
    await tap('.ex-music');
   }
   await tap('.ex-resume');
   await playing(id===stages[0] ? .1 : stopped+.1);
   await tap('.ex-pause');await paused();await leave();
   assert((await save(id)).elapsed>=previous.elapsed);
   if(id===7){
    assert.equal((await save(id)).data.scouting,false);
    await launch(id,true);
    await playing(.2);
    assert.equal(await page.locator('.ex-score-audio').evaluate(a=>a.currentSrc),clip.url);
    await tap('.ex-pause');await paused();await leave();
    assert.equal((await save(id)).data.scouting,true);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',id,file,clip.duration.toFixed(2)+'s',digest.slice(0,10));
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

