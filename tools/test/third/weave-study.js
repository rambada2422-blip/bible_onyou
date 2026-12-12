// 천 관찰, 두 고리 걸기, 색실 찾기, 새 띠와 나중의 띠 대조. 화면 입력과 직접 주소 이외의 상태 준비는 하지 않는다.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const before=process.argv.includes('--before');
    const url=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [age,width,height] of [[0,390,844],[1,320,568],[2,1024,720],[0,568,320]]){
      if(before&&width!==390||process.env.SEA_WIDTH&&+process.env.SEA_WIDTH!==width)continue;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:age===1?'reduce':'no-preference',
        recordVideo:process.env.SEA_RECORD?{dir:process.env.SEA_RECORD,size:{width,height}}:undefined});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(19000);
      const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
      const hit=async(...names)=>{for(const name of names){const b=btn(name);if(age===2)await b.press('Enter');else await b.tap();}};
      const shot=async name=>{
        console.log(width,name);
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'실-'+width+'-'+name+'.jpg'),quality:92});
        const metrics=await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.scrollWidth-d.clientWidth));
        assert(metrics.every(v=>v<=1),'가로 넘침 '+metrics);
      };
      const title=btn('성막 천 살펴보기');
      try{
        await p.goto(url+'pillar');await q('.tier').nth(age).tap();await hit('출발 준비 완료');
        await p.goto(url+'tabernacle');
        await hit('성막 천 살펴보기');await shot('01-두묶음');
        const music=q('.cs-dialog .rs-music');
        if(await music.innerText()==='음악 듣기')await music.tap();
        if(await music.getAttribute('data-muted')!=='true')await music.tap();
        assert.equal(await music.getAttribute('data-muted'),'true');
        await hit('고리 있는 가장자리 확대');
        const slider=q('.cs-tools input');await slider.scrollIntoViewIfNeeded();
        const at=await slider.boundingBox();await p.touchscreen.tap(at.x+at.width*.5,at.y+at.height*.5);
        assert.equal(await q('.cs-frame').getAttribute('data-aligned'),'true');await shot('02-한번정렬');
        await hit('금 갈고리');await shot('03-한고리');await hit('구름 기록으로');
        await title.scrollIntoViewIfNeeded();const seen=await title.innerText();console.log(width,'첫 관찰의 표시',seen);await shot('04-구름에서');
        await hit('성막 천 살펴보기','위아래 고리도 걸어 보기');
        if(!before&&width===320){
          const hook=q('.cs-hook'),target=btn('아래 고리 걸기');
          await hook.scrollIntoViewIfNeeded();
          const current=await target.boundingBox(),a=await hook.boundingBox(),b=await q('.cs-frame').boundingBox();
          await shot('04b-고리전');
          const cdp=await p.context().newCDPSession(p);
          for(const [type,x,y] of [['touchStart',a.x+a.width/2,a.y+a.height/2],['touchMove',b.x+b.width/2,b.y+b.height/2],['touchEnd']]){
            await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
          }
          await cdp.detach();await shot('04c-가운데오답');
          assert.match(await q('.cs-help p').innerText(),/비어 있는/);
          const after=await target.boundingBox();
          console.log('아래 고리 y',current.y,after.y);
          assert(Math.abs(after.y-current.y)<1,'고리 좌표 유지');
        }
        await hit('아래 고리 걸기');await shot('05-진행');
        await hit('구름 기록으로');await title.scrollIntoViewIfNeeded();
        const half=await title.innerText();console.log(width,'부분 도전의 표시',half);await shot('06-구름에서');
        await hit('성막 천 살펴보기','위 고리 걸기');await shot('07-세고리');
        await hit('구름 기록으로');await title.scrollIntoViewIfNeeded();
        const done=await title.innerText();console.log(width,'완성 표시',done);await shot('08-구름에서');
        if(before){assert.equal(new Set([seen,half,done]).size,1);continue;}
        assert.equal(new Set([seen,half,done]).size,3);
        await hit('성막 천 살펴보기');const entry=q('.loom-open');
        assert.equal(await music.getAttribute('data-muted'),'true');
        await entry.tap();await shot('09-색실');
        const labels=['청색실','자색실','홍색실'],label=labels[age];
        await hit(labels[(age+1)%3]);
        assert.match(await q('.loom-note').innerText(),/이미 있는/);
        await shot('10-잘못고른실');
        await hit('실 · 출 36:8');
        await p.reload();await q('.wf-verse:focus').waitFor();
        assert.equal(await q('.wf-verse:focus').getAttribute('data-verse'),'36:8');
        assert.equal(await q('.wf-verse').count(),6);
        await shot('11-실근거');await hit('닫기','고리 · 출 36:11');
        assert.equal(await q('.wf-verse:focus').getAttribute('data-verse'),'36:11');
        await shot('12-고리근거');await hit('닫기',label);
        const loom=q('.loom-ready'),caption=q('.loom-frame figcaption');
        await loom.waitFor();await shot('13-도구');
        assert.equal(await music.getAttribute('data-muted'),'true');
        const count=3+age,want=['100','0111','01001'][age];
        const session=await p.context().newCDPSession(p);
        const touch=(type,at)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
        async function draw(start,end){
          if(age===2){
            for(let i=start;i<end;i++)await loom.press(want[i]==='1'?'ArrowUp':'ArrowDown');
            return;
          }
          await loom.scrollIntoViewIfNeeded();
          const r=await loom.boundingBox();
          const pos=i=>({x:r.x+r.width*(87+626*((age===1?count-1-i:i)+.5)/count)/800,y:r.y+r.height*(want[i]==='1'?.37:.63)});
          await touch('touchStart',pos(start));
          for(let i=start+1;i<end;i++){
            const from=pos(i-1),to=pos(i);
            for(let j=1;j<=7;j++)await touch('touchMove',{x:from.x+(to.x-from.x)*j/7,y:from.y+(to.y-from.y)*j/7});
          }
          await touch('touchEnd');
        }
        if(age===1){
          await hit('방향 바꾸기');await loom.tap();await hit('위로 통과');
          assert.match(await caption.innerText(),/왼쪽으로 1/);await hit('한 칸 풀기');
        }
        await draw(0,1);assert.match(await caption.innerText(),/1\//);
        if(age===2){
          await loom.press('Backspace');assert.ok(await loom.evaluate(l=>l===document.activeElement));
        }else await hit('한 칸 풀기');
        assert.match(await caption.innerText(),/0\//);
        await draw(0,1);await p.reload();await loom.waitFor();
        assert.match(await caption.innerText(),/1\//);await shot('14-중간재개');
        await draw(1,count);await q('.loom-frame .loom-sample').waitFor();
        const expected=label+' · '+Array.from(age===1?Array.from(want).reverse():want).map(bit=>bit==='1'?'위':'아래').join(' ');
        assert.equal(await caption.innerText(),expected);await shot('15-내표시');
        await hit('띠를 수첩에 꽂고 돌아가기','구름 기록으로');await title.scrollIntoViewIfNeeded();
        assert.match(await title.innerText(),/고리 세 곳 완료/);
        await title.locator('.loom-sample').waitFor();await shot('16-돌아온띠');
        await hit('수첩 열기');
        const stamp=q('.xt-study-visit .loom-stamp');
        await stamp.scrollIntoViewIfNeeded();assert.match(await stamp.innerText(),new RegExp(label.slice(0,-1)));await shot('17-띠수첩');
        const pressStamp=()=>age===2?stamp.press('Enter'):stamp.locator('canvas').tap();
        await pressStamp();await q('.loom-list').waitFor();await shot('17b-띠에서찾기');
        await hit('천 기록으로','기록으로 돌아가기');await q('.cs-dialog').waitFor({state:'detached'});
        assert(await stamp.evaluate(b=>b===document.activeElement));
        await hit('천 가장자리 살펴보기');await entry.tap();await shot('18-무늬문제');
        const matches=q('.loom-list button');
        const find=async good=>{
          const n=await matches.count();assert.equal(n,3);
          for(let i=0;i<n;i++){
            const match=matches.nth(i),text=await match.getAttribute('aria-label');
            if(text.endsWith(expected)===good){if(age===2)await match.press('Enter');else await match.tap();return;}
          }
          throw Error('내 무늬 선택지 없음');
        };
        await find(false);assert.match(await q('.loom-note').innerText(),/달라요/);await shot('19-다른길');
        await q('.loom-look summary').tap();await shot('20-단서대조');await p.reload();
        await q('.loom-list').waitFor();await find(true);
        assert.equal(await caption.innerText(),expected);await shot('21-다시찾기');
        await hit('띠를 수첩에 꽂고 돌아가기','기록으로 돌아가기');
        await q('.cs-dialog').waitFor({state:'detached'});await stamp.filter({hasText:'찾음'}).waitFor();
        await stamp.scrollIntoViewIfNeeded();assert.match(await stamp.innerText(),/찾음/);await shot('22-붙인띠');
        await pressStamp();await q('.loom-frame .loom-sample').waitFor();
        assert.equal(await caption.innerText(),expected);await shot('22b-띠직접');
        await hit('다른 실로 새로 짜기',labels[(age+1)%3]);
        await hit('천 기록으로','기록으로 돌아가기');await q('.cs-dialog').waitFor({state:'detached'});
        await pressStamp();await q('.loom-frame .loom-sample').waitFor();
        assert.equal(await caption.innerText(),expected);await shot('22c-지난무늬');
        await hit('짜던 띠 이어 하기');
        await hit('방향 바꾸기');
        for(let i=0;i<count;i++)await hit(i%2?'위로 통과':'아래로 통과');
        assert.match(await caption.innerText(),new RegExp(labels[(age+1)%3]));await shot('23-다른무늬');
        await p.keyboard.press('Escape');await q('.loom-dialog').waitFor({state:'detached'});
        assert.ok(await entry.evaluate(b=>b===document.activeElement));
        await p.keyboard.press('Escape');await q('.cs-dialog').waitFor({state:'detached'});
        assert.deepEqual(errors,[]);
      }catch(e){await shot('실패');console.error((await p.locator('body').innerText()).slice(-350));throw e;}
      finally{await p.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
