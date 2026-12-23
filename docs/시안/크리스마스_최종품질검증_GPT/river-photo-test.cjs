// Inject the study into one local browser context and follow the genuine mission.
// No calls to campaign completion or storage mutation from this test.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../..');
const {recordFocus}=require(path.join(root,'tools/test/goshen-focus'));
const {quay}=require(path.join(root,'tools/test/campaign/scenes'));
const origin=process.argv[2] || 'http://127.0.0.1:3722';
const out=path.resolve(process.argv[3] || 'dist/quality/river-study');
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname)) throw Error('Use a local release build.');
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({args:['--disable-webgl']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/quality-river-water.jpg',r=>r.fulfill({path:path.join(root,'web/assets/bg/plague-water.jpg'),contentType:'image/jpeg'}));
    await page.route('**/goshen.html*',async route=>{
      const resp=await route.fetch(), original=await resp.text();
      const originalAction="{label:'두 장소 사진 보기', run:() => location.assign((window.GoshenPacked ? './' : '../') + 'index.html'+returnScene)}";
      assert.equal(original.split(originalAction).length,2,'Only patch the existing photo action.');
      const study=fs.readFileSync(path.join(__dirname,'river-photo-study.js'),'utf8');
      const patched=original.replace(originalAction,()=> `(river && OnyouCampaign.tier()===0
        ? {label:'두 장소 사진 보기', run:async() => {mission=await openRiverPhotoStudy(ui,sound)}}
        : ${originalAction})`);
      await route.fulfill({response:resp,body:patched.replace('</head>',()=>'<script>window.riverStudyWater="./quality-river-water.jpg";'+study+'</script></head>')});
    });
    const btn=name=>page.getByRole('button',{name,exact:true});
    const progress=()=>page.evaluate(()=>{const s=OnyouCampaign.status(0);return {stage:s.firstStage,count:s.count};});
    await page.goto(origin+'/');
    await page.locator('#title-main').tap();
    await page.locator('.tier').first().tap();
    await page.locator('.char').first().tap();
    await btn('출발 준비 완료').tap();
    await page.locator('.hub #campaign-open').tap();
    await page.locator('#campaign-continue').tap();
    await btn('두 장소 사진 보기').tap();
    const card=id=>page.locator('.qa-river-places [data-place='+id+']');
    await card('river').waitFor();
    await page.screenshot({path:path.join(out,'river-study.jpg'),quality:84});
    await page.setViewportSize({width:320,height:568});
    for (const id of ['river','bank']) {
      const box=await card(id).boundingBox();
      assert(box && box.y>=0 && box.y+box.height<=568 && box.height>=44);
    }
    await page.setViewportSize({width:390,height:844});
    await card('river').tap();
    await recordFocus(page);
    await btn('다시 걷기').tap();
    assert.deepEqual(await progress(),{stage:'riverbank',count:0});
    await page.reload();
    await btn('두 장소 사진 보기').tap();
    await card('bank').waitFor();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')).seen),['river']);
    await card('bank').tap();
    await recordFocus(page);
    await btn('다시 걷기').tap();
    await card('bank').tap();
    const image=btn('내 사진에서 사람들이 판 땅 짚기');
    const bounds=await image.boundingBox();
    assert(bounds);
    const tapAt=(x,y)=>page.touchscreen.tap(bounds.x+bounds.width*x,bounds.y+bounds.height*y);
    await tapAt(.92,.12);
    assert.deepEqual(await progress(),{stage:'riverbank',count:0});
    await tapAt(.51,.63);
    await btn('그 뒤 바로의 반응').waitFor();
    assert.deepEqual(await progress(),{stage:'quay',count:0});
    await page.reload();
    await btn('두 장소 사진 보기').tap();
    await btn('그 뒤 바로의 반응').waitFor();
    assert.deepEqual(await progress(),{stage:'quay',count:0});
    await btn('그 뒤 바로의 반응').tap();
    await btn('나일강 부두로').tap();
    const cdp=await page.context().newCDPSession(page);
    await quay(page,cdp,0);
    assert.deepEqual(await progress(),{stage:'done',count:1});
    await page.locator('#frogContinue').tap();
    await page.waitForURL(/#frogs/);
    assert.deepEqual(await progress(),{stage:'done',count:1});
    await page.screenshot({path:path.join(out,'river-study-frogs.jpg'),quality:84});
    assert.deepEqual(errors,[]);
    console.log('8~10세 시제품 · WebGL 끔 · 새 프로필 → 두 사진 → 중간 재접속 → 빈 곳 오답 → 구덩이 → 기존 가족 카드 → 부두 완료 → 둘째 재앙, 첫째 1/10');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
