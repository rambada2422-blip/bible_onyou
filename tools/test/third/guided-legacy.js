// 보조 회귀 검사. 빈 수첩은 UI로, 사진·장단·장막이 없던 이전 수첩은 모의 저장으로 검증한다.
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const { chromium }=require('playwright');
const { openOfflineBundle,watchOfflineRequests }=require('../game-server');
const [out,file='dist/expedition.html']=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    const ctx=await browser.newContext({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568},reducedMotion:'reduce'});
    ctx.setDefaultTimeout(12000);
    ctx.setDefaultNavigationTimeout(45000);
    const requests=watchOfflineRequests(ctx), errors=[];
    ctx.on('weberror',e=>errors.push(e.error().message));
    const p=await openOfflineBundle(ctx,file,'#guided');
    const tap=async(...names)=>{for(const name of names) await p.getByRole('button',{name,exact:true}).tap();};
    const shot=async name=>{
      await p.screenshot({path:path.join(out,name+'.png')});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    };
    const routes=['young','middle','older'];
    for(const [i,route] of routes.entries()) {
      await tap(['8~10세','11~13세','14~19세'][i]);
      assert.equal(await p.locator('#count').innerText(),'0/9');
      assert(await p.locator('.route button').last().isDisabled());
      await tap('애굽 일터로 출발 →');
      assert.equal(await p.locator('#game h1').innerText(),'흙을 빚는 손');
      await tap('원정 첫 화면');
      console.log('새 수첩',route,'#guided 직접 열기, 0/9, 1번 입장, 9번 잠김');
    }
    for (const [i,route] of routes.entries()) {
      const records=Array.from({length:8},()=>({memory:''}));
      const previous={v:1,records,progress:{step:0},sound:false};
      const archive={v:1,records:[],progress:{step:0},sound:false,route,guides:{[route]:previous}};
      await p.evaluate(data=>localStorage.setItem('onyou.exodus.expedition.v1',JSON.stringify(data)),archive);
      await p.reload();
      await tap('떠난 현장 이어가기 →');
      for(let camp=0;camp<4;camp++) {
        const fast=camp%2?'별빛 따라 두 걸음':'햇볕 길 두 걸음';
        const slow=camp%2?'일행과 천천히':'그늘 길 한 걸음';
        await tap(fast,slow);
        const message=await p.locator('.feedback-row').innerText();
        assert.match(message,i===0?/최온의 메모/:/천천히/);
        await tap('야영 수첩 보기');
        assert.match(await p.locator('.notice').innerText(),[/최온의 메모/,/휴의 메모/,/온우의 메모/][i]);
        await shot(route+'-'+(camp+1)+'-힌트');
        if (!camp) await tap('벽돌 기록');
        if (camp===1) {
          if (i===2) {
            await tap('부엌 사진','야영 수첩 보기');
            assert.match(await p.locator('.notice').innerText(),/부엌까지 찾음 · 다음은 마당/);
            await shot(route+'-부엌뒤');
          }
          await tap('마당 사진');
          if (i) {
            await tap('야영 수첩 보기');
            assert.match(await p.locator('.notice').innerText(),/마당까지 찾음 · 다음은 강가/);
            await shot(route+'-마당뒤');
            await tap('강가 사진');
          }
        }
        if (camp===2) {
          assert.match(await p.locator('.notice').innerText(),/연습 장단/);
          await tap('짧게','길게');
        }
        if (camp===3) await tap('짐','해 장막');
      }
      await p.reload();
      await tap('완성한 수첩 열기');
      const notes=await p.locator('.guide-recall').innerText();
      assert.match(notes,/새로 정한 해 장막/);
      assert.match(notes,/연습 장단/);
      assert.equal(await p.locator('.entry').count(),9);
      assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem('onyou.exodus.expedition.v1')).guides[key].records.slice(0,8),route),records);
      await p.locator('.guide-recall').scrollIntoViewIfNeeded();
      await shot(route+'-완료');
      await tap('닫기');
      console.log('모의 옛 수첩',route,'직행 8/9 → 9/9, 네 야영 수첩·사진 대체 그림·연습 장단·새 장막, 앞 여덟 장 불변');
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
