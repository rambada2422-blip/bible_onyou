// Compare all original packed offline values by digest, and open the reduced Passover edition.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const [before,after,sian] = process.argv.slice(2);
const tables = ['palaceAudio','palaceWatchImages','redSeaImages','bondageImages','horebImages','calfImages','rephidimImages','sinaiImages','sceneAudio'];
(async()=>{
  const browser=await chromium.launch();
  try {
    const hashes=[];
    for (const file of [before,after]) {
      const p=await browser.newPage();
      await p.goto(pathToFileURL(path.resolve(file)).href);
      await p.locator('#title-main').waitFor();
      hashes.push(await p.evaluate(async names=>{
        const result={};
        async function digest(value) {
          const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
          return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
        }
        for (const name of names) for (const key of Object.keys(BO[name]).sort()) {
          const original = BO[name][key];
          if (!original.startsWith('data:') || BO[name][key] !== original) throw Error(name+'/'+key);
          result[name+'/'+key]=await digest(original);
        }
        result.passoverAttire=await digest(BO.passoverAttire);
        return result;
      },tables));
      await p.close();
    }
    assert.deepEqual(hashes[0],hashes[1]);
    console.log('Offline byte-equivalent media:',Object.keys(hashes[0]).length);
    const p=await browser.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve(sian)).href);
    await p.locator('#sian-start button[data-mode="new"]').first().click();
    assert.equal(await p.locator('#sian-start').isVisible(),false);
    const counts=await p.evaluate(names=>names.map(name=>Object.keys(BO[name]).length),tables);
    assert.deepEqual(counts,[0,3,0,0,0,0,0,0,4]);
    const sample=await p.evaluate(()=>[BO.passoverAttire,BO.palaceWatchImages.road,BO.sceneAudio['passover-ready']].map(v=>v.slice(0,11)));
    assert.deepEqual(sample,['data:image/','data:image/','data:audio/']);
    assert.deepEqual(errors,[]);
    console.log('Passover standalone menu -> room, picture and audio · no errors');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
