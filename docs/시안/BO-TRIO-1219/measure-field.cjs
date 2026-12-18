// Read the live Goshen renderer while the same fresh touch profile stands and walks.
const {chromium} = require('playwright');
const {controls} = require('../크리스마스_최종품질검증_GPT/verify.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const [origin, out] = process.argv.slice(2);

function observeRenderer() {
  Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api) {
    const create=api.create;
    api.create=function(...args) {
      const models=window.BO3D.models, kid=models.kid;
      models.kid=function(...options) {
        const actor=kid.apply(this,options);
        let sample;
        actor.group.traverse(node=>{if(!sample && node.isMesh) sample=node;});
        if(sample) {
          const rendered=sample.onAfterRender;
          sample.onAfterRender=function(renderer,...params) {
            window.liveFieldRenderer=renderer;
            sample.onAfterRender=rendered;
            return rendered.call(this,renderer,...params);
          };
        }
        return actor;
      };
      try {return create.apply(this,args);} finally {models.kid=kid;}
    };
    Object.defineProperty(window,'GoshenWorld',{value:api});
  }});
}
function measure() {
  return new Promise((resolve,reject) => {
    const renderer=window.liveFieldRenderer, gl=renderer.getContext(), values=[];
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const start=performance.now();
    let prior=start, lastFrame=renderer.info.render.frame;
    function frame(now){
      const info=renderer.info.render;
      if(info.frame!==lastFrame) {
        values.push({ms:now-prior,calls:info.calls,triangles:info.triangles});
        lastFrame=info.frame;prior=now;
      }
      if(now-start>15000 && values.length<3) return reject(Error('마을 렌더가 멈췄습니다.'));
      if(now-start<2800 || values.length<3) return requestAnimationFrame(frame);
      const quantile=(key,q)=>values.map(r=>r[key]).sort((a,b)=>a-b)[Math.floor((values.length-1)*q)];
      resolve({samples:values.length,msMedian:quantile('ms',.5),ms95:quantile('ms',.95),
        drawsMedian:quantile('calls',.5),trianglesMedian:quantile('triangles',.5),
        pixelBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        textureCount:renderer.info.memory.textures,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)});
    }
    requestAnimationFrame(frame);
  });
}
async function run(){
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await p.addInitScript(observeRenderer);
    await p.goto(origin+'/index.html');await p.locator('#title-main').tap();
    await p.locator('.tier').first().tap();await p.locator('.char').first().tap();
    await p.getByRole('button',{name:'출발 준비 완료'}).tap();await p.locator('#hub-goshen').tap();
    const f=await(await p.locator('#village-frame').elementHandle()).contentFrame();
    await f.waitForFunction(()=>window.liveFieldRenderer);
    const results={idle:await f.evaluate(measure)};
    const stick=await controls(p,f);await stick.steer(-1,0);
    results.walking=await f.evaluate(measure);await stick.release();
    await fs.mkdir(out,{recursive:true});
    await fs.writeFile(path.join(out,'frames.json'),JSON.stringify(results,null,2));
    console.log('실제 마을 3D 그리기·프레임 간격 확인 · no errors');
  }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
