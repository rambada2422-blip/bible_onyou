// Local site, real title -> selected friend -> timetable -> village. No save writes.
const {chromium} = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [url,output] = process.argv.slice(2);
const median = values => [...values].sort((a,b) => a-b)[Math.floor(values.length/2)];
(async () => {
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const rows = [];
  try {
    for (const rate of [1,4]) {
      const ctx = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      try {
        await ctx.addInitScript(() => {
          window.mapPaints = 0;
          const set = CanvasRenderingContext2D.prototype.setTransform;
          CanvasRenderingContext2D.prototype.setTransform = function(...args) {
            if (this.canvas.id === 'rd-world') window.mapPaints++;
            return set.apply(this,args);
          };
          Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api) {
            const create = api.create;
            api.create = (canvas, opts) => {
              window.observed = [];
              const world = create(canvas,{...opts,onFrame(frame) {
                opts.onFrame(frame);
                observed.push({t:performance.now(),x:frame.x,z:frame.z});
              }});
              canvas.ownerDocument.addEventListener('pointermove', e=>{
                if (e.buttons && !window.dragTime) window.dragTime = performance.now();
              },true);
              return world;
            };
            window.mapPaints = 0;
          const set = CanvasRenderingContext2D.prototype.setTransform;
          CanvasRenderingContext2D.prototype.setTransform = function(...args) {
            if (this.canvas.id === 'rd-world') window.mapPaints++;
            return set.apply(this,args);
          };
          Object.defineProperty(window,'GoshenWorld',{value:api});
          }});
        });
        const p = await ctx.newPage();
        const session = await ctx.newCDPSession(p);
        await session.send('Emulation.setCPUThrottlingRate',{rate});
        await p.goto(url+'/index.html');
        await p.locator('#title-main').tap();
        await p.locator('.tier').first().tap();
        await p.locator('.char').first().tap();
        await p.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
        const start = performance.now();
        await p.locator('#hub-goshen').tap();
        const iframe = p.frameLocator('#village-frame');
        await iframe.locator('#gs-stick').waitFor();
        const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
        await frame.waitForFunction(()=>window.observed?.length);
        const transition = Math.round(performance.now()-start);
        await frame.waitForTimeout(700);
        const initialPaints = await p.evaluate(()=>mapPaints);
        const stick = await iframe.locator('#gs-stick').boundingBox();
        const cx = stick.x+stick.width/2, cy = stick.y+stick.height/2;
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});
        await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+stick.width*.30,y:cy+stick.width*.30}]});
        await frame.waitForTimeout(2200);
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        const measured = await frame.evaluate(()=>{
          const frames=observed.filter(f=>f.t>=dragTime), first=observed.find(f=>f.t<dragTime);
          const moved = frames.find(f=>Math.hypot(f.x-first.x,f.z-first.z)>.005);
          const gl = document.getElementById('goshen-world').getContext('webgl2') || document.getElementById('goshen-world').getContext('webgl');
          return {delta:frames.slice(1).map((f,i)=>f.t-frames[i].t), delay:moved.t-dragTime,
            heap:performance.memory?.usedJSHeapSize, buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
        });
        assert(measured.delta.length >= 3 && measured.delay >= 0);
        const row = {cpu:rate, transition_ms:transition, touch_to_motion_ms:Math.round(measured.delay),
          frames:measured.delta.length+1, median_frame_ms:+median(measured.delta).toFixed(1),
          frame_p90_ms:+[...measured.delta].sort((a,b)=>a-b)[Math.floor(.9*measured.delta.length)].toFixed(1),
          js_heap_MiB:+(measured.heap/1048576).toFixed(1), drawing_buffer:measured.buffer};
        row.map_paints_while_covered = (await p.evaluate(()=>mapPaints)) - initialPaints;
        await iframe.locator('.gs-back').tap();
        await p.locator('#village-shell').waitFor({state:'hidden'});
        const uncovered = await p.evaluate(()=>mapPaints);
        await p.waitForFunction(count => mapPaints > count, uncovered);
        row.map_repainted_on_return = true;
        if (process.argv.includes('--expect-suspended')) assert.equal(row.map_paints_while_covered,0);
        rows.push(row);
        fs.writeFileSync(output,JSON.stringify(rows,null,2));
        console.log(row);
      } finally {await ctx.close();}
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
