// 8~10세의 본편은 한 역할로 끝낸다. 실제 화면에서 기둥 두 사진과 지도에 접힌 두 활동을 선택해 돌아온다.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [width,height] of [[390,844],[320,568],[1024,720],[568,320]]){
      if(process.env.SEA_WIDTH&&width!==Number(process.env.SEA_WIDTH))continue;
      const keyboard=width===1024,small=width===320;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:small?'reduce':'no-preference'});
      const cdp=await p.context().newCDPSession(p),errors=[];
      p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14000);
      const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true}),slider=name=>p.getByRole('slider',{name,exact:true});
      const act=node=>keyboard?node.press('Enter'):node.tap();
      const hit=async(...items)=>{for(const name of items)await act(btn(name));};
      const bar=q('.wf-live-stop>summary'),field=q('.wf-live-panel .wf-river-map');
      const touch=(type,at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
      async function shot(name){
        await p.waitForTimeout(100);
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'손길-'+width+'-'+name+'.jpg'),quality:89});
        const metrics=await p.evaluate(()=>[...document.querySelectorAll('.wf-live-panel,.wf-scroll,.pillar-pair,dialog[open]')].map(n=>n.scrollWidth-n.clientWidth));
        console.log(width,name,await bar.isVisible()?await bar.innerText():'',metrics.join(','));
        assert(metrics.every(v=>v<=1),'가로 넘침 '+metrics);
      }
      async function point(target,x=.5,y=.5){
        const r=await target.boundingBox();
        return {x:r.x+r.width*x,y:r.y+r.height*y};
      }
      async function drag(a,b){
        await b.scrollIntoViewIfNeeded();const from=await point(a),to=await point(b);
        await touch('touchStart',from);
        for(let j=1;j<=9;j++)await touch('touchMove',{x:from.x+(to.x-from.x)*j/9,y:from.y+(to.y-from.y)*j/9});
        await touch('touchEnd');
      }
      try{
        await p.goto(root+'pillar');await act(q('.tier').first());await hit('출발 준비 완료');
        if(small){
          await p.setViewportSize({width:360,height:740});
          for(const phase of ['cloud','fire']){
            const point=await q('#ex09-'+phase).evaluate(n=>{
              const pt=new DOMPoint(540,420).matrixTransform(n.getScreenCTM());
              return {x:pt.x,y:pt.y};
            });
            await p.touchscreen.tap(point.x,point.y);
            if(phase==='cloud')await hit('밤 풍경 보기');
          }
          assert.equal(await q('.pillar-stamp-cell.stamped').count(),2);
          assert.equal(await btn('두 장 포개기').count(),0);
          await shot('00-360-도장만');
          const lens=await btn('휴의 관찰경 열기').boundingBox();
          assert(lens.height>=44&&lens.y+lens.height<=(await q('.sheet-foot').boundingBox()).y+.5);
          await hit('낮 풍경 보기');
          await p.setViewportSize({width,height});
        }
        await hit('휴의 관찰경 열기');
        await slider('관찰경 시선').press('End');
        await hit('사진 찍기','광야로 돌아가기');
        assert.equal(await btn('두 장 포개기').count(),0);
        await hit('밤 풍경 보기','휴의 관찰경 열기');
        await slider('관찰경 시선').press('End');await hit('사진 찍기','광야로 돌아가기');
        await btn('두 장 포개기').scrollIntoViewIfNeeded();await shot('01-두장');
        await p.reload();await btn('두 장 포개기').waitFor();await shot('01b-재접속');
        const foot=await q('.sheet-foot').boundingBox();
        for(const node of [btn('휴의 관찰경 열기'),btn('두 장 포개기')]){
          const r=await node.boundingBox();
          assert(r.height>=44&&r.y>0&&r.y+r.height<=foot.y+.5,'고정 단추가 두 사진 입구를 가리지 않아야 함');
        }
        await hit('두 장 포개기');
        const split=slider('낮밤 비교선');assert.equal(await split.inputValue(),'50');
        assert.match(await q('.pillar-scale').innerText(),/← 밤 넓게.*낮 넓게 →/s);
        await split.press('Home');assert.match(await split.getAttribute('aria-valuetext'),/밤 100%/);await shot('02-밤');
        await split.press('End');assert.match(await split.getAttribute('aria-valuetext'),/낮 100%/);await shot('03-낮');
        await hit('광야로 돌아가기');await q('dialog.pillar-lens').waitFor({state:'detached'});
        await hit('광야 길 따라가기');await btn('다음').waitFor();

        await p.goto(root+'manna-rest');if(small){
          await hit('설정','소리 켜짐');await btn('소리 꺼짐').waitFor();await hit('닫기');
        }
        await act(q('.wf-pin'));await hit('접사 렌즈로 살펴보기');
        await bar.waitFor();await p.waitForTimeout(small?0:1800);await shot('04-두날');
        assert.match(await bar.innerText(),/두 몫 나누기.*맞춘 사진 0\/2/s);assert(await btn('읽어 줘').isVisible());
        await act(bar);await btn('오늘 그릇').waitFor();await shot('05-몫');
        if(small){
          await drag(btn('오늘에서 한 몫'),btn('오늘 그릇'));await shot('05b-같은그릇');
          const feedback=q('.wf-live-panel .wf-game-message'),r=await feedback.boundingBox();
          assert.match(await feedback.innerText(),/벌써/);
          assert(r.y+r.height<=height+.5,'작은 화면에서 잘못 놓은 이유를 읽을 수 있어야 함');
        }
        if(keyboard)await hit('내일 그릇');else await drag(btn('오늘 그릇'),btn('내일 그릇'));
        await btn('두 날의 사진 맞추기').waitFor();await act(bar);
        assert.match(await bar.innerText(),/두 몫 ✓.*맞춘 사진 0\/2/s);await shot('06-사진전');
        await act(bar);await hit('두 날의 사진 맞추기','거두는 사람들 고르기','일곱째 날 사진 놓기');
        assert.match(await q('.wf-live-panel .wf-game-message').innerText(),/거두/);await shot('07-다른날');
        if(keyboard)await hit('여섯째 날 사진 놓기');else await drag(btn('거두는 사람들 고르기'),btn('여섯째 날 사진 놓기'));
        assert.match(await bar.innerText(),/사진 1\/2/);await p.reload();await bar.waitFor();
        assert.match(await bar.innerText(),/사진 1\/2/);await shot('08-한장');
        await act(bar);await hit('진영의 장막 고르기','일곱째 날 사진 놓기');await shot('09-두장');
        await act(bar);assert.match(await bar.innerText(),/사진 2\/2/);await shot('10-사진후');

        await act(bar);await hit('사진 다시 섞기');
        assert.match(await bar.innerText(),/두 날 완료 ✓.*사진 0\/2/s);await shot('10b-다시사진');
        await hit('그릇으로 돌아가기','다시 해 보기');await p.reload();await bar.waitFor();
        assert.match(await bar.innerText(),/두 날 완료 ✓.*두 몫 나누기/s);await shot('10c-다시두몫');
        await hit('반석에서 흐른 물 답사하기','빈 항아리 살피기','기록하고 휴 부르기');
        await bar.waitFor();await p.waitForTimeout(small?0:1800);await shot('11-반석');
        assert(await btn('읽어 줘').isVisible());assert.match(await bar.innerText(),/물길 0\/2/);
        await act(bar);await hit('휴의 집음기 열기','물소리 남기기');await shot('12-소리오답');
        assert.match(await q('.wf-live-panel .wf-game-message').innerText(),/바위/);
        if(keyboard){
          const ear=slider('휴의 집음기 방향');await ear.press('Home');for(let j=0;j<6;j++)await ear.press('ArrowRight');
        }else{
          await field.scrollIntoViewIfNeeded();const pt=await point(field,.11,.22);await p.touchscreen.tap(pt.x,pt.y);
        }
        await hit('물소리 남기기','수첩의 물소리 듣기');await shot('13-집음기');
        await hit('물길 그리기로');
        const trace=[[.66,.82],[.62,.78],[.57,.74],[.53,.71],[.5,.67],[.46,.63],[.38,.62],[.33,.58],[.32,.54],[.26,.49],[.23,.46],[.18,.41],[.15,.38],[.13,.31],[.11,.22]];
        async function draw(points){
          await field.scrollIntoViewIfNeeded();
          for(let i=0;i<points.length;i++)await touch(i?'touchMove':'touchStart',await point(field,...points[i]));
          await touch('touchEnd');
        }
        if(keyboard)await hit('물 뜨는 자리부터','한 굽이 잇기','한 굽이 잇기');else await draw(trace.slice(0,7));
        const pending=await q('.wf-river-count').innerText();assert.match(pending,/%/);await shot('14-물길');
        await p.reload();await bar.waitFor();assert.match(await bar.innerText(),/물소리 ✓/);
        await act(bar);assert.equal(await q('.wf-river-count').innerText(),pending);
        if(keyboard)await hit('한 굽이 잇기','한 굽이 잇기','한 굽이 잇기');else await draw(trace.slice(5));
        await btn('반대로 그리기').waitFor();await shot('15-거슬러');
        assert.match(await bar.innerText(),/물길 1\/2/);
        await hit('반대로 그리기');
        if(keyboard)for(let i=0;i<5;i++)await hit('한 굽이 잇기');else await draw(trace.slice().reverse());
        await hit('흐름 다시 보기');assert.match(await bar.innerText(),/물길 2\/2/);await shot('16-정방향');
        await act(bar);await shot('17-두방향');
        // 띠를 닫은 'toggle' 알림이 작은 조작판을 비운 것을 본 뒤 띠를 다시 열고, 다시 연 알림이 조작판을 채운 뒤에 큰 창을 연다.
        // 다른 시험과 함께 돌아 알림이 큰 창보다 늦으면 작은 조작판이 큰 창 뒤에서 다시 채워져 '휴의 집음기 열기'가 두 개 잡혔다
        // (12-17 Claude, 3차 128개에서 세 번째 같은 실패. 게임은 그대로 두고 시험이 알림을 기다린다).
        await q('.wf-live-panel .wf-listener-toggle').waitFor({state:'detached'});
        await act(bar);await q('.wf-live-panel .wf-listener-toggle').waitFor();
        await act(q('.wf-map-stop [data-game="rock"]'));
        await hit('휴의 집음기 열기','수첩의 물소리 듣기');await shot('18-지도집음기');
        const caption=await q('.wf-dialog .wf-game-message').innerText();
        assert.match(caption,/반석에서 물이 솟아/);
        if(small)assert.match(caption,/소리가 꺼져/);
        await hit('닫기');await q('.wf-dialog').waitFor({state:'detached'});
        assert.match(await bar.innerText(),/물길 2\/2.*물소리 ✓/s);await act(bar);
        if(small){await hit('설정');await btn('소리 꺼짐').waitFor();await hit('닫기');}
        await hit('시내산 본편으로');
        assert.deepEqual(errors,[]);
      }catch(e){await shot('실패');console.error((await q('body').innerText()).slice(-370));throw e;}
      finally{await p.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
