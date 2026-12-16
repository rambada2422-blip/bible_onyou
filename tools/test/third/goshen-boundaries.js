/* 지도와 숫자 나이가 다른 옛 기록의 고센 입장을 배포형 파일에서 따로 확인한다.
 * 전체 원본 검사(full/goshen-border.js)는 원래 순서와 제한 시간으로 별도 실행한다. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  try{
    const cases=[[14,'older'],[13,'middle'],[10,'young'],[11,'middle'],[17,'older'],[18,'older'],[19,'older'],[null,null]];
    const failed=[];
    for(const [age,expected] of cases){
      const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      const profile=age===null?{tier:'t3'}:{tier:'t3',profile:{age}};
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      const start=Date.now();page.setDefaultTimeout(18000);
      try{
        await page.addInitScript(s=>localStorage.setItem('bo_demo_v1',JSON.stringify(s)),profile);
        await page.goto(process.argv[2],{waitUntil:'domcontentloaded',timeout:60000});
        if(expected){
          await page.locator('#gs-action').waitFor();
          assert.equal(await page.evaluate(()=>JSON.parse(localStorage.bo_goshen_v1).tier),expected);
        }else{
          await page.getByRole('button',{name:/11.*13세/}).waitFor();
          assert(await page.locator('#gs-panel').isVisible());
        }
        assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.bo_demo_v1)),profile);
        assert.deepEqual(errors,[]);
        console.log(age??'나이 없음',expected||'선택 대기',Date.now()-start,'ms · 지도 보존');
      }catch(e){console.error(age,e.message,errors);failed.push(age);}
      finally{await page.close();}
    }
    assert.deepEqual(failed,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
