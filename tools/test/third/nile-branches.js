'use strict';
// 처음 네 물길의 최단 길과 선택 샛길, 우체통에서 남긴 두 표시를 실제 지도와 대조한다.
// 기본 실행은 화면만 조작한다. 인수 5번에 --fixtures가 있을 때만 마지막에 긴 저장과 손상된 저장도 넣어 본다.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const [dest='dist/check/nile-branches',video,entry,edge]=process.argv.slice(2);
const maps=[
  {quick:'uul',side:'drruulull',at:6,pin:1,first:4,clue:'떠가는 잎',x:3,y:2,w:5,h:5},
  {quick:'uuur',side:'ulludrrrruul',at:10,pin:1,first:8,clue:'수심 막대',x:4,y:3,w:6,h:5},
  {quick:'uruuull',side:'ldrruruluuull',at:4,pin:6,first:2,clue:'연못 사진',x:2,y:5,w:6,h:6},
  {quick:'uuuurr',side:'urrruurrulll',at:10,pin:6,first:7,clue:'등불 신호',x:5,y:2,w:7,h:6}
];
(async()=>{
  await fs.mkdir(dest,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium',args:['--disable-webgl']});
  try{
    const home=entry&&entry!=='-'?entry:await gameOrigin(browser)+'/nile.html';
    const recordVideo=video&&video!=='-'?{dir:video,size:{width:568,height:568}}:undefined;
    const context=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce',recordVideo});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(9000);
    p.on('pageerror',e=>errors.push(e.message));
    const button=name=>p.getByRole('button',{name,exact:typeof name==='string'});
    const hit=name=>button(name).tap();
    const $=selector=>p.locator(selector);
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1));
    const river=async()=>(await read()).nile;
    const mail=async()=>(await read()).nileCourier;
    const screen=async name=>{
      await p.waitForTimeout(recordVideo?390:80);
      await p.screenshot({path:path.join(dest,name+'.jpg'),quality:92});
    };
    const keys=async sequence=>{
      for(const letter of sequence){
        await p.keyboard.press(({l:'ArrowLeft',r:'ArrowRight',u:'ArrowUp',d:'ArrowDown'})[letter]);
        if(recordVideo)await p.waitForTimeout(180);
      }
      await p.waitForTimeout(130);
    };
    const arrive=()=>p.getByRole('heading',{name:'나루에 도착했어요!'}).waitFor();
    const chart=$('.river-canvas'),review=$('.river-entry[open] .river-branch-review');
    const retry=()=>hit('이 물길 다시 타기');
    async function point(x,y,w,h){
      await chart.scrollIntoViewIfNeeded();
      const r=await chart.boundingBox();
      await p.touchscreen.tap(r.x+(x+.5)*r.width/w,r.y+(y+.5)*r.height/h);
    }
    async function frame(){
      const [pan,buttons,gauge]=await Promise.all([
        $('.courier-spool canvas').boundingBox(),$('.courier-choices').boundingBox(),$('.courier-spool input').boundingBox()]);
      const {width,height}=p.viewportSize();
      for(const b of [pan,buttons,gauge])assert(b&&b.x>=0&&b.y>=0&&b.y+b.height<=height+1&&b.x+b.width<=width+1,JSON.stringify(b));
      assert(gauge.height>=44&&buttons.height>=44);
      assert(await $('.courier-mail').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    try{
      await p.goto(home+'?course=river');
      for(const [i,m] of maps.entries()){
        const label=(i+1)+'-'+m.clue+'-';
        const pair=async()=>(await river()).charts?.[i];
        await p.setViewportSize({width:320,height:568});
        await $('.river-name').waitFor();
        assert((await chart.getAttribute('aria-label')).includes(m.clue));
        await screen(label+'01-출항');
        await point(m.x,m.y,m.w,m.h);
        assert.match(await $('.river-goal').innerText(),/샛길/);
        if(!i){
          await point(1,3,5,5);await keys('rru');await keys('d');
          assert.match(await $('.river-goal').innerText(),/벗어/);
          await screen(label+'02-벗어남');await keys('lluuul');await arrive();
          assert(!(await pair()).side);
          await retry();
        }
        await keys(m.quick);
        await arrive();await p.reload();await arrive();
        assert.deepEqual(await pair(),{quick:{course:m.quick,steps:m.quick.length},side:null});
        await screen(label+'03-직행');await retry();
        if(i===0){
          await keys('luu');await arrive();
          assert.equal((await pair()).quick.course,m.quick,'같은 길이로 첫 최단길 덮어쓰기');
          await retry();
        }
        await screen(label+'04-점선');
        const shots=[];
        for(const [n,k] of [...m.side].entries()){
          await keys(k);
          if(n+1===m.pin)await $('.river-scan').tap();
          if(n+1>=m.first&&n+1<=m.at){
            const view=$('.river-cockpit > .river-view');
            assert(await view.isVisible());
            shots.push(await view.evaluate(el=>el.toDataURL()));
            await screen(label+'05-관찰'+(n+1));
            if(n+1===m.first){
              await p.reload();await $('.river-scan').waitFor();
              assert.equal(await view.evaluate(el=>el.toDataURL()),shots.at(-1));
            }
            if(n+1===m.at){
              await hit('한 수 되돌리기');
              assert.equal(await view.evaluate(el=>el.toDataURL()),shots.at(-2));
              await keys(k);
              assert.equal(await view.evaluate(el=>el.toDataURL()),shots.at(-1));
              await p.reload();await $('.river-scan').waitFor();
              assert(!(await pair()).side,'나루 도착 전에는 일지에 등록하지 않는다');
            }
          }
        }
        assert.equal(new Set(shots).size,m.at-m.first+1);
        await arrive();await p.reload();await arrive();
        const prior=await river();
        assert.deepEqual(prior.charts[i],{quick:{course:m.quick,steps:m.quick.length},side:{course:m.side,steps:m.side.length,at:m.at}});
        assert.equal(prior.voyages[i].pin,m.pin);assert.equal(prior.voyages[i].course,m.side);
        await screen(label+'06-도착');
        await $('.river-discovery').tap();
        await review.scrollIntoViewIfNeeded();
        const dial=review.getByRole('slider');
        await dial.focus();
        assert.equal(Number(await dial.inputValue()),m.at);
        await screen(label+'07-두길');
        await dial.press('ArrowLeft');
        assert.equal(await review.locator('.river-view').evaluate(el=>el.toDataURL()),shots.at(-2));
        await dial.press('Home');assert.match(await dial.getAttribute('aria-valuetext'),/출항/);
        for(let n=0;n<m.pin;n++)await dial.press('ArrowRight');
        assert.match(await dial.getAttribute('aria-valuetext'),/온우|휴|최온/);
        await dial.press('End');assert.match(await dial.getAttribute('aria-valuetext'),/도착/);
        for(let n=0;n<m.side.length-m.at;n++)await dial.press('ArrowLeft');
        await p.setViewportSize({width:568,height:320});await dial.scrollIntoViewIfNeeded();
        await screen(label+'08-회전');
        assert(await $('.river-journal').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await hit('물길로 돌아가기');assert.deepEqual(await river(),prior);
        await retry();await keys(m.side.slice(0,m.first));await screen(label+'09-다시');
        assert.match(await $('.river-status').innerText(),/지난번 샛길/);
        await keys(m.side.slice(m.first));await arrive();
        assert.deepEqual((await river()).charts,prior.charts);
        assert.deepEqual((await river()).voyages,prior.voyages);
        console.log(m.clue,'최단길과 샛길, 되돌리기, 두 기록 되짚기와 재시작 통과',m.quick,m.side);
        if(i<3)await hit('다음 물길');
      }
      await p.setViewportSize({width:320,height:568});
      await hit('급류 도전');await hit('물살 연습');await keys('uuurrrrrrddd');await hit(/나루 우체통/);
      const slider=$('.courier-spool input');
      await slider.press('Home');await slider.press('ArrowRight');await hit('배 우표');
      assert.equal((await mail()).letters,0);assert(!(await mail()).stops);await screen('5-01-실수');
      await hit('갈대 우표');await frame();assert(!(await mail()).stops);
      await slider.press('ArrowRight');await slider.press('ArrowRight');
      assert.deepEqual((await mail()).stops,{1:3});await screen('5-02-갈대');
      await hit('배달 결과로');await hit('다시 배달하기');
      assert.match(await chart.getAttribute('aria-label'),/갈대 우표 1행 2열/);
      await keys('r');await hit('물때 넘기기');await keys('rrrrr');await hit(/나루 우체통/);
      await hit('배 우표');await slider.press('Home');await slider.press('ArrowRight');
      await frame();await screen('5-03-배');await hit('갈대 우표');await frame();
      assert.equal(await slider.inputValue(),'3');await screen('5-04-전환');
      await hit('배달 결과로');await p.reload();await hit(/나루 우체통/);await p.setViewportSize({width:568,height:320});
      await hit('배 우표');assert.equal(await slider.inputValue(),'1');await frame();await screen('5-05-가로배');
      await hit('갈대 우표');assert.equal(await slider.inputValue(),'3');await frame();await screen('5-06-가로갈대');
      assert.deepEqual((await mail()).stops,{1:3,2:1});
      await p.keyboard.press('Escape');await hit('다시 배달하기');
      await chart.scrollIntoViewIfNeeded();await screen('5-07-기억');
      assert.match(await chart.getAttribute('aria-label'),/갈대 우표 1행 2열, 배 우표 4행 3열/);
      await point(1,0,8,6);assert.match(await $('.river-status').innerText(),/갈대 우표.*오른쪽/);
      await screen('5-07a-갔던길');
      await p.keyboard.press('v');assert.match(await $('.river-status').innerText(),/배 우표.*오른쪽/);
      await screen('5-07b-점선');
      await keys('uuu');await screen('5-08-도달');
      assert.match(await $('.river-status').innerText(),/갈대 우표/);
      await p.reload();await hit('항해 이어가기');await keys('rrrrrrddd');
      await hit(/나루 우체통/);assert.equal(await slider.inputValue(),'3');await slider.press('End');
      assert.deepEqual((await mail()).stops,{2:1});await hit('배달 결과로');await hit('다시 배달하기');
      await keys('ududr');await hit('물때 넘기기');await keys('rrrrr');
      assert((await mail()).practice.arrived);assert(!(await mail()).stops);
      console.log('우표 두 개, 서로 다른 칸 기억, 화면 회전, 같은 길의 재개와 표시 지우기·다른 길로 교체 통과');
      if(edge==='--fixtures'){
        // 아래만 보조 입력. 저장의 경로를 강제로 바꾸는 검사를 실제 주행과 구별한다.
        await p.evaluate(()=>{
          const s=JSON.parse(localStorage.bo_demo_v1);
          s.nile.index=0;s.nile.pin=1;
          s.nile.moves=['down',...Array(520).fill(['up','down']).flat()];
          s.nile.charts[0].side=null;s.nile.charts[1].side.at=1;
          s.nile.charts[2].quick.course='d'.repeat(1025);s.nile.charts[3].side.course='u??';
          s.nileCourier.stops={1:1000,2:-2};
          localStorage.bo_demo_v1=JSON.stringify(s);
        });
        await p.reload();await hit('다시 배달하기');assert(!(await mail()).stops);
        await p.goto(home+'?course=river');await keys('rruulull');await arrive();await p.reload();
        const saved=await river();
        assert.equal(saved.moves.length,1049);
        assert.deepEqual(saved.charts[0].side,{course:'drruulull',at:6,steps:1049});
        assert.equal(saved.charts[0].quick.course,'uul');
        assert.equal(saved.voyages[0].pin,1);assert.equal(saved.voyages[0].course,'drruulull');
        assert(!saved.charts[1].side&&!saved.charts[2].quick&&!saved.charts[3].side);
        console.log('보조 입력으로 장거리 반복 압축·최단길과 관찰 위치 보존·변조 기록 격리 통과');
      }
      assert.deepEqual(errors,[]);
    }catch(e){await screen('실패');console.log((await $('body').innerText()).slice(-380),errors);throw e;}
    finally{await context.close();}
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
