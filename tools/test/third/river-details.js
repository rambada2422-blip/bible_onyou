// 왕궁의 둘째·셋째 영상을 실제 재생한 뒤 단서 사진 4장의 원본 크기와 표시 여부, 왕복 검증.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/third-photos');
const targets=process.argv.slice(3);
const errors=[];
async function check(browser,url,tag,chapter){
  const frog=chapter==='frogs';
  const p=await browser.newPage({viewport:frog?{width:390,height:844}:{width:320,height:568},hasTouch:true,isMobile:true});
  p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true});
  const shot=async id=>p.screenshot({path:path.join(out,tag+'-'+id+'.jpg'),quality:92});
  const verify=async(locator,name,width,height)=>{
    await locator.waitFor();await locator.scrollIntoViewIfNeeded();
    const info=await locator.evaluate(async img=>{
      await img.decode();
      const r=img.getBoundingClientRect();
      return {size:[img.naturalWidth,img.naturalHeight],width:r.width,x:r.left,max:innerWidth,embedded:img.src.startsWith('data:image/')};
    });
    assert.deepEqual(info.size,[width,height]);
    assert(info.width>=144&&info.x>=-1&&info.x+info.width<=info.max+1);
    await shot(name);console.log(tag,name,info);
  };
  try{
    await p.goto(url+'#palace-'+chapter);
    await button(frog?'갈대 줄기 살펴보기':'흙의 티끌 살펴보기').tap();
    await button('닫기').tap();
    if(frog)await p.locator('.palace-foot .onpaper').tap();
    await p.locator('.palace-option').last().tap();
    await p.locator('.palace-film-play').tap();
    const video=p.locator('.palace-picture video');
    await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);
    const duration=await video.evaluate(v=>v.duration);
    assert.equal(Math.round(duration),frog?52:41);console.log(tag,chapter,'영상 시작',duration);
    const end=frog?'[data-frog-view=kitchen]':'[data-dust-view=pen]';
    await p.locator(end).waitFor({timeout:105000});
    if(frog){
      await button('반죽판 위의 개구리').tap();
      await verify(p.locator('.frog-zoom'),'dough',216,144);
      await p.reload();await p.locator('.frog-zoom').waitFor();
      await button('부엌 전체 보기').tap();
      await button('화덕 앞의 개구리').press('Enter');
      await verify(p.locator('.frog-zoom'),'oven',243,162);
      await button('부엌 전체 보기').tap();
    }else{
      await button('어깨를 긁는 목자').tap();
      await verify(p.locator('[data-clue-photo=shoulder] img'),'shoulder',290,190);
      await p.reload();
      await button('몸을 비비는 염소').press('Enter');
      await verify(p.locator('[data-clue-photo=goat] img'),'goat',300,202);
      await p.locator('[data-clue-photo=shoulder] summary').tap();
      assert(await p.locator('[data-clue-photo=shoulder] img').isVisible());
    }
    assert.match(await p.locator('.pf-feedback').innerText(),/2\/2/);
    console.log(tag,chapter,'확대 사진 2종과 재접속 통과');
  }catch(e){
    await shot(chapter+'-error');console.error(e);errors.push(e.message);
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH});
  try{
    const o=await gameOrigin(browser);
    for(const target of targets.length?targets:['web','packed']){
      const url=target==='web'?o+'/index.html':target==='packed'?o+'/preview.html':target;
      assert.equal(new URL(url).hostname,'127.0.0.1');
      for(const chapter of ['frogs','dust'])await check(browser,url,target.startsWith('http')?'snapshot':target,chapter);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
