'use strict';
const {chromium}=require('playwright'),fs=require('fs'),assert=require("node:assert/strict"),path=require('path');
const {serve}=require('../third/site-server');
const solutions=[[0],[0,1],[0,1,2],[1,2,3,4],[0,2],[0,1,2],[1,2,3,4],[0,1,2,3,4],[1,2,3],[0,2,3,4],[0,1,3,4,5],[0,1,2,3,4,6]];
const root=path.resolve(__dirname,'../../..'),out=path.resolve(process.argv[2]||path.join(root,'dist/check/prism'));
fs.mkdirSync(out,{recursive:true});
(async()=>{
 let tag='prism';
 const server=await serve(path.resolve(process.argv[3]||path.join(root,'dist',fs.readFileSync(path.join(root,'dist/site-path.txt'),'utf8').trim())));
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});let errors=[];
 try{
 for(let [w,h] of [[390,844],[1280,750],[320,568],[844,390],[568,320],[360,740],[1024,768]]){
  const size=w+'x'+h;let p=await b.newPage({viewport:{width:w,height:h},isMobile:w<960,hasTouch:true,reducedMotion:w===390?'no-preference':'reduce'});
  p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push('runtime '+e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  let l=q=>p.locator(q),tap=q=>l(q).tap();
  async function snap(id){await p.waitForTimeout(180);await p.screenshot({path:out+'/'+tag+'-'+size+'-'+id+'.png'})}
  const check=async(i)=>{const g=await p.evaluate(()=>{const p=document.querySelector('.optic');return [p.scrollWidth-p.clientWidth,p.scrollHeight-p.clientHeight]});if(g.some(x=>x>2)) console.log("overflow",size,i,g)}
  try{
   await p.goto(server.url);await p.evaluate(()=>document.fonts.ready);await snap('start');await tap('#title-more > summary');await tap('.prism-door');
   await l('.op-glass').first().waitFor();await check(0);await snap('first');
   await tap('.op-glass');await l('.op-continue').waitFor();await tap('.op-continue');await snap('menu');
   let full=w===390||w===1280||w===320;
   for(let i=1;i<(full?12:3);i++){
    if(i===1||i%4===0)await l('.op-step').nth(i).tap();
    if(i===1){await l('.op-glass').nth(1).tap();await p.getByRole('button',{name:'한 수 뒤로'}).tap()}
    if(i===6||i===11)await snap('lv'+i);
    for(let n of solutions[i])await l('.op-glass').nth(n).tap();
    await l('.op-continue').waitFor();await check(i);
    if(i===2||i===11)await snap('won'+i);
    await tap('.op-continue');
   }
   if(full){
    assert.equal(await l('.op-got').count(),12);assert.match(await l('.optic-total').textContent(),/36 \/ 36/);
    await snap('all');
    await tap('.op-daily');
    for(let i=0;i<9;i++){if(await l('.op-continue').count())break;await tap('.op-suggest');await tap('.op-halo')}
    await tap('.op-continue');
    await p.getByRole('button',{name:'나가기',exact:true}).tap();
    await l('.earned-2').waitFor();await p.reload();await l('.earned-2').waitFor();await snap('restored');
    await tap('#title-more > summary');await tap('.prism-door');assert.equal(await l('.op-got').count(),12);await p.getByRole('button',{name:'나가기',exact:true}).tap()
   }else await p.getByRole('button',{name:'나가기',exact:true}).tap();
   await tap('#title-main'); await l('.tier').first().tap(); await tap('.entry-setup > .btn.wide');await tap('.prism-hub');
   console.log('PASS',size,full?12:3,'stages');
  }catch(e){await snap('error');errors.push([size,e.message.slice(0,260)]);console.log(errors.at(-1))}
  await p.close();
 }
 console.log('issues',errors.length);assert.equal(errors.length,0)
 }finally{server.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

