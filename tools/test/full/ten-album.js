'use strict';
const {serve}=require('../third/site-server');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const s=await serve(path.resolve(process.argv[2])),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try {
 for(const [width,height] of [[390,844],[1300,860],[320,666],[740,340]]){
  const p=await b.newPage({viewport:{width,height},isMobile:width<900,hasTouch:true});
  const errs=[],reqs=[];
  p.on('pageerror',e=>{console.error(e);errs.push(e.message)});
  p.on('request',r=>{if(r.url().includes('/score/'))reqs.push(r.url().split('/').pop())});
  await p.addInitScript(()=>{const Original=window.Audio;window.Audio=class extends Original{constructor(...args){super(...args);window.monitored=this}}});
  await p.goto(s.url+'preview.html?adventure=10&music=4');
  await p.locator('.oa-gallery').waitFor({timeout:12000});
  await p.evaluate(()=>document.fonts.ready);
  const fit=async()=>assert.equal(await p.evaluate(()=>{const d=document.querySelector('.ex-ten');return d.scrollWidth<=d.clientWidth+1}),true);
  const snap=async k=>process.env.MUSIC_SHOTS&&p.screenshot({path:path.join(process.env.MUSIC_SHOTS,k+width+'.jpg'),quality:82});
  const click=async k=>p.locator('.oa-'+k).tap({timeout:4000});
  await fit();assert.equal(reqs.length,0);
  await click('play');await p.waitForFunction(()=>window.monitored.currentTime>0.1);
  const playing=async(n)=>p.waitForFunction(i=>!window.monitored.paused&&window.monitored.currentSrc.endsWith('/score/'+String(i).padStart(2,'0')+'.mp3')&&window.monitored.currentTime>.09,n,{timeout:5000});
  await playing(4);await snap('album-');await click('play');assert.ok(await p.evaluate(()=>monitored.paused));
  await click('next');await playing(5);await click('prev');await playing(4);
  await click('loop');assert.ok(await p.evaluate(()=>monitored.loop));await click('loop');
  await p.locator('.oa-seek').fill('23');assert.ok(await p.evaluate(()=>monitored.currentTime>22));
  await p.evaluate(()=>monitored.currentTime=monitored.duration-.18);await playing(5);
  await p.locator('.oa-track').nth(9).tap();await playing(10);
  await click('game');await p.locator('.ex-launch').waitFor({timeout:5000});
  assert.ok(await p.evaluate(()=>monitored.paused&&!monitored.getAttribute('src')));
  await p.getByRole('button',{name:'목록',exact:true}).tap({timeout:5000});
  await p.locator('.oa-launch').waitFor();await fit();await snap('shelf-');await click('launch');
  await click('play');await playing(1);await p.keyboard.press('Escape');
  await p.locator('.oa-launch').waitFor({timeout:5000});
  assert.ok(await p.evaluate(()=>monitored.paused));assert.deepEqual(errs,[]);
  console.log('PASS album',width,height,reqs.length);
  await p.close();
 }
 }finally{await b.close();s.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

