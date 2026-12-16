'use strict';
// 별도 만나 수첩에서 두루마리를 닫고 즉시 다른 단추를 선택했을 때의 키보드 초점.
// node tools/test/third/scroll-focus.js 사이트주소 출력경로
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const [base,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{
    for(const [width,height,k] of [[1366,768,2],[320,568,0],[768,1024,1]]){
      const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      const btn=name=>p.getByRole('button',{name,exact:true});
      const enter=name=>btn(name).press('Enter');
      const selected=loc=>loc.evaluate(n=>document.activeElement===n);
      const scroll=p.locator('.by-scroll'),open='두루마리 열기 · 출 16:18',leave='길 잇기 수첩';
      const close=async key=>{
        await enter(open);
        await scroll.locator('.wf-verse').first().waitFor();
        if(key==='Escape')await p.keyboard.press('Escape');
        else await enter('닫기');
        await scroll.waitFor({state:'detached'});
        assert(await selected(btn(open)),key+' 뒤 본문 단추로 돌아오지 않음');
      };
      await p.goto(base+'preview.html#home');
      await enter('탐험 시작');await p.locator('.tier').nth(k).press('Enter');await enter('출발 준비 완료');
      await p.goto('about:blank');await p.goto(base+'preview.html#manna-record');
      await enter('풀잎 곁 이슬 확대');
      await p.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');
      await enter('알갱이 위치 기록');await enter('거두는 백성');await enter('거둔 뒤의 양');
      await close('Escape');await close('Enter');
      for(let i=0;i<3;i++){
        await enter(open);await scroll.locator('.wf-verse').first().waitFor();
        // 즉시 이동을 같은 이벤트 차례에 재현한다. 게임 쪽 핸들러와 타이머는 그대로 둔다.
        await scroll.getByRole('button',{name:'닫기',exact:true}).evaluate(button=>{
          button.click();
          document.querySelector('.mr-dialog .ts-back').focus();
        });
        await scroll.waitFor({state:'detached'});
        assert(await selected(btn(leave)),'다음 단추로 옮긴 초점이 두루마리로 되돌아감');
      }
      await p.screenshot({path:path.join(out,width+'-닫고이동.jpg')});
      await p.keyboard.press('Enter');
      await p.locator('.mr-dialog').waitFor({state:'detached'});
      await p.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      console.log(width,height,k,'Esc·Enter 원위치, 바로 이동 3회, 길 잇기 수첩 0/12 통과');
      await p.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
