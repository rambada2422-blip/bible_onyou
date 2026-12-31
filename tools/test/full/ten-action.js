'use strict';
// node tools/test/full/ten-action.js <built site> [1 2 ... 10]
// Touch actual buttons in an isolated browser. The clock advances by 50ms per frame.
// No synthetic scores or actions are written into the adventure's save.
const {serve}=require('../third/site-server');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
const all=[1,2,3,4,5,6,7,8,9,10];
const wanted=process.argv.slice(3).map(Number);
const controls=['','.rw-air','.hb-spin','.yard-bound','.rw-air','.rw-air','.sp3-leap','.dew-wind','.sp3-leap','.atFly','.atFly'];
const success=(id,s)=>[0,s.airStep?.precision,s.whirls,s.boundCount,s.airStep?.precision,s.airStep?.precision,s.trick?.perfect,s.grove?.glides,s.trick?.perfect,s.landings,s.landings][id];

(async()=>{
 const server=await serve(path.resolve(process.argv[2]));
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
  for(const id of wanted.length?wanted:all){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(server.url+'preview.html?play='+id);
   await page.locator('.ex-launch').waitFor();
   await page.evaluate(async n=>{
    await BOSummer.warm(n).decode();
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>{
     if(fn.name!=='frame')return raf(fn);
     window.advance=fn;return -1
    };
    window.framesPlayed=0;
   },id);
   const tap=s=>page.locator(s).tap();
   const step=n=>page.evaluate(count=>{
    while(count-->0)window.advance(100+50*window.framesPlayed++);
   },n);
   await tap(id===7?'.ex-meadow':'.ex-launch');
   await step(7);
   await tap(controls[id]);
   await step(id===2?24:id===7?4:[1,4,5].includes(id)?10:8);
   if(id===2)await page.locator('.hb-branch').nth(1).tap();
   else await tap(controls[id]);
   await step(22);
   await tap('.ex-pause');
   const save=await page.evaluate(n=>JSON.parse(localStorage.getItem('bo:ex10:v1:run'+n)),id);
   assert.deepEqual(errors,[]);
   assert.equal(success(id,save.data),1,'scene '+id+' failed to earn its reward');
   if(id===3)assert.equal(save.data.got[0],3);
   if(id===10)assert.equal(save.score,2);
   console.log('PASS',id,save.elapsed,save.score);
   await page.close()
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

