// node tools/test/third/field3d.js [사진 폴더] [녹화 폴더]
// 새 사용자. 화면과 키보드로 이동·촬영하고 진단 함수로 결과만 읽는다.
const check = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const out = process.argv[2] || 'dist/check/field3d';
const record = process.argv[3];
const viewport = process.env.FIELD_LANDSCAPE?{width:568,height:320}:{width:390,height:844};
async function visit(browser, origin, route) {
  const page = await browser.newPage({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce',
    recordVideo:record?{dir:record,size:viewport}:undefined});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(35000);
  const btn = name=>page.getByRole('button',{name,exact:true});
  const shot = name=>page.screenshot({path:path.join(out,'3D-'+route+'-'+name+'.png')});
  const body = ()=>page.locator('body').innerText();
  const t = Date.now(), trace = label=>console.log(route,label,Date.now()-t,'ms');
  const view = ()=>page.evaluate(()=>BO3D.debug.view());
  const clues = ()=>page.evaluate(()=>BO3D.debug.clues());
  try {
    const prologue = route==='첫탐사';
    await page.goto(origin+'/web3d/index.html'+(prologue?'?mission=prologue':''));
    trace('첫 로드');
    if(prologue){
      for (const label of ['8~10세','11~13세','14~19세'])await btn(label).waitFor();
      await btn('소리 끄기').tap();
      await shot('00-나이');await btn('8~10세').tap();
      await page.locator('.cam3').waitFor();
      console.log(await body());
      await page.getByRole('button',{name:/가방/}).tap();
      await btn('담던 풍경으로 돌아가기').waitFor();await shot('01-가방');
      await btn('담던 풍경으로 돌아가기').tap();
      await btn('소리 켜기').waitFor();
      await page.reload();await btn('이어서 탐험하기').tap();
      await btn('소리 켜기').waitFor();await shot('02-복귀');
      if(process.env.FIELD_WITNESS){
        await page.keyboard.down('w');
        try{await page.waitForFunction(()=>BO3D.horebCheck.flock()==='ok',null,{timeout:90000});}
        finally{await page.keyboard.up('w');}
        await page.locator('.cam3').tap();
        const picture=btn('사진에서 동물 찾기');
        await picture.waitFor();await shot('03-사진');
        await picture.press('Enter');
        // 화면 가운데 무리에서 키보드로 가로 방향을 조금씩 짚는다.
        for (const key of ['ArrowRight','ArrowRight','ArrowLeft','ArrowLeft','ArrowLeft','ArrowLeft']){
          if(!await picture.isVisible())break;
          await picture.press(key);await picture.press('Enter');
        }
        await btn('산기슭에서 무슨 일이 있었을까?').tap();
        await page.locator('.awe-on').waitFor();trace('지켜보기 시작');
        await btn('떨기나무 앞의 두 모습').waitFor({timeout:90000});trace('지켜보기 끝');
        await btn('떨기나무 앞의 두 모습').tap();
        await shot('04-처음');
        await btn('나중 모습 보기').tap();
        await btn('처음 모습 보기').waitFor();await shot('05-나중');
        await btn('그림 닫기').tap();await btn('내 사진을 가족 카드에 담기').tap();
        await btn('첫째 재앙으로').waitFor();await shot('06-가족');
      }
    }else{
      await btn('탐험 시작').waitFor();trace('첫 단추 표시');
      await page.locator('.tier').first().tap();trace('나이 선택');
      await btn('탐험 시작').tap();trace('시작');
      await btn(route).tap();
      if(route==='모세'){
        await btn('타임머신에 타기').waitFor();trace('아지트 단추 표시');
        await page.evaluate(()=>new Promise(resolve=>{
          let i=0;
          function next(){if(++i>16)resolve();else requestAnimationFrame(next);}
          requestAnimationFrame(next);
        }));
        console.log('첫 자리 16프레임', await page.evaluate(()=>[BO3D.debug.quality(),BO3D.debug.perf(16)]));
        await btn('타임머신에 타기').tap();
        await btn('밖으로 나가기').waitFor();await shot('01-아지트');
        check.doesNotMatch(await body(),/null|undefined|NaN/);
        await btn('밖으로 나가기').tap();
        const yaw=await view();
        await page.keyboard.down('q');
        await page.waitForFunction(prev=>BO3D.debug.view()>prev+.1,yaw);
        await page.keyboard.up('q');
        await page.keyboard.press('f');
        await btn('무리 쪽 바라보기').waitFor();
        const direction=btn('무리 쪽 바라보기');
        if (viewport.height===320) {
          const info=await direction.evaluate(el=>{
            const rect=el.getBoundingClientRect();
            const others=[...document.querySelectorAll('.toast3,.hud3 .row>*,.dex3,.den3,.hint')];
            return {control:[rect.x,rect.y,rect.width,rect.height],
              visible:document.elementFromPoint(rect.left+10,rect.top+20)?.closest('button')===el,
              overlaps:others.filter(n=>{
                const r=n.getBoundingClientRect();
                return r.width>0 && r.height>0 && r.bottom>rect.top && r.top<rect.bottom && r.right>rect.left && r.left<rect.right;
              }).map(n=>n.className)};
          });
          console.log('가로 방향 단추와 알림',info);
          check(info.visible);check.deepEqual(info.overlaps,[]);
        }
        await shot('02-시선');
        await direction.tap();
        check(!(await page.evaluate(()=>BO3D.debug.dex().includes('sheep'))));
        if (viewport.height===320) {console.log('가로 화면 방향 단추 통과');return;}
        await page.keyboard.down('w');
        try{
          await page.waitForFunction(()=>BO3D.horebCheck.flock()==='ok',null,{timeout:95000});
        }finally{await page.keyboard.up('w');}
        await shot('03-걸어서');
        await page.locator('.cam3').tap();
        await page.waitForFunction(()=>BO3D.debug.dex().includes('sheep'));
        await shot('04-사진');
      }else{
        await btn('둘러보자').tap();
        console.log('촬영 가능 여부',await page.evaluate(()=>BO3D.debug.jordanShots()));
        await page.locator('.cam3').tap();
        await page.waitForFunction(()=>BO3D.debug.clues().length);
        const first = await clues();
        console.log('첫 사진',first);
        await page.locator('.cam3').tap();
        await btn('다른 곳 바라보기').waitFor();
        const message=page.locator('.hud3 .toast3');
        await message.filter({hasText:'이미 찾은'}).waitFor();
        await shot('01-중복');
        await btn('다른 곳 바라보기').tap();
        check.deepEqual(await clues(),first);
        await page.locator('.dex3').tap();
        await page.locator('.dexcell .view-shot3').first().tap();
        await page.locator('dialog[open] img').waitFor();
        await shot('02-수첩');
        await page.keyboard.press('Escape');
        await page.locator('dialog[open]').waitFor({state:'detached'});
        const album=page.locator('.river-map3');
        await album.locator('summary').tap();
        await btn('둑의 왼쪽').tap();
        check.match(await album.innerText(),/다르게 보여요/);
        await shot('02a-지도오답');
        await btn('먼 건너편').tap();
        check.match(await album.innerText(),/1\/1/);
        await shot('02b-사진지도');
        await page.reload();await btn('이어서 탐험하기').tap();
        await page.locator('.dex3').tap();
        await album.locator('summary').tap();
        check.match(await album.innerText(),/1\/1/);
        await album.locator('.map-pin3.view-shot3').tap();
        await btn('사진 닫기').tap();
        await page.locator('.dexcell.ask').first().tap();
        await shot('03-방향');
        await btn('찾으러 가기').tap();
        check.deepEqual(await clues(),first);
        if (process.env.FIELD_SIGNAL) {
          await page.locator('.track3').waitFor({timeout:160000});
          await page.locator('.cam3').tap();
          await message.filter({hasText:'이미 찾은'}).waitFor();
          const gap=await message.evaluate(node=>{
            const signal=document.querySelector('.track3');
            return {gap:node.offsetTop-signal.offsetTop-signal.offsetHeight,signal:signal.innerText};
          });
          console.log('신호와 중복 안내 사이 간격',gap);
          check(gap.gap>=0 && gap.signal);
          await shot('04-거리신호');
        }
      }
    }
    check.deepEqual(errors,[]);
    check(await page.evaluate(()=>BO3D.debug.camera().finite));
    console.log(route,'UI 검증 통과');
  }catch(e){
    console.error(errors,await body());await shot('오류');throw e;
  }finally{await page.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    const origin=await gameOrigin(browser);
    for(const route of process.env.FIELD_ROUTE?[process.env.FIELD_ROUTE]:['모세','여호수아','첫탐사'])await visit(browser,origin,route);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
