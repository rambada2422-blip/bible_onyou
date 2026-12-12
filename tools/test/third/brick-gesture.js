// node tools/test/third/brick-gesture.js <증거 폴더> [단일 HTML] [before]
// 수정 전 모드는 실제로 잘못 켜지던 표시와 위로만 당겨 성공하던 동작을 확인한다.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const {openOfflineBundle,watchOfflineRequests}=require('../game-server');
const [out,file='dist/expedition.html',mode]=process.argv.slice(2);
const before=mode==='before';
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({args:['--disable-webgl']});
  try {
    for(const tier of before?[2]:[2,1,3,0]){
      const size=tier===3?{width:1366,height:768}:tier===1?{width:568,height:320}:{width:320,height:568};
      const ctx=await browser.newContext({viewport:size,offline:true,hasTouch:tier!==3,
        isMobile:tier!==3,reducedMotion:tier===1?'reduce':'no-preference'});
      const errors=[],requests=watchOfflineRequests(ctx);
      ctx.on('weberror',e=>errors.push(e.error().message));
      ctx.setDefaultTimeout(16000);ctx.setDefaultNavigationTimeout(50000);
      const p=await openOfflineBundle(ctx,file,'#guided');
      const session=tier!==3 && await ctx.newCDPSession(p);
      const find=name=>p.getByRole('button',{name,exact:true});
      async function tap(...names) {
        for(const name of names) {
          if(session) await find(name).tap();
          else await find(name).press('Enter');
        }
      }
      const shot=async label=>p.screenshot({path:path.join(out,tier+'-'+label+'.jpg'),quality:82,timeout:40000});
      const center=async name=>{
        const b=await find(name).boundingBox();
        return {x:b.x+b.width/2,y:b.y+b.height/2};
      };
      async function move(name,to,highlight,passed,label){
        await find(name).scrollIntoViewIfNeeded();
        const a=await center(name);
        const d=Array.isArray(to)?{x:a.x+to[0],y:a.y+to[1]}:await center(to);
        if(session){
          for(let i=0;i<=8;i++){
            const point={x:a.x+(d.x-a.x)*i/8,y:a.y+(d.y-a.y)*i/8};
            await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[point]});
          }
        }else{
          await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(d.x,d.y,{steps:8});
        }
        await p.waitForTimeout(160);
        const lit=await p.locator('.guide-bed.ready').count()>0;
        if(label) await shot(label+'-놓기전');
        if(session) await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else await p.mouse.up();
        await p.waitForTimeout(240);
        const moved=!(await find(name).count());
        const notice=await p.locator(name==='벽돌' && moved ? '.panel h2' : '.notice').innerText();
        console.log(tier,name,to,'표시',lit,'완료',moved,notice);
        if(label) await shot(label+'-놓은뒤');
        assert.equal(lit,!!tier && highlight);
        assert.equal(moved,passed);
        if(!before && tier) assert.equal(lit,moved);
        if(!before && name==='반죽' && !passed) assert.match(notice,/오른쪽/);
      }
      if(tier)await tap(['','8~10세','11~13세','14~19세'][tier]);
      await tap('애굽 일터로 출발 →');
      await p.evaluate(()=>document.fonts.ready);
      if(tier===2)await move('짚단',[-70,0],before,false,'짚단반대쪽');
      if(!before && tier===2)await move('짚단',[96,-115],false,false,'짚단먼곳');
      await move('짚단','흙더미',true,true,tier===2?'짚단놓기':'');
      await move('반죽',[0,-74],false,before,'반죽위쪽');
      if(!before) {
        await move('반죽',[-46,0],false,false);
        if(tier===1) await tap('반죽','이기기');
        else await move('반죽',[46,0],true,true,'반죽오른쪽');
        await move('이긴 흙','나무틀',true,true);
        if(tier)await tap('나무틀 기울이기','친구 손');
        await move('벽돌',[0,-78],false,false);
        await move('벽돌','말림터',true,true);
        assert.equal(await p.locator('#count').innerText(),'1/9');
        if(tier>=2) {
          const shortcut=find(/홈으로 바로 보기/);
          const remake=async slot=>{
            await tap('원정 첫 화면',/흙을 빚는 손/,'짚단','흙더미','반죽','이기기','이긴 흙','나무틀');
            await tap('나무틀 기울이기','친구 손','강가에서 쓸 홈 파기','짚대',slot,'벽돌','말림터');
            await tap('이번 탐험으로 이 장 바꾸기','원정길로 돌아가기',/갈대 사이의 바구니/);
          };
          const low=async()=>{
            await tap('갈대 틈','관찰창','왼쪽 틈');
            assert.equal(await shortcut.count(),0);
          };
          const high=()=>tap('강둑','높은 둑','망원경','발걸음');
          const fit=slot=>tap('내 벽돌로 크게 보기','관찰대 다리',slot,'강둑 길로 돌아가기');
          await remake('오른쪽');
          await low();await fit('오른쪽');await high();
          await p.reload();await tap('떠난 현장 이어가기 →');
          for(const [width,height] of [[320,568],[568,320]]){
            await p.setViewportSize({width,height});
            await p.evaluate(()=>scrollTo(0,0));
            await shot(width+'-두선택');
            for(const label of ['내 벽돌로 크게 보기','오른쪽 홈으로 바로 보기']) {
              const r=await find(label).boundingBox();
              assert(r.width>=44 && r.height>=44 && r.x>=0 && r.y>=0 &&
                r.x+r.width<=width && r.y+r.height<=height,JSON.stringify({width,height,label,r}));
            }
          }
          await p.setViewportSize(size);
          await tap('오른쪽 홈으로 바로 보기');
          assert.equal(await p.locator('.guide-view-card .ridge').count(),1);
          await shot('바로관찰');
          await tap('강둑 길로 돌아가기','굽은 길','그늘길','누이 곁','누이가 데려온 어머니','바로의 딸');
          assert.equal(await p.locator('.guide-bank-record figure').count(),2);
          await tap('원정 첫 화면',/갈대 사이의 바구니/);
          await low();await high();
          assert.equal(await find('오른쪽 홈으로 바로 보기').count(),1);
          await shot('지난설치');
          await remake('왼쪽');
          await low();await high();
          assert.equal(await shortcut.count(),0);
          await shot('맞지않음');
          await fit('왼쪽');
          await tap('강둑','갈대 틈');
          assert.equal(await find('왼쪽 홈으로 바로 보기').count(),1);
          await shot('새로설치');
          await fit('왼쪽');
          assert.equal(await find('관찰 그림 다시 보기').count(),1);
          console.log('두 번째 그림에서 같은 자리만 재사용. 먼저 관찰, 다른 홈 차단, 직접 다시 끼우기와 즉시 관찰, 재방문·회전 통과');
        }
      }
      assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
