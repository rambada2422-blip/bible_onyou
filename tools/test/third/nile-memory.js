'use strict';
// 지도에서 알아낸 항로를 키와 손가락으로 다시 간다. 움직임, 관찰, 회항, 도착 기록을 대조한다.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/항로일지');
const video=process.argv[3]&&process.argv[3]!=='-'?{dir:path.resolve(process.argv[3]),size:{width:390,height:844}}:undefined;
const maps=[
  ['dVuuul','갈대 결 살피기'],['uVlluuurrdr','물 깊이 재기'],['rrVuluuull','휴의 셔터 누르기'],
  ['urrruuVul','등불에 손 흔들기'],['rrtllddddrrr'],['urrrrdduuulllltrrrdddll'],['dtrdrtrddruru']
];
const simple=['','urrddl','ddrrrddurru'];
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const home=process.argv[4]||await gameOrigin(browser)+'/nile.html';
    const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,recordVideo:video});
    const p=await c.newPage(),errors=[];p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
    const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:92});
    const btn=name=>p.getByRole('button',{name,exact:true});
    const tap=async name=>{await btn(name).tap();};
    const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')));
    async function keys(seq){
      for(const ch of seq){
        await p.keyboard.press(({u:'ArrowUp',d:'ArrowDown',l:'ArrowLeft',r:'ArrowRight',t:'g'})[ch]);
        if(video)await p.waitForTimeout(215);
      }
      await p.waitForTimeout(250);
    }
    const landed=()=>p.getByRole('heading',{name:'나루에 도착했어요!'}).waitFor();
    const close=()=>tap('물길로 돌아가기');
    try{
      await p.goto(home+'?course=river');
      for(const [number,[seq,act]] of maps.entries()){
        const lock=number>=4,i=lock?number-4:number,storage=lock?'nileLocks':'nile';
        const state=async()=>(await save())[storage];
        const name=await p.locator('.river-name').innerText();
        await p.locator('.river-scan').tap();
        assert.equal((await state()).surveyed[i],true);assert(!(await state()).pin);assert(!(await state()).voyages?.[i]);
        if(lock&&simple[i]){
          await keys(simple[i]);await landed();
          assert.equal((await state()).records[i].flower,true);
          assert(!(await state()).voyages?.[i],'미리보기나 지름길로 항로가 남음');
          await shot(name+'-지름길');await tap('이 물길 다시 타기');
        }
        if(!lock){
          const [before,after]=seq.split('V');
          await keys(before);await btn(act).waitFor();await shot(name+'-발견');await tap(act);
          assert.equal((await state()).pin,before.length);
          if(i===0){
            await tap('한 수 되돌리기');assert(!(await state()).pin);
            await keys(before);await tap(act);
          }
          await p.reload();assert.equal((await state()).pin,before.length);
          await keys(after);
        }else{
          const turn=seq.indexOf('t')+1;
          await keys(seq.slice(0,turn));await shot(name+'-바퀴');await p.reload();
          await keys(seq.slice(turn));
        }
        await landed();await p.reload();await landed();
        assert.equal((await state()).voyages[i].course,seq.replace('V',''));
        const prior=await state();
        await p.locator('.river-discovery').tap();
        const box=p.locator('.river-entry[open] .river-replay'),dial=box.getByRole('slider');
        await box.scrollIntoViewIfNeeded();await dial.focus();
        const label=box.locator('.river-track-caption');
        assert.match(await label.innerText(),lock?/바퀴 돌림/:/온우|휴|최온/);
        await shot(name+'-기억');await dial.press('Home');assert.match(await label.innerText(),/출항/);
        await dial.press('End');assert.match(await label.innerText(),/나루 도착/);
        if(i===0){
          for(const [width,height] of [[320,568],[740,360],[1366,768],[390,844]]){
            await p.setViewportSize({width,height});await dial.scrollIntoViewIfNeeded();
            const layout=await dial.evaluate(el=>{const journal=el.closest('dialog'),r=el.getBoundingClientRect();const box=journal.getBoundingClientRect();return [journal.scrollWidth-journal.clientWidth,r.width,r.height,box.left,innerWidth-box.right];});
            assert(layout[0]<2&&layout[1]>=100&&layout[2]>=44&&layout[3]>=0&&layout[4]>=0,JSON.stringify({width,height,layout}));
            await shot(name+'-'+width);
          }
        }
        await close();assert.deepEqual(await state(),prior,'일지가 보관 상태를 바꿈');
        console.log(name,'항로 저장과 재생 통과',seq);
        if(number===3)await tap('수문 탐험으로');
        else if(number<6)await tap('다음 물길');
      }
      // 아래만 보조 입력. 훼손·과도한 반복을 담은 저장에서 불필요한 보상과 전체 저장 손실을 막는다.
      await p.evaluate(()=>{
        const k='bo_demo_v1',data=JSON.parse(localStorage.getItem(k));
        data.nileLocks.voyages=[{course:'dd**'},{course:'urrddl'},{course:'ddrrrddurru'}];
        data.nile.index=0;data.nile.pin=1;data.nile.moves=['down',...Array(520).fill(['up','down']).flat()];
        localStorage.setItem(k,JSON.stringify(data));
      });
      await p.reload();await tap('항해 일지');assert.equal(await p.locator('.river-replay').count(),0);
      assert.equal(await p.locator('.river-entry').count(),3);await close();
      await p.goto(home+'?course=river');await keys('uuul');await landed();await p.reload();
      const saved=(await save()).nile;
      assert.equal(saved.voyages[0].course,'duuul');assert.equal(saved.voyages[0].pin,1);
      assert.equal(saved.moves.length,1045);assert.deepEqual(errors,[]);
      console.log('손상된 수문 기록 격리, 기존 완주 보존과 긴 항로 반복 구간 정리 통과');
    }catch(e){await shot('실패');console.log((await p.locator('body').innerText()).slice(-430),errors);throw e;}
    finally{await c.close();}
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
