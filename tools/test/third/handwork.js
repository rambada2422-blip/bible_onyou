// 두 돌판과 성막 천의 조작·기록 복귀. 직접 입장 이외에는 화면 입력만 사용한다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const origin=process.env.SEA_ORIGIN||await gameOrigin(browser);
    const root=origin+'/preview.html#';
    const before=process.argv.includes('--before');
    for(const [age,[width,height]] of [[390,844],[320,568],[1024,720]].entries()){
      if(process.env.SEA_WIDTH&&width!==Number(process.env.SEA_WIDTH))continue;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:age===1?'reduce':'no-preference'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14500);
      const btn=name=>p.getByRole('button',{name,exact:true});
      const hit=name=>age===2?btn(name).press('Enter'):btn(name).tap();
      const q=s=>p.locator(s);
      const snap=async name=>{
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'손길-'+width+'-'+name+'.jpg'),quality:88});
        assert(await p.locator('dialog[open]').evaluateAll(ns=>ns.every(n=>n.scrollWidth<=n.clientWidth+1)),name+' 가로 넘침');
        console.log(width,name);
      };
      async function drag(a,b,wait=0){
        const touch=await p.context().newCDPSession(p);
        const move=async(type,k)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:k===null?[]:[{x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}]});
        await move('touchStart',0);
        if(wait)await p.waitForTimeout(wait);
        for(let i=1;i<=5;i++)await move('touchMove',i/5);
        await move('touchEnd',null);await touch.detach();
      }
      async function point(n,x=.5,y=.5){const r=await n.boundingBox();return {x:r.x+r.width*x,y:r.y+r.height*y};}
      await p.goto(root+'pillar');await q('.tier').nth(age).tap();await hit('출발 준비 완료');
      if(!process.argv.includes('--cloth')){
        await p.goto(root+'tablets');await hit('산 아래 백성');await snap('01-초점');
        await p.reload();assert.equal(await q('.ts-count').innerText(),'내 관찰 0 / 3');
        await hit('산 아래 백성 수첩에 찍기');
        if(!before){await hit('백성의 눈길 따라가기');await p.waitForTimeout(920);await snap('02-눈길');}
        else await hit('모세의 얼굴');
        await hit('모세의 얼굴 수첩에 찍기');
        await hit('두 돌판');await hit('두 돌판 수첩에 찍기');await snap('03-사진');
        if(!before){
          await hit('온우의 빈칸 · 0 / 3');
          const slots=q('.ts-blank');
          if(!age){
            const from=await point(btn('모세의 얼굴 사진 고르기'));
            await drag(from,await point(slots.first()));
            assert.match(await q('.ts-result').innerText(),/다른 사진/);await snap('04-오답');
            await drag(from,await point(slots.nth(1)));
          }else{
            await hit('모세의 얼굴 사진 고르기');await slots.nth(1).press('Enter');
          }
          assert.equal(await q('.ts-blank:disabled').count(),1);
          await p.reload();await q('.ts-sheet[open]').waitFor();
          assert.equal(await q('.ts-blank:disabled').count(),1);await snap('05-재개');
          await hit('산 아래 백성 사진 고르기');await slots.last().tap();
          await hit('두 돌판 사진 고르기');await slots.first().tap();
          await btn('같은 사진 다시 잇기').waitFor();await snap('06-완료');
          await hit('앞선 기록 · 언약 두루마리');
          const verse=q('[data-verse="24:4"] span').first();await verse.scrollIntoViewIfNeeded();
          if(age===0){const pt=await point(verse,.22,.32);await drag(pt,pt,530);}
          else await hit('4절에 책갈피 꽂기');
          assert.equal(await btn('4절에 책갈피 꽂기').getAttribute('aria-pressed'),'true');await snap('07-언약');
          await p.reload();await q('.xt-covenant-open').waitFor();
          assert.equal(await btn('4절에 책갈피 꽂기').getAttribute('aria-pressed'),'true');
          await hit('닫기');await btn('언약 책갈피 · 출 24:4').waitFor();await hit('관찰경으로');
          await btn('온우의 빈칸 · 3 / 3').waitFor();
          await p.goto(root+'covenant');await hit('두 돌판 사진 잇기 · 출 34장');await hit('온우의 빈칸 · 3 / 3');
          await hit('언약 책갈피 · 출 24:4');await hit('닫기');await hit('관찰경으로');
          await hit('기록으로 돌아가기');await snap('08-양방향');
          await hit('길 잇기 수첩');await p.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
          assert.match(await q('.xt-study-visit').innerText(),/빈칸 · 3\/3/);
          await hit('두 돌판 그림 살펴보기');await p.reload();await btn('온우의 빈칸 · 3 / 3').waitFor();
          await hit('기록으로 돌아가기');await snap('08b-사진수첩');
        }
      }
      if(!process.argv.includes('--tablet')){
        await p.goto(root+'curtains');
        const frame=q('.cs-frame');await frame.scrollIntoViewIfNeeded();
        if(age===2){
          await hit('고리 있는 가장자리 확대');
          for(let i=0;i<4;i++)await frame.press('ArrowDown');
        }else await drag(await point(frame,.73,.36),await point(frame,.66,.5));
        await snap('09-처음쓸기');
        if(!before){
          assert.equal(await frame.getAttribute('data-view'),'edge');
          assert.equal(await frame.getAttribute('data-aligned'),'true');
          await hit('위로');assert(await btn('금 갈고리').isHidden());await snap('10-어긋남');
          await hit('아래로');await btn('금 갈고리').waitFor();
          if(!age){
            await drag(await point(btn('금 갈고리')),await point(frame,.155,.255));
            assert.equal(await frame.getAttribute('data-view'),'edge');
            await drag(await point(btn('금 갈고리')),await point(frame,.5,.5));
          }else await hit('금 갈고리');
          await hit('위아래 고리도 걸어 보기');await snap('11-두곳');
          const order=age===1?['위','아래']:['아래','위'];
          if(age===2)await hit(order[0]+' 고리 걸기');
          else await drag(await point(btn('금 갈고리')),await point(btn(order[0]+' 고리 걸기')));
          assert(await btn(order[0]+' 고리 걸기').isHidden());
          await p.reload();await btn(order[1]+' 고리 걸기').waitFor();await snap('12-이음재개');
          await hit(order[1]+' 고리 걸기');await btn('세 곳 다시 잇기').waitFor();await snap('13-세곳');
          await hit('전체 그림');assert.match(await q('.cs-card figcaption').innerText(),/50개/);await snap('14-완성');
          await hit('길 잇기 수첩');await p.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
          assert.match(await q('.xt-study-visit').innerText(),/금 갈고리 · 세 곳/);
          await hit('천 가장자리 살펴보기');await p.reload();await hit('기록으로 돌아가기');await snap('15-천수첩');
        }
      }
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
