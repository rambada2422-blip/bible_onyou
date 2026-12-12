/* 갈대섬 물살 연습에서 두 길을 배달해 우표와 서로 다른 왕궁 기록을 확인한다. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const [entry,out,mode]=process.argv.slice(2);
  const browser=await chromium.launch();
  try{
    const root=entry==='--web'?(await require('../game-server').gameOrigin(browser))+'/index.html':entry;
    const url=root+'?course=rapids#nile';
    for(const [width,height] of [[390,844],[320,568],[740,360],[1366,768]]){
      const touch=width<1000;
      const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:width===320?'reduce':'no-preference'});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(15000);
      const loc=s=>page.locator(s);
      const button=name=>page.getByRole('button',{name,exact:typeof name==='string'});
      const hit=async name=>{if(touch)await button(name).tap();else await button(name).click();};
      const steer=async route=>{
        for(const dir of route){
          const [word,arrow]={U:['위','Up'],D:['아래','Down'],L:['왼쪽','Left'],R:['오른쪽','Right']}[dir];
          if(touch)await hit(word+' 방향으로 노 젓기');else await page.keyboard.press('Arrow'+arrow);
        }
      };
      const shot=name=>page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:90});
      const save=()=>page.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).nileCourier);
      try{
        await page.goto(url);
        await hit('물살 연습');await steer('UUURRR');
        await page.reload();await hit('항해 이어가기');await steer('RRRDDD');
        await page.getByText('갈대 우편 도착!',{exact:true}).waitFor();
        await shot('갈대');const first=await save();
        assert.equal(first.best['practice-flower'],12);
        if(mode!=='--before'){
          await hit(/나루 우체통/);
          const input=loc('.courier-spool input');
          await input.press('Home');assert.match(await loc('.courier-spool output').innerText(),/^0 \/ 12칸 · 탐험 일지/);
          for(let i=0;i<6;i++)await input.press('ArrowRight');
          assert.match(await loc('.courier-spool output').innerText(),/^6 \/ 12칸 · 갈대 우편/);
          await hit('배 우표');assert.equal((await save()).letters,0);
          await shot('오답');await hit('갈대 우표');await shot('편지1');
          assert.match(await loc('.courier-card').innerText(),/짚/);
          await hit('배달 결과로');await page.reload();await hit(/나루 우체통 · 1\/2/);
          assert.match(await loc('.courier-card').innerText(),/짚/);await page.keyboard.press('Escape');
          await loc('.courier-mail').waitFor({state:'hidden'});
        }
        await hit('다시 배달하기');await steer('R');await hit('물때 넘기기');await steer('RRRRR');
        assert((await save()).practice.arrived);
        await shot('지름길');
        if(mode!=='--before'){
          await hit(/나루 우체통/);await hit('배 우표');
          assert.match(await loc('.courier-card').innerText(),/강 둘레/);
          await shot('편지2');
          assert.equal(await loc('.courier-mail').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
          await hit('갈대 우표');assert.match(await loc('.courier-card').innerText(),/짚/);
          assert.match(await loc('.courier-spool output').innerText(),/^12 \/ 12칸 · 갈대 우편/);
          await shot('다시갈대');
          await hit('배 우표');assert.match(await loc('.courier-card').innerText(),/강 둘레/);
          assert.match(await loc('.courier-spool output').innerText(),/^6 \/ 6칸 · 탐험 일지/);
          await hit('배달 결과로');
          const end=await save();assert.equal(end.letters,3);
          assert.equal(end.best['practice-flower'],12);assert.equal(end.best['practice-letter'],7);
          assert.equal(end.best['express-stamp'],undefined);
          // 이전 저장처럼 경로가 없거나 잘못된 경우에도 실제 배달과 개인 최고 기록은 남는다.
          for(const legacy of [null,'rrrrrrr','u'.repeat(257)]){
            await page.evaluate(value=>{
              const s=JSON.parse(localStorage.bo_demo_v1);
              if(value)s.nileCourier.practice.course=value;else delete s.nileCourier.practice.course;
              localStorage.bo_demo_v1=JSON.stringify(s);
            },legacy);
            await page.reload();await hit(/나루 우체통 · 2\/2/);
            assert.equal(await loc('.courier-spool input').count(),0);
            await hit('갈대 우표');
            assert.match(await loc('.courier-spool output').innerText(),/^12 \/ 12칸 · 갈대 우편/);
            assert.deepEqual((await save()).best,end.best);
            await hit('배달 결과로');
          }
        }else assert.equal(await loc('.courier-open').count(),0);
        console.log(width,height,mode==='--before'?'원래 두 배달 완료·우편함 없음':'두 기록·우표·6칸 되짚기·재개·이전 기록 통과');
        assert.deepEqual(errors,[]);
      }catch(e){await shot('실패');console.log((await loc('body').innerText()).slice(-260),errors);throw e;}
      finally{await page.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
