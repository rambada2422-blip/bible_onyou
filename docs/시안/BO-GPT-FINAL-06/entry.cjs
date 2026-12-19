const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const [url,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    for(const [w,h] of [[390,844],[320,568],[844,390]]){
      const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      await p.goto(url+'/index.html');
      await p.locator('#title-main').waitFor();
      await p.evaluate(()=>document.fonts.ready);
      const capture=async name=>{await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))));await p.screenshot({path:path.join(out,w+'-'+name+'.jpg'),quality:91});};
      await capture('표지');
      if(w===390)for(const [id,name] of Object.entries({choeon:'최온',hyu:'휴',onwoo:'온우'}))await p.getByRole('button',{name:name+' 선택 화면 열기'}).screenshot({path:path.join(out,id+'-cover.png')});
      await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();
      await capture('선택');
      await p.getByRole('button',{name:'출발 준비 완료'}).tap();
      await capture('시간표');
      await p.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
