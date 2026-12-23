// Fixed camera comparison and controlled 60 Hz input. These scene probes do not count as campaign play.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [url, out] = process.argv.slice(2);
fs.mkdirSync(out, {recursive:true});
(async () => {
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, deviceScaleFactor:1});
    await page.addInitScript(() => {
      const queue = [];
      let clock = 1000;
      window.requestAnimationFrame = fn => { queue.push(fn); return queue.length; };
      window.cancelAnimationFrame = () => {};
      window.advance = frames => {
        for (let i = 0; i < frames; i++) {
          clock += 1000 / 60;
          for (const fn of queue.splice(0)) fn(clock);
        }
      };
      Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api) {
        const create = api.create;
        api.create = function(canvas, options) {
          const Renderer = THREE.WebGLRenderer;
          THREE.WebGLRenderer = class extends Renderer {
            constructor(...args) { super(...args); window.rendererProbe = this; }
          };
          try {
            return window.worldProbe = create(canvas,{...options,onFrame(frame) {
              window.frameProbe = frame; options.onFrame(frame);
            }});
          } finally { THREE.WebGLRenderer = Renderer; }
        };
        Object.defineProperty(window,'GoshenWorld',{value:api});
      }});
    });
    await page.goto(url + '/goshen.html?mission=village');
    await page.waitForFunction(() => !!window.worldProbe, null, {polling:40});
    const cdp = await page.context().newCDPSession(page);
    async function shot(name) {
      const result = await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:92,fromSurface:true});
      fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(result.data,'base64'));
    }
    await page.evaluate(() => { advance(8); });
    await shot('entrance');
    const results = await page.evaluate(() => {
      const xy = frameProbe.party.map(([x,z]) => worldProbe.project(x,z,1.2).x * innerWidth);
      const calls = rendererProbe.info.render.calls;
      let maxCameraAccel = 0, past, pastChange;
      const trace = [];
      for (const [dx,dy,ticks] of [[.707,.707,36],[-.707,-.707,18],[.707,.707,18],[-.707,-.707,18],[0,0,30]]) {
        worldProbe.move(dx,dy);
        for (let i = 0; i < ticks; i++) {
          advance(1);
          const point = worldProbe.project(-6,0,.77).x * innerWidth;
          const change = point - past;
          if (Number.isFinite(change) && Number.isFinite(pastChange)) maxCameraAccel = Math.max(maxCameraAccel,Math.abs(change - pastChange));
          trace.push([+frameProbe.x.toFixed(3),+point.toFixed(3)]);
          past = point; pastChange = change;
        }
      }
      return {entry_head_x_px:xy.map(Math.round), draw_calls:calls, peak_camera_px_per_tick_squared:+maxCameraAccel.toFixed(4), trace};
    });
    assert(results.trace[35][0] > results.trace[0][0] + .8);
    for (const [name,x,z] of [['corner',0,0],['yard',3.30,-1.50]]) {
      await page.evaluate(([x,z]) => { worldProbe.restore({x,z}); advance(4); },[x,z]);
      await shot(name);
    }
    fs.writeFileSync(path.join(out,'probe.json'),JSON.stringify(results,null,2));
    // Enlarged view of the same production mesh. Keep light, lens, pose and dimensions identical.
    const model = await page.evaluate(() => {
      const T = THREE, canvas = document.createElement('canvas');
      const renderer = new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(600,360,false); renderer.outputEncoding = T.sRGBEncoding;
      try {
        const scene = new T.Scene(); scene.background = new T.Color('#ebddc0');
        scene.add(new T.HemisphereLight(0xfff5e3,0xc0a688,.95));
        const light = new T.DirectionalLight(0xffeed6,1.3); light.position.set(-3,4,5); scene.add(light);
        const cam = new T.OrthographicCamera(-1.65,1.65,.99,-.99,.05,30);
        cam.position.set(.34,1.4,5); cam.lookAt(0,.86,0);
        ['choeon','hyu','onwoo'].forEach((key,i) => {
          const kid = BO3D.models.kid(key,{village:true});
          kid.group.position.x = (i-1)*.80;
          kid.group.rotation.y = -.16;
          scene.add(kid.group);
        });
        renderer.render(scene,cam);
        return canvas.toDataURL('image/png').split(',')[1];
      } finally {renderer.dispose();}
    });
    fs.writeFileSync(path.join(out,'models.png'), Buffer.from(model,'base64'));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
