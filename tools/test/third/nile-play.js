'use strict';
// 화면에서 출항해 지도와 노를 직접 눌러 본다. 저장, 경로 표시, 동작 여부는 읽기만 한다.
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2]||'dist/check/nile-play',video=process.argv[3];
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  try{
    const home=process.argv[4]||await gameOrigin(b)+'/nile.html';
    const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,...(video?{recordVideo:{dir:video,size:{width:390,height:844}}}:{})});
    const p=await c.newPage();p.setDefaultTimeout(14000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const btn=name=>p.getByRole('button',{name,exact:true});
    const text=()=>p.locator('.river-status').innerText();
    const screen=async name=>{await p.screenshot({path:path.join(out,name+'.jpg'),quality:89});};
    async function cell(x,y,w=5,h=5){
      await p.locator('.river-canvas').scrollIntoViewIfNeeded();
      const r=await p.locator('.river-canvas').boundingBox();
      await p.touchscreen.tap(r.x+r.width*(x+.5)/w,r.y+r.height*(y+.5)/h);
      await p.waitForTimeout(230);
    }
    try{
      await p.goto(home+'?course=river');await screen('01-출항');
      await cell(2,2);assert.match(await text(),/막혔/);await screen('02-모래톱');
      await cell(0,3);assert.match(await text(),/온우/);await screen('03-갈대방향');
      await cell(1,3);assert.match(await text(),/갈대를 발견/);
      await p.reload();await btn('갈대 결 살피기').waitFor();
      const entry=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).nile);
      assert.equal((await entry()).surveyed[0],true);assert(!(await entry()).pin);
      await btn('갈대 결 살피기').tap();assert.equal((await entry()).pin,1);
      await p.reload();await btn('갈대 방향 다시 보기').waitFor();await screen('04-갈대복원');
      await cell(1,2);await cell(1,1);await cell(1,0);await cell(0,0);
      await btn('발견한 기록 · 백성의 부르짖음').tap();
      assert.match(await p.locator('dialog details[open]').innerText(),/갈대가 왼쪽/);
      await screen('05-발견일지');await btn('물길로 돌아가기').tap();
      await btn('다음 물길').tap();await p.keyboard.press('v');assert.match(await text(),/모래/);
      await screen('06-굽이');
      await p.goto(home+'?course=locks');
      await cell(2,0);await cell(3,0);
      const wheel=btn('바퀴 돌리기');
      await wheel.scrollIntoViewIfNeeded();
      const w=await wheel.boundingBox(),x=w.x+w.width/2,y=w.y+w.height/2;
      const d=await c.newCDPSession(p);
      await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await p.waitForTimeout(540);
      await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await btn('지금 수문 보기').waitFor();
      assert.match(await p.locator('.river-gate-state').innerText(),/닫힘/);
      assert.match(await text(),/열려요/);
      await screen('07-미리보기');
      await wheel.tap();assert.match(await p.locator('.river-gate-state').innerText(),/열림/);
      await btn('한 수 되돌리기').tap();assert.match(await p.locator('.river-gate-state').innerText(),/닫힘/);
      await screen('08-되돌리기');
      await btn('급류 도전').tap();await btn('물살 연습').tap();
      await cell(4,0,8,6);assert.match(await text(),/윗길/);await screen('09-우회길');
      await cell(4,3,8,6);assert.match(await text(),/가운데/);await screen('10-지름길');
      for(const [x,y] of [[1,2],[1,1],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[7,1],[7,2],[7,3]])await cell(x,y,8,6);
      await p.getByText('휴에게 건넨 항해 기록').tap();
      await p.locator('details .ref').waitFor();await screen('11-배달');
      assert.deepEqual(errors,[]);console.log('지도 짚기·막힘·발견·재개·수문 길게 누르기와 되돌리기·두 길 예고와 일지 배달 통과');
    }catch(e){await screen('실패');console.log((await p.locator('body').innerText()).slice(-250),errors);throw e;}
    finally{await c.close();}
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
