// Inspect images actually drawn in the low-graphics quay, including cached canvas tiles.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const [url, out, mode] = process.argv.slice(2);
const ids = ['hyu','choeon','onwoo'];

function recordSources() {
  const chain = new WeakMap();
  window.drawnImages = canvas => [...(chain.get(canvas) || [])];
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
    const result = draw.call(this,source,...args);
    const images = source instanceof HTMLImageElement ? [source.currentSrc] : chain.get(source);
    if (images?.size || images?.length) {
      if (!chain.has(this.canvas)) chain.set(this.canvas,new Set());
      for (const image of images) if (image) chain.get(this.canvas).add(image);
    }
    return result;
  };
}
async function run() {
  await fs.mkdir(out,{recursive:true});
  const assets = {};
  for (const id of ids) for (const kind of ['walk','avatar','full']) {
    const bytes = await fs.readFile(path.join(__dirname,'../../../web/assets/char/nile-1213',id+'-'+kind+'.webp'));
    assets[crypto.createHash('sha256').update(bytes).digest('hex')] = {id,kind};
  }
  const browser=await chromium.launch({args:['--disable-webgl']});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    if(mode==='art-preview') await require('./quay-art-preview.cjs').previewQuay(p,url);
    await p.addInitScript(recordSources);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url+'/river-quay.html');
    await p.locator('#age1').tap();
    await p.locator('#enter').tap();
    await p.locator('#panel').getByRole('button',{name:'현장으로',exact:true}).tap();
    await p.locator('#world[data-renderer="map"]').waitFor();
    await p.screenshot({path:path.join(out,'부두.jpg'),quality:90});
    await p.locator('#bag').tap();
    await p.getByRole('button',{name:'동료 고르기'}).tap();
    await p.locator('.map-friends [data-friend]').first().waitFor();
    await p.evaluate(async () => {
      await Promise.all([...document.querySelectorAll('.map-friends img')].map(img=>img.decode()));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    await p.screenshot({path:path.join(out,'동료선택.jpg'),quality:90});
    const checks=await p.evaluate(async assets=>{
      async function identify(node) {
        const sources=node instanceof HTMLImageElement ? [node.currentSrc] : window.drawnImages(node);
        const found=[];
        for (const src of sources) {
          const bytes=await (await fetch(src)).arrayBuffer();
          const hash=await crypto.subtle.digest('SHA-256',bytes);
          const key=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
          if (assets[key]) found.push(assets[key]);
        }
        return found;
      }
      const field=await identify(document.querySelector('#world canvas'));
      const picks=await Promise.all([...document.querySelectorAll('.map-friends [data-friend]')].map(async el=>({
        name:el.querySelector('strong').textContent,
        assets:await identify(el.querySelector('canvas,img'))
      })));
      return {field,picks};
    },assets);
    // Use each real card. Onwoo opens the journal, Choeon guides and Hyu observes the pier.
    const menu=p.locator('#panel');
    await menu.locator('[data-friend="2"]').tap();
    await menu.getByRole('heading',{name:'부두에서 끊긴 물길'}).waitFor();
    await menu.getByRole('button',{name:'현장으로',exact:true}).tap();
    for(const index of [1,0]){
      await p.locator('#bag').tap();
      await menu.getByRole('button',{name:'동료 고르기'}).tap();
      await menu.locator('[data-friend="'+index+'"]').tap();
      await p.locator('.map-friends:visible').waitFor({state:'hidden'});
    }
    await fs.writeFile(path.join(out,'동료검사.json'),JSON.stringify({...checks,cardActions:['수첩 보기','길 찾기','곁 살피기'],errors},null,2));
    assert.deepEqual(errors,[]);
    assert.deepEqual(checks.picks.map(r=>r.name),['휴','최온','온우']);
    assert(checks.picks.every((r,i)=>r.assets.some(a=>a.id===ids[i])),'부두 동료 선택에 원화에서 분리한 친구 세 명이 모두 보여야 합니다.');
    assert(ids.every(id=>checks.field.some(a=>a.id===id)),'부두 간편 지도에서 세 친구가 실제로 그려져야 합니다.');
    console.log('WebGL 없는 부두 지도와 동료 선택에서 실제로 그린 공식 자산 일치 · no errors');
  } finally {await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
