// 일반 경로와 수첩을 새 브라우저로 연다. --realtime은 두 영상의 재생 시각을 바꾸지 않는다.
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const runtime=process.argv.includes('--realtime');
const out=process.env.SEA_EVIDENCE;
const errors=[];
async function run(browser){
  const origin=process.env.SEA_ORIGIN||await gameOrigin(browser);
  const entry=origin+(process.env.SEA_ENTRY||'/preview.html');
  console.log('Chromium',browser.version(),entry,runtime?'1배속 전체 영상':'장면 선택');
  const options={viewport:{width:390,height:844},hasTouch:true};
  let page;
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.jpg'),quality:88});};
  const b=name=>page.getByRole('button',{name,exact:true});
  const touch=async name=>b(name).tap();
  async function go(hash,record=false,other={}){
    if(page)await page.close();
    page=await browser.newPage({...options,...other,...(record&&process.env.SEA_VIDEO?{
      recordVideo:{dir:process.env.SEA_VIDEO,size:options.viewport}
    }:{})});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(entry+'#'+hash);
    await page.evaluate(()=>document.fonts.ready);
  }
  const player=()=>page.locator('video.sea-film');
  const movie=()=>player().evaluate(v=>({at:v.currentTime,duration:v.duration,paused:v.paused,muted:v.muted,
    frame:v.getVideoPlaybackQuality?.().totalVideoFrames,dropped:v.getVideoPlaybackQuality?.().droppedVideoFrames}));
  const ready=()=>page.waitForFunction(()=>document.querySelector('video.sea-film')?.readyState>=2);
  const time=n=>page.waitForFunction(t=>document.querySelector('video.sea-film')?.currentTime>=t,n,{timeout:68000});
  const end=()=>page.waitForFunction(()=>document.querySelector('video.sea-film')?.ended,undefined,{timeout:68000});
  await go('redsea',true);
  const received=[];
  page.on('request',r=>{if(r.url().endsWith('.mp4'))received.push(r.url());});
  await shot('01-해안');assert.equal(received.length,0);
  await touch('홍해 횡단 영상 보기');await ready();
  let sample=await movie();console.log('처음 연 영상',sample);
  assert(sample.at<4&&sample.duration===48);
  assert.equal(await page.locator('.sea-caption h2').innerText(),'바로의 병거');
  const detail='건너는 행렬 자세히 보기';
  const y=(await b(detail).boundingBox()).y;
  await shot('02-첫재생');
  if(runtime){
    if(sample.paused)await touch('재생');
    await time(17);
  }else for(let i=0;i<3;i++)await touch('다음 장면');
  if(!(await movie()).paused)await touch('일시정지');
  const here=(await movie()).at;
  console.log('행렬 직전',here);
  assert(here>=17&&here<26);
  assert.equal((await b(detail).boundingBox()).y,y);
  await shot('03-행렬열림');
  await touch(detail);await ready();sample=await movie();
  assert(sample.duration===30&&sample.at<4);
  await shot('04-행렬첫장');
  if(runtime){
    if(sample.paused)await touch('재생');
    await end();console.log('행렬 끝',await movie());await touch('다시 재생');await time(.4);await touch('일시정지');
  }else{
    if(!sample.paused)await touch('일시정지');
    for(const [i,label] of ['가족','가축','짐','합류','대행렬'].entries()){
      await touch(label+', '+6*i+'초');
      assert(Math.abs((await movie()).at-6*i)<.1);
    }
  }
  await touch('아이 찾기');await shot('05-관찰경');
  await touch('양 사진 찍기');assert.equal(await page.locator('.rs-found').count(),0);
  await touch('아이 사진 찍기');await shot('06-사진성공');await touch('행렬로 돌아가기');
  await touch('홍해 영상으로 돌아가기');sample=await movie();console.log('홍해 복귀',sample);
  assert(sample.paused&&Math.abs(sample.at-here)<.15);
  if(runtime){await touch('재생');await time(26);}
  else await touch('다음 장면');
  assert.equal((await b(detail).boundingBox()).y,y);
  await shot('07-26초');
  if(runtime){await end();console.log('홍해 끝',await movie());await shot('08-끝');}
  await touch(detail);await ready();await touch('홍해 영상으로 돌아가기');
  await touch('처음부터 다시 보기');await time(.5);
  assert((await movie()).at<3);
  await touch('홍해 본편으로 돌아가기');
  await touch('뒤쪽 길 보기');await touch('앞바다 보기');await touch('모세가 전한 말 살피기');
  await touch('바다 가운데로');await shot('09-걷기');
  await touch('친구 따라 걷기');await b('최온과 함께 보기').waitFor();
  await shot('09-동행');await touch('최온과 함께 보기');
  await touch('친구 따라 걷기');await b('온우와 함께 보기').waitFor();
  await touch('온우와 함께 보기');await shot('09-관찰');
  await page.getByRole('slider').focus();await page.keyboard.press('End');
  await touch('건너온 바다 돌아보기');await touch('노랫소리를 따라가기');
  for(const name of ['가운데','가장자리','가운데'])await touch(name+' 치기');
  await touch('내 장단 듣기');await shot('10-내장단');
  await touch('홍해 탐험 일지 열기');await page.reload();
  await b('아이 · 다시 찾기').scrollIntoViewIfNeeded();await shot('11-일지');await touch('아이 · 다시 찾기');
  await touch('아이 사진 찍기');await touch('행렬로 돌아가기');await page.keyboard.press('Escape');
  await b('홍해 다시 목격하기').waitFor();
  for(const delay of [166,241,466]){
    await go('miriam-record');
    const pos=await b('미리암이 있는 물가로').boundingBox();
    const x=pos.x<102&&pos.x+pos.width>102?102:Math.round(pos.x+pos.width/2);
    const y=pos.y<542&&pos.y+pos.height>542?542:Math.round(pos.y+pos.height/2);
    const start=Date.now();
    await page.touchscreen.tap(x,y);await page.waitForTimeout(Math.max(1,start+delay-Date.now()));
    const elapsed=Date.now()-start;await page.touchscreen.tap(x,y);
    const feedback=await page.locator('.mr-status').innerText();
    console.log('미리암 수첩',{x,y,delay,elapsed,feedback});
    assert(!feedback.includes('이어서'));assert(await b('가운데 치기').isVisible());
    assert.equal(await page.locator('.cr-count').innerText(),'내 장단 0 / 3');
    await shot('12-연타'+delay);await touch('가운데 치기');await page.reload();
    assert.equal(await page.locator('.cr-count').innerText(),'내 장단 1 / 3');
  }
  await go('redsea',false,{reducedMotion:'reduce'});
  await touch('음악 듣기');await touch('음악 끄기');
  await touch('홍해 횡단 영상 보기');await ready();sample=await movie();assert(sample.paused&&sample.muted);
  await touch(detail);await ready();sample=await movie();assert(sample.paused&&sample.muted);
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');
  await b('홍해 횡단 영상 보기').waitFor();
  await page.close();assert.deepEqual(errors,[]);console.log('홍해·상세 행렬·관찰·장단·음소거·동작 줄이기 통과');
}
(async()=>{
  const executablePath=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  const browser=await chromium.launch({executablePath});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
