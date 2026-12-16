// 광야 지도에서 추가 활동을 실제 입력으로 열고, 중간에 새로고침한 뒤 이어 간다.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [width,height] of [[390,844],[320,568],[1024,720]]){
      if(process.env.SEA_WIDTH&&Number(process.env.SEA_WIDTH)!==width)continue;
      const keyboard=width===1024;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
      const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
      const hit=name=>keyboard?btn(name).press('Enter'):btn(name).tap();
      const cdp=await p.context().newCDPSession(p);
      const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      p.setDefaultTimeout(14000);
      async function shot(name){
        const usage=await q('.wf-dialog-body').evaluate(el=>({
          count:[...el.querySelectorAll('button')].filter(n=>n.offsetWidth>0).length,
          letters:el.innerText.replace(/\s/g,'').length
        }));
        console.log(width,name,usage);assert(usage.count<=5);assert(usage.letters<=120);
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'물길-'+width+'-'+name+'.jpg'),quality:88});
        assert(await q('dialog[open]').evaluateAll(ns=>ns.every(d=>d.scrollWidth<=d.clientWidth+1)),name+' 가로 넘침');
      }
      async function center(n,x=.5,y=.5){
        const r=await n.boundingBox();
        return {x:r.x+x*r.width,y:r.y+y*r.height};
      }
      const touch=(type,at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
      async function drag(source,target,mid){
        await target.scrollIntoViewIfNeeded();
        const a=await center(source),b=await center(target);
        await touch('touchStart',a);
        for(let j=1;j<=8;j++){
          await touch('touchMove',{x:a.x+(b.x-a.x)*j/8,y:a.y+(b.y-a.y)*j/8});
          if(j===4&&mid)await shot(mid);
        }
        await touch('touchEnd');
      }
      const status=q('.wf-game-message');
      async function enter(id){
        await p.getByText('지도·놀이',{exact:true}).tap();
        await q('.wf-map-stop [data-game="'+id+'"]').tap();await status.waitFor({state:'attached'});
      }
      async function close(){
        await hit('닫기');await q('.wf-dialog').waitFor({state:'detached'});
      }
      async function imageTask(){
        await q('.wf-pin').tap();await hit('접사 렌즈로 살펴보기');
      }
      await p.goto(root+'pillar');await q('.tier').first().tap();await hit('출발 준비 완료');
      await p.goto(root+'manna');await imageTask();
      await p.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');await hit('알갱이 위치 기록');
      await enter('manna');await shot('01-들판');
      if(keyboard)await hit('휴 그릇');else await drag(q('.wf-game-art'),btn('휴 그릇'),'02-한몫');
      assert.equal(await q('.wf-supplied').count(),1);
      await hit('휴 그릇');assert.match(await status.innerText(),/빈 그릇/);
      await p.reload();await enter('manna');assert.equal(await q('.wf-supplied').count(),1);
      await shot('03-한그릇');
      await hit('최온 그릇');await hit('온우 그릇');assert.equal(await q('.wf-supplied').count(),3);
      await close();await hit('여섯째 날과 일곱째 날 답사하기');await imageTask();
      await enter('sabbath');await hit('오늘 그릇');assert.match(await status.innerText(),/두 몫/);
      if(keyboard)await hit('내일 그릇');
      else await drag(width===320?q('.wf-game-art'):btn('오늘 그릇'),btn('내일 그릇'),'04-오늘내일');
      await shot('05-내일');
      assert.match(await status.innerText(),/남겼어요/);await hit('두 날의 사진 맞추기');
      await shot('06-두장');
      const pictures=['거두는 사람들 고르기','진영의 장막 고르기'];
      const slots=['여섯째 날 사진 놓기','일곱째 날 사진 놓기'];
      const first=width===320?0:1;
      await hit(pictures[first]);await hit(slots[1-first]);assert.match(await status.innerText(),/언제/);
      await shot('07-다시보기');
      if(keyboard)await hit(slots[first]);else await drag(btn(pictures[first]),btn(slots[first]),'08-사진');
      assert.equal(await q('.wf-day-slot.wf-supplied').count(),1);
      await p.reload();await enter('sabbath');assert.equal(await q('.wf-day-slot.wf-supplied').count(),1);
      await shot('09-한장');
      await hit(pictures[1-first]);await hit(slots[1-first]);await shot('10-두날');
      assert.match(await status.innerText(),/두 배/);await hit('사진 다시 섞기');
      assert.equal(await q('.wf-day-card').first().innerText(),'거두는 사람들');
      await hit('그릇으로 돌아가기');await hit('두 날의 사진 맞추기');
      assert.equal(await q('.wf-day-slot.wf-supplied').count(),0);
      await close();await hit('반석에서 흐른 물 답사하기');
      await hit('빈 항아리 살피기');await hit('기록하고 휴 부르기');
      await enter('rock');await shot('11-그리기');
      const field=q('.wf-river-map');
      const points=[[.66,.82],[.62,.78],[.57,.74],[.53,.71],[.5,.67],[.46,.63],[.38,.62],[.33,.58],[.32,.54],[.26,.49],[.23,.46],[.18,.41],[.15,.38],[.13,.31],[.11,.22]];
      if(width===320)points.reverse();
      async function draw(points){
        await field.scrollIntoViewIfNeeded();
        for(let k=0;k<points.length;k++)await touch(k?'touchMove':'touchStart',await center(field,...points[k]));
        await touch('touchEnd');
      }
      if(!keyboard){
        await draw([[.8,.1]]);assert.match(await status.innerText(),/먼저/);
        await draw(points.slice(0,7));await draw([[.9,.2]]);assert.match(await status.innerText(),/벗어/);
      }else{
        await hit('물 뜨는 자리부터');await hit('한 굽이 잇기');await hit('한 굽이 잇기');
      }
      const progress=await q('.wf-river-count').innerText();console.log(width,progress);
      assert.match(progress,/물길 · [1-9]\d%/);await shot('12-여울');
      await p.reload();await enter('rock');assert.equal(await q('.wf-river-count').innerText(),progress);
      await shot('13-이어그리기');
      if(!keyboard)await draw(points.slice(5));
      else for(let j=0;j<3;j++)await hit('한 굽이 잇기');
      await btn('반대로 그리기').waitFor();await shot('14-물길');
      if(width===320)assert(await q('.wf-river-drop').isHidden());
      await hit('반대로 그리기');
      if(!keyboard)await draw(points.slice().reverse());
      else for(let j=0;j<5;j++)await hit('한 굽이 잇기');
      await btn('흐름 다시 보기').waitFor();await hit('흐름 다시 보기');await shot('15-반대로');
      assert.match(await q('.wf-game-tip').innerText(),/두 방향/);
      await close();await p.reload();await enter('rock');
      assert.match(await q('.wf-game-tip').innerText(),/두 방향/);
      await hit('다시 해 보기');await btn('반석부터').waitFor();await shot('16-다시');
      await close();await q('.wf-map-stop [data-game=rock]').scrollIntoViewIfNeeded();
      assert.match(await q('.wf-map-stop [data-game=rock]').innerText(),/✓/);
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
