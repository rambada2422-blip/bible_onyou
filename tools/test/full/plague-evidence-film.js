// Check the reviewed media independently of the future manuscripts' gameplay.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin } = require('../game-server');

const root = path.resolve(__dirname,'../../..');
const cards = [
  [7,'02','d0c205e0c31cf33a0c618a3d4e33b7f381425124'],
  [8,'03','562fa832fcf2411666e537a284f3330d352bdd42'],
  [9,'05','2e999cfb24fbc5d4409991d04f93e604b7689e25'],
  [10,'06','a59317aa4b77bc539264f1f9530062a04c166959'],
  [11,'07','6f3b2f9d167994812b2a2df88dbac0ea9ef2aa1a']
];
async function mount(page, card, replay = false) {
  await page.evaluate(({card,replay}) => {
    window.continued = [];
    const film = BO.plagueEvidenceFilm;
    const options = {completed:true,muted:true,onContinue:reason=>window.continued.push(reason)};
    document.body.replaceChildren(replay ? film.replay(card,options) : film.show(card,options));
  },{card,replay});
}
async function metadata(page) {
  await page.waitForFunction(() => document.querySelector('video').readyState >= 1);
  return page.locator('video').evaluate(v=>({
    url:v.currentSrc, width:v.videoWidth, height:v.videoHeight, duration:v.duration,
    muted:v.muted, tracks:v.textTracks.length
  }));
}

(async()=>{
  for (const [,n,hash] of cards) {
    const bytes=fs.readFileSync(path.join(root,'videos/exodus-plagues/plague-'+n+'.mp4'));
    assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),hash);
  }
  const browser = await chromium.launch();
  try {
    const origin = await gameOrigin(browser);
    const page = await browser.newPage();
    await page.route('**/film-test.html',route=>route.fulfill({
      contentType:'text/html',body:'<!doctype html><body><script>window.BO={}</script><script src="/web/js/plague-evidence-film.js"></script>'
    }));
    await page.goto(origin+'/film-test.html');
    for (const [card,n] of cards) {
      await mount(page,card);
      const info=await metadata(page);
      assert.deepEqual(info,{
        url:origin+'/videos/exodus-plagues/plague-'+n+'.mp4',
        width:720,height:1080,duration:6,muted:true,tracks:0
      });
      if (card===7) {
        await page.locator('video').evaluate(async v=>{await v.play();v.currentTime=v.duration-.25;});
        await page.waitForFunction(()=>window.continued.length>0);
        await page.locator('[data-frog-next]').click();
        assert.deepEqual(await page.evaluate(()=>window.continued),['ended']);
      } else {
        await page.locator('[data-frog-next]').click();
        assert.deepEqual(await page.evaluate(()=>window.continued),['skipped']);
      }
      assert.equal(await page.evaluate(card=>BO.plagueEvidenceFilm.replay(card)===null,card),true);
      if(card===9) {
        assert.equal(await page.evaluate(()=>BO.plagueEvidenceFilm.replay(9,{completed:true})===null),true);
      } else {
        await mount(page,card,true);
        const original=await metadata(page);
        assert.equal(original.url,origin+'/videos/exodus-palace/'+n+'.mp4');
        assert.deepEqual([original.width,original.height],[1920,1080]);
        assert(original.duration>6);
        await page.locator('[data-frog-next]').click();
      }
    }
    await page.route('**/plague-02.mp4',route=>route.abort());
    await mount(page,7);
    const status=page.getByRole('status');
    await status.waitFor();
    assert.match(await status.innerText(),/현장 기록/);
    await page.locator('[data-frog-next]').click();
    assert.deepEqual(await page.evaluate(()=>window.continued),['unavailable']);
    await mount(page,7);
    await status.waitFor();
    await page.unroute('**/plague-02.mp4');
    await page.getByRole('button',{name:'영상 다시 불러오기'}).click();
    assert.equal((await metadata(page)).duration,6);
    await page.locator('[data-frog-next]').click();
    assert.deepEqual(await page.evaluate(()=>window.continued),['skipped']);
    console.log('07–11 해시·모바일 영상 디코딩·재생 끝·건너뛰기·오류·재시도·결말 접근 · no errors');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
