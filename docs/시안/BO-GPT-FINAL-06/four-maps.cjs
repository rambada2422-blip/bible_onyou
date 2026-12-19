// Identify assets that reached the map canvas, including drawImage via off-screen caches.
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const [origin,out]=process.argv.slice(2);
const ids=['hyu','choeon','onwoo'];
function track(){
  const sources=new WeakMap(), draw=CanvasRenderingContext2D.prototype.drawImage;
  window.mapSources=canvas=>Array.from(sources.get(canvas)||[]);
  CanvasRenderingContext2D.prototype.drawImage=function(source,...rest){
    const result=draw.call(this,source,...rest);
    const urls=source instanceof HTMLImageElement?[source.currentSrc]:sources.get(source);
    if(urls){
      if(!sources.has(this.canvas)) sources.set(this.canvas,new Set());
      for(const url of urls) if(url) sources.get(this.canvas).add(url);
    }
    return result;
  };
}
async function inspect(browser,scene,hash,start,assets){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    await p.addInitScript(track);
    await p.goto(origin+'/river-quay.html?tier=middle&sound=off#'+hash);
    await p.locator('#'+start).tap();
    const quay=scene==='quay';
    await (quay?p.getByRole('button',{name:'현장으로',exact:true}):p.locator('[data-'+scene+'-next]')).tap();
    const field=quay?'#world':'#'+scene+'Field';
    await p.locator(field+'[data-renderer=map]').waitFor();
    const sprite=field+' canvas';
    await p.waitForFunction(selector=>window.mapSources(document.querySelector(selector)).length>=3,sprite);
    await p.screenshot({path:path.join(out,scene+'-map.jpg'),quality:88});
    await p.locator(quay?'#bag':'#'+scene+'Bag').tap();
    await p.getByRole('button',{name:'동료 고르기'}).tap();
    await p.locator('.map-friends [data-friend]').first().waitFor();
    await p.waitForFunction(()=>[...document.querySelectorAll('.map-friends [data-friend]')].every(card=>{
      const node=card.querySelector('img,canvas');return node instanceof HTMLImageElement?node.complete:window.mapSources(node).length>0;
    }));
    const row=await p.evaluate(async ({sprite,assets})=>{
      async function identify(url){
        const bytes=await (await fetch(url)).arrayBuffer();
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
        return assets[hash];
      }
      const cards=[...document.querySelectorAll('.map-friends [data-friend]')];
      return {field:(await Promise.all(window.mapSources(document.querySelector(sprite)).map(identify))).filter(Boolean),
        cards:await Promise.all(cards.map(async card=>{
          const node=card.querySelector('img,canvas');
          const sources=node instanceof HTMLImageElement?[node.currentSrc]:window.mapSources(node);
          return (await Promise.all(sources.map(identify))).filter(Boolean);
        }))};
    },{sprite,assets});
    await p.screenshot({path:path.join(out,scene+'-picker.jpg'),quality:88});
    assert.deepEqual(row.cards,ids.map(id=>[id+'-avatar']));
    for(const id of ids) assert(row.field.includes(id+'-full'),id+' missing in '+scene+' '+row.field);
    return {scene,...row};
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const assets={};
  for(const id of ids) for(const kind of ['full','avatar']){
    const name=id+'-'+kind, bytes=await fs.readFile(path.join(__dirname,'../../../web/assets/char/nile-1213',name+'.webp'));
    assets[createHash('sha256').update(bytes).digest('hex')]=name;
  }
  const browser=await chromium.launch({args:['--disable-webgl']});
  try{
    const results=[];
    for(const params of [['quay','quay','enter'],['frog','frogs','frogsOpen'],['dust','dust8','dustOpen'],['pasture','pasture9','pastureOpen']]) results.push(await inspect(browser,...params,assets));
    await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));
    console.log('네 현장의 실제 지도와 동료 선택에서 공식 자산 24회 일치');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
