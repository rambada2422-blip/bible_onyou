// The production photo path from Claude 9b92cda. Read progress, never write it.
const assert = require('node:assert/strict');
const path = require('node:path');
const {recordFocus} = require(path.resolve(__dirname,'../../../tools/test/goshen-focus'));
const {pressClay,deliver} = require('./verify.cjs');
const button = (page,name) => page.getByRole('button',{name,exact:true});

async function paperVillage(page) {
  await page.waitForFunction(()=>!document.querySelector('#village-shell')?.open &&
    /3D|수첩/.test(document.querySelector('#rd-toast')?.textContent));
  await pressClay(page);
  await deliver(page);
  await page.locator('#rd-act').tap();
  await button(page,'관찰 렌즈').tap();
  await button(page,'다음 현장으로').tap();
  await page.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();
}
async function riverPictures(page,out) {
  const card=id=>page.locator('.gs-places [data-place="'+id+'"]');
  const status=()=>page.evaluate(()=>{const s=OnyouCampaign.status(0);return [s.firstStage,s.count];});
  await card('river').waitFor();
  assert.deepEqual(await status(),['riverbank',0]);
  await page.screenshot({path:path.join(out,'native-river.jpg'),quality:84});
  for(const id of ['bank','river']) {
    await card(id).tap();
    await recordFocus(page);
    await button(page,'그림으로 돌아가기').tap();
    if(id==='bank') {
      await page.reload();
      await card('bank').waitFor();
      assert.equal(await card('bank').getAttribute('data-done'),'true');
      assert.deepEqual(await status(),['riverbank',0]);
    }
  }
  await card('bank').tap();
  const image=button(page,'내 사진에서 사람들이 판 땅 짚기');
  const box=await image.boundingBox();
  const tap=(x,y)=>page.touchscreen.tap(box.x+box.width*x,box.y+box.height*y);
  await tap(.94,.10);
  assert.deepEqual(await status(),['riverbank',0]);
  await tap(.51,.64);
  await page.getByRole('heading',{name:'강기슭에 남긴 한 장'}).waitFor();
  assert.deepEqual(await status(),['quay',0]);
  await page.screenshot({path:path.join(out,'native-family.jpg'),quality:84});
  console.log('실제 게임의 WebGL 끔 경로 · 파낸 땅 먼저 → 재접속 → 강물 → 빈 곳은 보상 0 → 구덩이 정답 → 부두 대기');
}
module.exports={paperVillage,riverPictures};
