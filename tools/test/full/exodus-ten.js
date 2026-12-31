'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../../..'),out=path.resolve(process.argv[2]||path.join(root,'dist/check/exodus-ten'));
fs.mkdirSync(out,{recursive:true});
(async()=>{
const server=await serve(path.resolve(process.argv[3]||path.join(root,'dist',fs.readFileSync(path.join(root,'dist/site-path.txt'),'utf8').trim())));
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
const errors=[],tag='ten';
try{
for(let size of process.argv.slice(4).length?process.argv.slice(4):['390x844','1280x750','320x568','844x390','568x320']){
 const [width,height]=size.split('x').map(Number);
 const p=await browser.newPage({viewport:{width,height},isMobile:width<960,hasTouch:true});
 p.setDefaultTimeout(8500);p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message.slice(0,130))});p.on('response',r=>{if(r.status()>=400){errors.push(r.status());console.log(r.status(),r.url().slice(-65))}});
 const wait=t=>p.waitForTimeout(t),l=q=>p.locator(q),tap=q=>l(q).tap(),snap=async k=>{await wait(130);await p.screenshot({path:out+'/'+tag+'-'+size+'-'+k+'.png'})};
 try{
 await p.goto(server.url);await p.evaluate(()=>localStorage.setItem('bo:ex10:unrelated','untouched'));await p.evaluate(()=>document.fonts.ready);await snap('title');await tap('#ex-open');await snap('menu');assert.equal(await l('.ex-card').count(),10);
 for(let n of [1,4,5,3,2,6,7,8,9,10]){
   await tap('[data-scene="'+n+'"]');if(n===1||n===3)await snap(n+'info');
   if([1,4,5].includes(n)){
    assert.equal(await l('.ex-actor').count(),3);
    await l('.ex-actor').nth(2).tap();assert.equal(await l('.ex-actor').nth(2).getAttribute('aria-pressed'),'true')
   }
   await tap('.ex-launch');await l('.ex-host').waitFor();await wait(450);
   if(n===1||n===4||n===5){await tap('.rw-right');await tap('.rw-action');await tap('.rw-left')}
   const box=await l('.ex-host').boundingBox();assert(box.height>=200);
   await snap(n);await tap('.ex-pause');await l('.ex-resume').waitFor();const remain=await l('.ex-strip time').innerText();await wait(130);assert.equal(await l('.ex-strip time').innerText(),remain);
   await tap('.ex-leave');const data=await p.evaluate(n=>JSON.parse(localStorage.getItem("bo:ex10:v1:run"+n)),n);if([1,4,5].includes(n))assert.equal(data.data.kid,2);assert(data.elapsed>0&&data.elapsed<40);
   console.log('OK',size,n,remain,data.score,Math.round(box.height));
   if(width===390){
    await p.evaluate(n=>{const key='bo:ex10:v1:run'+n,x=JSON.parse(localStorage.getItem(key));/* 종료 경계 시험. 600초 실시간 실행과 구별한다. */ x.elapsed=599.27;localStorage.setItem(key,JSON.stringify(x))},n);
    await tap('[data-scene="'+n+'"]');await tap('.ex-launch');await l('.ex-summary').waitFor();if(n===3)await snap('clear');await p.getByRole('button',{name:'목록',exact:true}).tap();
    assert(await p.evaluate(n=>localStorage.getItem('bo:ex10:v1:run'+n)===null&&!!localStorage.getItem('bo:ex10:v1:best'+n),n));
   }
 }
 if(width===390){
   await tap('.ex-postcard');await l('.ex-photo-crew').waitFor();await snap('award');
   assert.equal(await l('.ex-photo-kid').count(),3);await tap('.ex-finale .ex-nav')
 }
 assert.equal(await p.evaluate(()=>localStorage.getItem('bo:ex10:unrelated')),'untouched');await snap('post');await tap('.ex-heading button');await tap('#title-main');await l('.tier').first().waitFor();
 await p.goto(server.url+'?adventure=10');await l('.ex-hall').waitFor();assert.equal(await l('.ex-card').count(),10)
 }catch(e){await snap('error');console.log('ERROR',size,e.message.slice(0,250));errors.push(e.message)}
 await p.close()
}
console.log('ERRORS',errors.length);assert.equal(errors.length,0);
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
