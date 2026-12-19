const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs/promises');
const {pressClay,deliver}=require('../크리스마스_최종품질검증_GPT/verify.cjs');
const [before,after,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--disable-webgl']});
  try{
    for(const [i,url] of [before,after].entries()){
      const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      await p.goto(url+'/index.html');await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();await p.locator('.char').first().tap();
      await p.getByRole('button',{name:'출발 준비 완료'}).tap();await p.locator('#hub-goshen').tap();
      await p.waitForFunction(()=>!document.querySelector('#village-shell')?.open && /3D|수첩/.test(document.querySelector('#rd-toast')?.textContent));
      await pressClay(p);await deliver(p);await p.locator('#rd-act').tap();await p.getByRole('button',{name:'관찰 렌즈',exact:true}).waitFor();
      await p.screenshot({path:path.join(out,(i?'after':'before')+'.jpg'),quality:91});
      await p.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
