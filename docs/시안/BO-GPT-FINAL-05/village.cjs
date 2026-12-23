// A fresh title profile. The staged wall case follows the game's own help arrow.
// The discovery case steers only by the visible gold mark on the stick.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const [origin, out, mode='discovery'] = process.argv.slice(2);
async function run() {
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
        const create=api.create;
        api.create=(canvas,options)=>{
          const world=create(canvas,{...options,onFrame(frame){window.player=frame;options.onFrame(frame);}});
          const point=world.pointTo;
          world.pointTo=(goal,time)=>{window.hintGoal=goal;point(goal,time);};
          return world;
        };
        Object.defineProperty(window,'GoshenWorld',{value:api});
      }});
    });
    const start=Date.now(), marks={};
    await page.goto(origin+'/index.html');
    await page.locator('#title-main').tap(); marks.title=Date.now()-start;
    await page.locator('.tier').first().tap(); await page.locator('.char').first().tap();
    await page.getByRole('button',{name:'출발 준비 완료'}).tap();
    if (mode === 'saved-post') {
      // A synthetic active checkpoint beside the clothesline, with no completed objectives.
      await page.evaluate(() => localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({
        v: 1, step: 'explore', pos: {x: 5.15, z: 5.575}, seen: [], walked: true, at: Date.now()
      })));
    }
    await page.locator('#hub-goshen').tap();
    await page.locator('#village-shell[data-state="ready"]').waitFor({timeout:60000});
    const f=await (await page.locator('#village-frame').elementHandle()).contentFrame();
    await f.waitForFunction(()=>window.player);
    marks.village=Date.now()-start;
    const stick=f.locator('#gs-stick'), action=f.locator('#gs-action');
    const c=await page.context().newCDPSession(page);
    const r=await stick.boundingBox(),center={x:r.x+r.width/2,y:r.y+r.height/2};
    let down=false;
    async function move(angle,strength=1) {
      if(!down){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});down=true;}
      await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:center.x+Math.cos(angle)*r.width*.41*strength,y:center.y+Math.sin(angle)*r.height*.41*strength
      }]});
    }
    async function release(){if(down)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});down=false;}
    const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:86});
    await shot('첫걸음');
    if(mode==='wall'){
      // An optional detour south of the houses. Approach on foot; no save or coordinate injection.
      for (const [tx,tz] of [[-3.6,0],[-3.6,5.35],[2.25,5.35]]) {
        const deadline=Date.now()+22000;
        let arrived=false;
        while(Date.now()<deadline){
          const {x,z}=await f.evaluate(()=>({x:player.x,z:player.z}));
          const dx=tx-x,dz=tz-z,dist=Math.hypot(dx,dz);
          if(dist<.18){arrived=true;break;}
          await move(Math.atan2(dx+dz,dx-dz),Math.min(1,Math.max(.28,dist)));
          await page.waitForTimeout(65);
        }
        await release();assert(arrived,'남쪽 골목 재현 자리 '+[tx,tz]);await page.waitForTimeout(300);
      }
      await f.locator('#gs-help').tap();
      await f.getByRole('button',{name:'화살표 보며 가기',exact:true}).tap();
      await page.waitForTimeout(400);await shot('모퉁이안내');
    }
    const trajectory=[], deadline=Date.now()+18000;
    let success=false;
    try{
      while(Date.now()<deadline) {
        const state=await f.evaluate(mode=>{
          const {x,z}=player;
          let angle=null;
          if(mode==='wall' && !document.querySelector('#gs-stick[data-way]') && window.hintGoal){
            const dx=hintGoal.x-x,dz=hintGoal.z-z;angle=Math.atan2(dx+dz,dx-dz);
          } else {
            const sign=document.querySelector('#gs-stick[data-way]');
            if(sign)angle=parseFloat(getComputedStyle(sign).getPropertyValue('--way-angle'))*Math.PI/180;
          }
          return {x,z,angle,atYard:document.querySelector('#gs-action').innerText.includes('수첩 모형 펴기')};
        },mode);
        trajectory.push(state);
        if(state.atYard){ success=true;break; }
        if(state.angle===null)break;
        await move(state.angle);await page.waitForTimeout(75);
      }
    } finally {await release();}
    marks.end=Date.now()-start;
    await shot(success?'마당도착':'멈춘자리');
    await fs.writeFile(path.join(out,'run.json'), JSON.stringify({mode,success,marks,errors,trajectory},null,2));
    assert(success,'금빛을 따라 마당에 도착해야 함 · '+JSON.stringify(trajectory.at(-1)));
    await action.tap();await f.getByRole('button',{name:'수첩 모형 펴기',exact:true}).tap();
    await page.locator('#village-shell').waitFor({state:'hidden'});assert.deepEqual(errors,[]);
    console.log(mode,marks,'수첩 모형으로 전환 · no errors');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
