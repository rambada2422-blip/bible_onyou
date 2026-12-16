// 그림 지도·입체 간 전환, 회전, 지도에서의 물건 직접 선택. 저장이나 좌표는 주입하지 않는다.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {gameOrigin}=require('../game-server');
const [file,out,kind='paper']=process.argv.slice(2);
const web=file.startsWith('http://127.0.0.1:');
(async()=>{
  const gl=kind==='switch',fallback=kind==='fallback';
  await fs.mkdir(out,{recursive:true});
  const engine=process.env.CHROMIUM_PATH;
  console.log('브라우저',engine||'Playwright Chromium','확인 항목',kind);
  const b=await chromium.launch({executablePath:engine||undefined,args:gl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']});
  try{
    const url=web?file:await gameOrigin(b)+'/goshen.html';
    const p=await b.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e);});
    p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
    p.setDefaultTimeout(35000);
    if(!web)await p.route(/\/goshen\.html(\?|$)/,r=>r.fulfill({path:file,contentType:'text/html;charset=utf-8'}));
    const shot=async name=>{
      const t=Date.now();
      await p.screenshot({path:path.join(out,name+'.png')});
      console.log('화면 저장',name,Date.now()-t,'ms');
    };
    const tap=name=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
    const seen=()=>p.evaluate(()=>JSON.parse(localStorage.bo_goshen_v1).run.seen);
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await shot('01-선택');await tap('소리 끄기');
    if(!fallback)await tap('가벼운 그림 지도');
    const start=Date.now();await tap(/8.*10세/);
    await p.locator('.gs-paper').waitFor();await p.locator('#gs-action').filter({hasText:'집 살펴보기'}).waitFor();
    console.log('그림 지도에서 집을 살피기까지',Date.now()-start,'ms');
    for(const [width,height] of [[320,568],[568,320],[390,844],[768,1024],[1366,768],[320,568]]){
      await p.setViewportSize({width,height});await p.waitForTimeout(250);
      const metrics=await p.locator('.gs-paper').evaluate(el=>({w:el.clientWidth,h:el.clientHeight,draw:el.width*el.height,overflow:document.body.scrollWidth-innerWidth}));
      assert.equal(metrics.w,width);assert.equal(metrics.h,height);assert(metrics.draw>10000&&metrics.overflow<=0);
      await shot('02-'+width);console.log(metrics);
    }
    // 320 화면의 첫 집 문과 처마를 직접 터치한다.
    await p.touchscreen.tap(103,195);
    await p.waitForFunction(()=>JSON.parse(localStorage.bo_goshen_v1).run.seen.house,null,{timeout:5000}).catch(async e=>{await shot('03-접촉오류');throw e;});
    await shot('03-집');
    await p.keyboard.down('ArrowRight');await p.waitForTimeout(760);await p.keyboard.up('ArrowRight');
    await p.waitForTimeout(200);await tap('탐험 수첩');await shot('04-수첩');
    if(gl){
      await tap('입체로 보기');await p.locator('.gs-paper').waitFor({state:'detached'});
      await p.locator('#gs-action').waitFor();await p.waitForTimeout(1200);await shot('05-입체');
      await tap('탐험 수첩');await tap('가벼운 그림 지도');
      await p.locator('.gs-paper').waitFor();await shot('06-다시지도');
    }else{
      if(fallback)assert.equal(await p.getByRole('button',{name:'입체로 보기'}).count(),0);
      await tap('탐사로 돌아가기');
    }
    await p.reload({waitUntil:'domcontentloaded'});await p.locator('.gs-paper').waitFor();
    await p.locator('#gs-action').waitFor();
    await p.waitForTimeout(300);await shot('07-복귀');
    const run=await p.evaluate(()=>JSON.parse(localStorage.bo_goshen_v1).run);
    assert((await seen()).house);assert(run.pos.x>-4.35);
    assert.equal(await p.locator('#gs-sound').getAttribute('aria-label'),'소리 켜기');assert.deepEqual(errors,[]);
    console.log('회전·직접 접촉·무음·걸은 자리와 기록 재개',kind,run.pos);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
