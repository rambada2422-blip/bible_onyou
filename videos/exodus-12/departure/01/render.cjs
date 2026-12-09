// node render.cjs — requires Playwright, Chromium and FFmpeg with libx264.
// BROWSER_EXE may point to a system Chromium. The source itself plays in a browser.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const {renameSync,mkdtempSync,rmSync,readFileSync,writeFileSync}=require('node:fs');

async function main() {
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE || undefined});
  const tmp=mkdtempSync(path.join(__dirname,'.render-'));
  let encoder;
  try {
    const page=await browser.newPage({viewport:{width:768,height:512},deviceScaleFactor:1});
    // Load the four local source assets through Playwright. No web server needed.
    const sourceURL='http://ex08.test/videos/exodus-12/departure/01/';
    const files=new Map([
      [sourceURL+'shot.html?render',['shot.html','text/html; charset=utf-8']],
      [sourceURL+'motion.js',['motion.js','application/javascript']],
      ['http://ex08.test/web/assets/bg/ex08-door.jpg',['../../../../web/assets/bg/ex08-door.jpg','image/jpeg']]
    ]);
    await page.route('**/*',route=>{
      const file=files.get(route.request().url());
      return file ? route.fulfill({body:readFileSync(path.resolve(__dirname,file[0])),contentType:file[1]}) : route.abort();
    });
    await page.goto(sourceURL+'shot.html?render');
    await page.waitForFunction(()=>typeof window.seekFrame==='function');
    const output=path.join(tmp,'shot.mp4');
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe',
      '-framerate','24','-c:v','png','-i','pipe:0','-an','-c:v','libx264','-crf','16',
      '-preset','medium','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-movflags','+faststart',output],
      {stdio:['pipe','inherit','inherit']});
    const done=once(encoder,'close');
    for(let frame=0;frame<144;frame++) {
      await page.evaluate(n=>window.seekFrame(n),frame);
      const image=await page.screenshot();
      if(!encoder.stdin.write(image)) await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();
    const [code]=await done;
    if(code!==0) throw new Error('FFmpeg exited with '+code);
    // Export the same fully wrapped prop, in its own coordinates, for shots 02–03.
    const bundle=await page.evaluate(()=>{
      const contents=document.getElementById('bundle').innerHTML;
      const ids=new Set(Array.from(contents.matchAll(/url\(#([^)]+)\)/g),m=>m[1]));
      const definitions=Array.from(ids,id=>document.getElementById(id).outerHTML).join('\n');
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-77 -41 139 85">\n'+
        '<title>어깨에 멘 황토색 옷꾸러미</title>\n<defs>'+definitions+'</defs>\n'+
        '<g stroke-linejoin="round" stroke-linecap="round">'+contents+'</g>\n</svg>\n';
    });
    writeFileSync(path.join(tmp,'bundle.svg'),bundle);
    renameSync(path.join(tmp,'bundle.svg'),path.join(__dirname,'bundle.svg'));
    renameSync(output,path.join(__dirname,'shot.mp4'));
  } finally {
    if(encoder && encoder.exitCode===null) encoder.kill();
    await browser.close();
    rmSync(tmp,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
