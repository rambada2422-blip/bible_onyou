// 320 세로·가로, 데스크톱, 두 창 음소거, 실제 대기 중 브라우저 작업시간.
// node tools/test/third/road-input.js [캡처 폴더] [수정 전 소스 폴더]
const path = require('node:path');
const fs = require('node:fs/promises');
const check = require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out = process.argv[2] || 'dist/check/road-input';
const baseline = process.argv[3];
async function observe(browser,origin,label){
  const context = await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  try {
    const p = await context.newPage();
    p.setDefaultTimeout(16000);
    const cdp = await context.newCDPSession(p);
    const issues=[];
    p.on('pageerror',e=>issues.push(e.message));
    const b=(p,name)=>p.getByRole('button',{name,exact:true});
    const map=p.locator('#rd-world'), act=p.locator('#rd-act');
    async function shot(name) {
      await p.waitForTimeout(320);
      const state = await p.evaluate(()=>{
        const targets = [...document.querySelectorAll('#road button')].filter(n=>n.getClientRects().length);
        return {width:innerWidth,height:innerHeight,full:document.documentElement.scrollWidth,
          clipped:targets.filter(n=>n.getBoundingClientRect().right>innerWidth+1).map(n=>n.innerText),
          small:targets.filter(n=>Math.min(n.offsetWidth,n.offsetHeight)<44).map(n=>n.innerText)};
      });
      await p.screenshot({path:path.join(out,label+'-'+name+'.png')});
      console.log(label,name,state);
      if(label!=='기준') {
        check.deepEqual(state.clipped,[]);
        check.deepEqual(state.small,[]);
        check(state.full<=state.width);
      }
    }
    async function measure(mode){
      const read=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
      const a=await read();await p.waitForTimeout(3000);const z=await read();
      console.log(label,mode,Object.fromEntries(['Timestamp','TaskDuration','ScriptDuration'].map(k=>[k+'Ms',Math.round(1000*(z[k]-a[k]))])));
    }
    await p.goto(origin+'/expedition.html#road');
    await act.waitFor();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1300);
    await cdp.send('Performance.enable');
    await shot('세로');
    await measure('저동작');
    await p.setViewportSize({width:640,height:360});await shot('가로');
    await p.setViewportSize({width:1366,height:768});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await map.focus();await p.keyboard.press('ArrowRight');
    await shot('컴퓨터');check.equal(await act.innerText(),'흙 다지기');
    await p.keyboard.press('z');check.equal(await act.innerText(),'수레 밀기');
    await b(p,'조작과 단서').click();await measure('설명열기');
    await p.keyboard.press('Escape');
    await cdp.detach();
    if(label!=='기준'){
      await b(p,'원정 메뉴').click();await b(p,'소리 켜기').click();
      await b(p,'소리 끄기').waitFor();
      const second = await context.newPage();
      second.setDefaultTimeout(16000);
      second.on('pageerror',e=>issues.push(e.message));
      await second.goto(origin+'/expedition.html#desert-campaign');
      await b(second,'원정 메뉴').tap();
      await b(second,'소리 끄기').tap();
      await b(p,'소리 켜기').waitFor();
      await b(second,'소리 켜기').tap();
      await p.waitForTimeout(500);
      await b(p,'소리 켜기').waitFor();
      await b(p,'소리 켜기').click();
      await b(p,'소리 끄기').waitFor();
      await b(p,'소리 끄기').click();
      await b(second,'소리 켜기').waitFor();
      console.log('원정 탭과 길 탭 상호 무음, 다른 창에서 소리 켜도 자동 시작 없음');
    }
    check.deepEqual(issues,[]);
  }finally{await context.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    if(baseline){
      const before=require(path.resolve(baseline,'tools/test/game-server.js'));
      await observe(browser,await before.gameOrigin(browser),'기준');
    }
    await observe(browser,await gameOrigin(browser),'개선');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
