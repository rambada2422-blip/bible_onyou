// 홍해 본편에 손대지 않고 별도 답사에서 그림을 짚어 재입장과 반대 경로를 확인한다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [age,[width,height]] of [[390,844],[320,568],[1024,700]].entries()){
      if(process.argv[2]&&Number(process.argv[2])!==age)continue;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:age===1?'reduce':'no-preference'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(16000);
      const btn=name=>p.getByRole('button',{name,exact:true}),hit=name=>age===2?btn(name).press('Enter'):btn(name).tap();
      const modal=p.locator('.rs-lens'),stage=p.locator('.rs-near');
      async function shot(label){
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'물벽-'+width+'-'+label+'.jpg'),quality:88});
        assert.equal(await modal.evaluateAll(ds=>ds.some(d=>d.scrollWidth>d.clientWidth+1)),false);
      }
      async function close(){await modal.getByRole('button',{name:'돌아가기'}).tap();await modal.waitFor({state:'detached'});}
      const names=['올려다보는 아이','물벽의 물보라','마른 땅과 맨발','굽어지는 행렬'];
      const points=[[.25,.45],[.33,.17],[.61,.82],[.72,.51]];
      async function mark(n){
        const map=p.locator('.rs-horizon');await map.scrollIntoViewIfNeeded();
        const box=await map.boundingBox();
        await p.touchscreen.tap(box.x+box.width*points[n][0],box.y+box.height*points[n][1]);
        assert.equal(await modal.locator('.rs-lens-count strong').innerText(),names[n]);
        if(age===2){await stage.press('ArrowLeft');await stage.press('ArrowRight');await stage.press('Enter');}
        else await hit('이 모습 찍기');
        await btn(names[n]+' 사진 열기').waitFor();await shot('사진-'+n);
      }
      await p.goto(root+'pillar');await p.locator('.tier').nth(age).tap();await hit('출발 준비 완료');
      await p.goto(root+'redsea');await p.getByRole('heading',{name:'바다 앞에 갇히다'}).waitFor();
      await p.goto(root+'redsea-walk');
      await hit('친구 따라 걷기');await btn('최온과 함께 보기').waitFor();await hit('최온과 함께 보기');await shot('01-동행');
      await hit('사람들 곁으로');await hit('이 모습 찍기');
      assert.equal(await modal.locator('.rs-lens-photo').count(),0);
      await modal.locator('.rs-find-place').waitFor();await shot('02-안내');
      // 손가락으로 큰 그림을 움직였다가 작은 그림으로 새 위치를 고른다.
      await stage.scrollIntoViewIfNeeded();
      const box=await stage.boundingBox(),cdp=await p.context().newCDPSession(p);
      const previous=await stage.evaluate(e=>e.style.backgroundPosition);
      for(const [type,k] of [['touchStart',.4],['touchMove',.6],['touchMove',.76],['touchEnd',0]])
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:k?[{x:box.x+k*box.width,y:box.y+box.height*.5}]:[]});
      await cdp.detach();
      assert.notEqual(await stage.evaluate(e=>e.style.backgroundPosition),previous);
      const order=age===1?[3,2,1,0]:[0,1,2,3];
      await mark(order[0]);await mark(order[1]);await close();
      await p.goto(root+'redsea-drum');await btn('홍해 탐험 일지 열기').waitFor();
      await p.goto(root+'redsea-walk');await hit('지난 걸음부터 · 35%');
      assert.equal(await p.locator('.rs-range').inputValue(),'35');
      await hit('다시 둘러보기 · 2 / 4');await shot('03-복귀');
      await mark(order[2]);await mark(order[3]);await close();
      await hit('친구 따라 걷기');await btn('온우와 함께 보기').waitFor();await hit('온우와 함께 보기');
      await p.locator('.rs-range').press('End');await hit('건너온 바다 돌아보기');await hit('노랫소리를 따라가기');
      await hit('홍해 탐험 일지 열기');await p.reload();await hit('물벽 사이 사진 다시 보기');
      assert.equal(await modal.locator('.rs-lens-photo').count(),4);
      await hit(names[order[0]]+' 사진 열기');await shot('04-사진첩');
      await close();await hit('보던 탐험으로 돌아가기');
      await p.getByRole('heading',{name:'바다 앞에 갇히다'}).waitFor();
      assert.deepEqual(errors,[]);console.log(width,height,order,'드래그 · 사진 4장 · 지난 걸음 · 일지와 본편 분리 통과');
      await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
