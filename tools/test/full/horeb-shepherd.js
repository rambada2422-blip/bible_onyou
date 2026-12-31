'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const server=await serve(path.resolve(process.argv[2]||path.join(__dirname,'../../../dist',require('fs').readFileSync(path.resolve(__dirname,'../../../dist/site-path.txt'),'utf8').trim()))),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(23000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,500))});
 p.on('console',e=>{if(e.type()==='error')console.log('console',e.text().slice(0,340))});
 const url=server.url+'preview.html?adventure=2&v=valley';
 const key='bo:ex10:v1:run2',other='bo:ex10:v1:run1',otherData=JSON.stringify({scene:1,elapsed:99,score:711,data:{kid:0,d:177.3}});
 const saved={scene:2,elapsed:128.625,score:204,data:{kid:2,wave:3,total:13,found:1,cool:0,
  minute:{stage:3,quota:7,value:2},hero:{x:210,y:324},home:{x:210,y:106},
  herd:[{x:245,y:305,phase:1.4,bell:true,follow:false},{x:169,y:321,phase:.75,bell:false,follow:true},
        {x:103,y:181,phase:1.1,bell:false,follow:false},{x:322,y:166,phase:2.4,bell:false,follow:false}]}};
 await p.addInitScript(({key,other,saved,otherData})=>{
  if(!localStorage.getItem(other)){localStorage.setItem(key,JSON.stringify(saved));localStorage.setItem(other,otherData)}
 },{key,other,saved,otherData});
 const snap=async()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const pause=async()=>{await p.evaluate(()=>document.querySelector('.ex-pause').click());await p.locator('.ex-leave').waitFor();return snap()};
 const leave=async()=>{await p.locator('.ex-leave').tap();await p.locator('.ex-hall').waitFor()};
 const start=async()=>{
  const btn=p.locator('.ex-launch');await btn.waitFor();const title=await btn.innerText();assert.match(title,/이어서/);
  const data=await p.evaluate(k=>{document.querySelector('.ex-launch').click();return JSON.parse(localStorage.getItem(k))},key);
  await p.locator('.ex-host .hb3').waitFor();assert.equal(await p.locator('.hb-go').count(),1);return data;
 };
 function verify(record,base){
  assert.equal(record.elapsed,base.elapsed);assert.equal(record.score,base.score);
  for(const k of ['kid','wave','total','found','cool','minute','hero','home'])assert.deepEqual(record.data[k],base.data[k],k)
  assert.equal(record.data.herd.length,base.data.herd.length);assert.equal(new Set(record.data.herd.map(a=>a.id)).size,record.data.herd.length);
  for(let i=0;i<base.data.herd.length;i++){
   const a=record.data.herd[i];assert(Number.isInteger(a.id));for(const k of ['x','y','phase','bell','follow'])assert.equal(a[k],base.data.herd[i][k],k);
  }
 }
 await p.goto(url);const old=await start();verify(old,saved);console.log('PASS legacy',old.elapsed,old.score,old.data.herd.length,old.data.kid);
 await p.locator('.hb-call').tap();const called=await pause();assert.equal(called.data.herd.filter(x=>x.follow).length,2);
 const mark=await p.locator('.ex-strip time').innerText();await p.waitForTimeout(200);assert.equal(await p.locator('.ex-strip time').innerText(),mark);
 assert.deepEqual(await snap(),called);await leave();console.log('PASS whistle pause',mark,called.data.herd.length);
 await p.reload();verify(await start(),called);console.log('PASS saved reload');
 await p.locator('.hb-go').tap();
 await p.waitForFunction(()=>parseInt(document.querySelector('.ex-score').innerText,10)>=231,null,{timeout:40000});
 const arrived=await pause();assert.equal(arrived.data.herd.length,2);assert.equal(arrived.data.total,15);assert.equal(arrived.data.found,3);assert.equal(arrived.data.minute.value,4);
 assert.equal(arrived.data.kid,2);assert(arrived.elapsed>called.elapsed);assert.notEqual(arrived.data.hero.y,saved.data.hero.y);
 console.log('PASS delivery',arrived.elapsed,arrived.score,arrived.data.herd.length);
 await leave();await p.locator('[data-scene="2"]').tap();verify(await start(),arrived);await pause();await leave();
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),other),otherData);assert.deepEqual(errors,[]);console.log('PASS ALL old save, IDs, whistle, pause, two resumes, home, sibling record');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
