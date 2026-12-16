// 4판 기록 연결. 장면 입구, 단서 단추와 화면에 표시된 글을 사용하고 저장과 게임 시계를 바꾸지 않는다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const path=require('node:path'),fs=require('node:fs');
const out=process.env.SEA_EVIDENCE;
const before=process.argv.includes('--before');
const size=process.argv.includes('--small')?{width:320,height:568}:process.argv.includes('--desk')?{width:1210,height:800}:{width:390,height:844};
async function run(browser){
  const errors=[];
  const page=await browser.newPage({viewport:size,hasTouch:true,reducedMotion:size.width===320?'reduce':'no-preference',
    ...(process.env.SEA_VIDEO?{recordVideo:{dir:process.env.SEA_VIDEO,size}}:{})});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+(process.env.SEA_ENTRY||'/preview.html');
  console.log('Chromium',browser.version(),size,root,before?'기존':'개선');
  const get=s=>page.locator(s),b=name=>page.getByRole('button',{name,exact:true});
  const tap=async name=>size.width>800?b(name).press('Enter'):b(name).tap();
  const snap=async name=>{
    // 회전과 도장 표시가 끝난 다음에 증거를 남긴다.
    await page.evaluate(()=>Promise.allSettled(document.getAnimations().filter(a=>{
      const duration=a.effect?.getComputedTiming().endTime;return duration>0&&duration<=500;
    }).map(a=>a.finished)));
    if(out)await page.screenshot({path:path.join(out,'길잇기-'+size.width+'-'+name+'.jpg'),quality:88});
    assert(await page.evaluate(()=>[document.documentElement,document.querySelector('.xt-scroll')].every(e=>!e||e.scrollWidth<=e.clientWidth+2)),name+' 가로 넘침');
  };
  async function swipe(from,to,hold=0){
    const touch=await page.context().newCDPSession(page);
    const drag=(type,pts)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
    await drag('touchStart',[from]);
    if(hold)await page.waitForTimeout(hold);
    for(let i=1;i<=5;i++)await drag('touchMove',[{x:from.x+(to.x-from.x)*i/5,y:from.y+(to.y-from.y)*i/5}]);
    await drag('touchEnd',[]);await touch.detach();
  }
  async function middle(node){
    const r=await node.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};
  }
  const status=async()=>({counter:await get('.xt-boardlabel span').last().innerText(),line:await get('.xt-message').innerText()});
  try {
    await page.goto(root+'#exodus');await get('.xt-grid').waitFor();
    await snap('01-시작');
    await tap('끊긴 조각 찾기');
    const focus=get('.xt-hint');
    assert.equal(await focus.count(),1);
    const from=await middle(focus);
    console.log('처음',await status());
    await swipe(from,{x:from.x-33,y:from.y});
    console.log('왼쪽으로 밀기',await status());
    await snap('02-밀기');
    if(before){
      await get('.xt-cell.joined').first().tap();console.log('연결한 선 끊기',await status());await snap('03-끊기');
      await tap('끊긴 조각 찾기');const center=await middle(focus);
      const c=await page.context().newCDPSession(page);
      await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});await page.waitForTimeout(720);
      await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();
      console.log('720ms 길게 누르기',await status());await snap('04-길게누름');return;
    }
    const swiped=await status();assert.match(swiped.counter,/1번 돌림/);
    await tap('한 수 되돌리기');assert.match((await status()).line,/되돌렸어요/);
    await get('.xt-cell.joined').first().tap();console.log('연결한 선 끊기',await status());
    await tap('끊긴 조각 찾기');const center=await middle(focus),old=await status();
    await swipe(center,center,720);
    console.log('720ms 길게 누르기',await status());
    assert.equal((await status()).counter,old.counter);await snap('03-길게누름');
    await tap('한 수 되돌리기');assert.equal(await get('.xt-cell.joined').count(),2);
    await tap('진영 앞뒤 살피기');await tap('앞바다 보기');await tap('물가의 파도 표시');await tap('기록으로 돌아가기');
    await get('.xt-pin .xt-memory').waitFor();await snap('04-관찰사진');
    await tap('손으로 길 잇기');
    const at=await middle(focus),baseline=await status(),w=(await focus.boundingBox()).width;
    await swipe(at,{x:at.x,y:at.y-w*.52});
    assert.equal((await status()).counter,baseline.counter);
    await snap('04b-그리기실수');
    await swipe(at,{x:at.x+w*.52,y:at.y});
    assert.equal(await get('.xt-cell.joined').count(),3,'다음 칸으로 밀어 한 칸 더 연결');
    await snap('04c-바른연결');
    await tap('한 칸씩 돌리기');
    const entries=[
      ['바다 앞에 갇히다','바다 사이의 마른 길','소고를 든 미리암'],
      ['엘림의 샘과 종려나무','아침에 거두는 만나','바위에서 흐른 물'],
      ['십계명을 듣는 백성','시내산에서 맺은 언약','금송아지'],
      ['두 돌판을 들고 내려오는 모세','성막을 짓는 손길','장막 위에 머문 구름']
    ];
    for(let i=0;i<4;i++){
      await get('.xt-grid').scrollIntoViewIfNeeded();
      await snap('05-'+i+'판');
      let limit=40;
      while(await b('끊긴 조각 찾기').count()&&limit-->0){
        await tap('끊긴 조각 찾기');
        await focus.press(i===1?'ArrowLeft':i===2?'Enter':'ArrowRight');
      }
      assert(limit>0);console.log('완성',i+1,await status());
      assert.equal(await get('.xt-stamps details').count(),3);
      if(i===1)await page.reload();
      await snap('06-'+i+'완성');
      if(i<3)await tap('다음 장 펼치기');
    }
    await tap('내 수첩');await snap('07-수첩');
    await tap('이어서 보기 · 바다 앞에 갇히다');await tap('기록으로 돌아가기');
    await tap('열두 기록 복원하기');
    await tap(entries[0][2]);assert.match(await get('.xt-message').innerText(),/14:5/);
    await snap('08-틀린기록');
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const name=entries[i][j];
      if(j===0&&size.width===390){
        await b(name).scrollIntoViewIfNeeded();
        const pt=await middle(b(name)),dst=await middle(get('.xt-slot'));
        assert(dst.y>0,'끌어 놓을 칸을 스크롤 없이 접근');
        await swipe(pt,dst);
      }else await tap(name);
      if(j===0){
        assert.equal(await get('.xt-placed > li').count(),1);await snap('09-'+i+'복원');
        if(i===0){
          await tap('내 수첩');await b('복원 이어 하기 · 1 / 12').waitFor();await page.reload();await tap('복원 이어 하기 · 1 / 12');
          assert.equal(await get('.xt-placed > li').count(),1);
        }
      }
    }
    await get('.xt-restored').waitFor();await snap('10-복원완성');
    assert.deepEqual(errors,[]);console.log('길 잇기·복원 통과');
  }catch(e){
    console.error((await page.locator('body').innerText()).slice(-500));
    if(out)await page.screenshot({path:path.join(out,'길잇기-'+size.width+'-확인.jpg')});throw e;
  }finally{await page.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
