const fs=require("node:fs"), path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../third/site-server');
const root=path.resolve(__dirname,'../../..');
const src=path.resolve(root,'dist',fs.readFileSync(path.join(root,'dist/site-path.txt'),'utf8').trim());
const sizes=[[390,844],[568,320],[320,568],[1280,750],[844,390],[360,740]];
const out=path.resolve(process.argv[2]||path.join(root,'dist/check/atlas-hunt'));
fs.mkdirSync(out,{recursive:true});
let problems=[];
(async()=>{
const server=await serve(process.argv[3]||src);
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
for(const [width,height] of sizes) {
 const tag=width+'x'+height;
 const ctx=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const p=await ctx.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>problems.push(tag+' '+e.message));p.on('response',r=>{if(!r.ok()&&r.status()!==206) problems.push(tag+' HTTP '+r.status()+' '+r.url().slice(0,85))});
 async function snap(id){if(width===390||width===568||width===1280||width===320){await p.waitForTimeout(180);await p.screenshot({path:path.join(out,'hunt-'+tag+'-'+id+'.png')})}}
 const L=s=>p.locator(s);
 const tap=s=>L(s).tap();
 try{
 await p.goto(server.url,{waitUntil:'load'});
 await tap('#title-main');await L('.tier').first().tap();await tap('.entry-setup > .btn.wide');await tap('.atlas-hunt');
 const getGame=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>!k.startsWith('bo:atlas:')).sort().map(k=>[k,localStorage.getItem(k)]));
 const initial=await getGame();await snap('album');
 for(const [n,list] of [[0,[5,1,3]],[1,[0,2,4]],[2,[7,6,8]]]) {
 await L('.hunt-stamp').nth(n).tap();
 for(const [j,id] of list.entries()){
 if(n===1)await tap('.hunt-next');
 if(j===0)await snap('r'+n);
 if(j===0&&n===0){await L('.hunt-spot').nth(4).tap();await tap('.hunt-hint');await L('.hunt-marker').waitFor();await snap('clue')}
 const overflow=await p.locator('.hunt-dialog').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
 if(overflow.some(x=>x>1))problems.push(['overflow',tag,n,j,overflow]);
 await L('.hunt-spot').nth(id).tap();
 await L('.hunt-marker.found').waitFor();
 if(n===2&&j===2)await snap('prize');
 await tap('.hunt-next');
 }
 }
 assert.equal(await L('.hunt-stamp[data-ink=yes]').count(),3);await snap('won');
 await tap('.star-bonus');
 const stages=[[1,2,0,3,4,5,0],[0,1,2,3,4,2,0,3],[2,4,1,3,0,1,2,3,4,0]];
 for(const [i,steps] of stages.entries()){
  const node=n=>L('.star-node').nth(n);
  if(i===0){
   await node(3).tap(); assert.equal(await L('.star-plane .lit').count(),0);
   await node(1).tap();await tap('.star-undo');assert.equal(await L('.star-plane .lit').count(),0);
   await tap('.hunt-hint');await L('.lead').waitFor();
  }
  if(i===1)await snap('star');
  const over=await L('.hunt-dialog').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
  if(over.some(x=>x>1)) problems.push(['star-overflow',tag,i,over]);
  for(const [j,n] of steps.entries()){
   await node(n).tap();
   assert.equal(await L('.star-plane .lit').count(),j+1,'stage '+i+' step '+j);
  }
  if(i===2)await snap('constellation');
  if(i===0) {await tap('.hunt-exit');await p.reload();await tap('#title-main');await tap('.atlas-hunt');await tap('.star-bonus')}
  else await tap('.hunt-next');
 }
 await L('.star-postcard').waitFor();await snap('card');
 await tap('.hunt-next');
 await tap('.hunt-exit');assert.deepEqual(await getGame(),initial);
 await p.reload();await L('.entry-title[data-sky=night]').waitFor();await snap('night');
 await tap('.sky-switch');await L('.entry-title[data-sky=day]').waitFor();
 await tap('#title-main');await tap('.atlas-hunt');assert.equal(await L('.hunt-stamp[data-ink=yes]').count(),3);
 await tap('.hunt-exit');await p.getByRole('button',{name:'단계',exact:true}).tap();await L('.tier').nth(1).tap();await tap('.entry-setup > .btn.wide');await tap('.atlas-hunt');
 assert.equal(await L('.hunt-stamp[data-ink=yes]').count(),0);
 console.log('PASS',tag,'nine spots + three constellations + sky + replay + hints + core save isolation + tier separation');
 }catch(e){problems.push([tag,e.message.slice(0,300),await p.locator('body').innerText().then(t=>t.slice(0,60))]);await snap('error')}
 await ctx.close();
}
console.log('ISSUES',JSON.stringify(problems));assert.equal(problems.length,0);console.log('atlas-hunt: no errors')
}finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
