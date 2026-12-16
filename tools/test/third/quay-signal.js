// 부두 두 번째 촬영. 이전 저장 위치에서 재개하고 모의 저속 화면에서는 RAF 호출만 늦춘다.
// 원본 자동 검사와 달리 고의로 낮은 화면 빈도를 만들어 시계가 멈추는 원인을 찾는 별도 검사다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const [url,out,delay='1250',graphics='flat']=process.argv.slice(2);
  const browser=await chromium.launch({args:graphics==='flat'?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const [age,tier] of [[2,'older'],[1,'middle'],[0,'young']]){
      const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(35000);
      await p.addInitScript(({age,delay})=>{
        const slots=[{},{},{}];
        slots[age]={x:8,z:-2.4,started:true,dock:true,talk:true,checkpoint:1};
        localStorage.setItem('onyou.nile-quay.v1',JSON.stringify({age,slots,sound:false}));
        if(delay){
          const schedule=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=cb=>setTimeout(()=>schedule(cb),delay);
        }
        addEventListener('DOMContentLoaded',()=>{
          const target=document.querySelector('.focus-target b');
          let shown=false;
          window.ringLog=[];
          new MutationObserver(()=>{
            const rgb=getComputedStyle(target).borderColor.match(/[0-9]+/g).map(Number);
            const green=rgb[1]>rgb[0];
            if(green!==shown){shown=green;ringLog.push({ms:performance.now(),green});}
          }).observe(target,{attributes:true,attributeFilter:['style']});
        });
      },{age,delay:Number(delay)});
      try{
        await p.goto(url+'?tier='+tier+'&sound=off#quay');
        await p.locator('#enter').tap();
        await p.locator('#world[data-near=bank]').waitFor();
        assert.equal(await p.locator('#plan-view').count(),graphics==='flat'?1:0);
        await p.locator('#act').tap();await p.locator('#focus').waitFor();
        const begin=await p.evaluate(()=>performance.now());
        await p.locator('#shutter').tap();
        assert(await p.locator('#focus').isVisible());
        await p.screenshot({path:path.join(out,tier+'-오답.jpg')});
        await p.waitForFunction(()=>window.ringLog.some(v=>v.green),null,{polling:70,timeout:42000});
        const when=await p.evaluate(()=>window.ringLog[0].ms);
        const firstMs=Math.round(when-begin);console.log({age,delay,firstMs});
        if(!process.argv.includes("--baseline"))assert(firstMs<18000,"녹색 신호가 18초 안에 보여야 함");
        await p.locator('#shutter').tap();
        await p.locator('#focus').waitFor({state:'hidden',timeout:4000});
        const position=await p.evaluate(i=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).slots[i],age);
        assert(position.bank&&position.dock&&position.talk);
        assert.deepEqual([position.x,position.z],[8,-2.4]);
        await p.screenshot({path:path.join(out,tier+'-성공.jpg')});
        assert.deepEqual(errors,[]);
      }catch(e){console.log(errors);throw e;}
      finally{await p.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
