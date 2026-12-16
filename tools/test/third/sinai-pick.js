// 광야까지 마친 가상 저장으로 출발한다. 시내산 이후는 실제 화면에서 사진과 대상을 고른다.
// node tools/test/third/sinai-pick.js 증거폴더 [웹기본주소] [녹화폴더]
'use strict';
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const R=require('../campaign/road-scenes');
const [out,site,movie]=process.argv.slice(2);

async function play(browser,url,age) {
  const [width,height]=[[320,568],[390,844],[1366,768]][age];
  const recordVideo=movie&&age===0 ? {dir:movie,size:{width,height}} : undefined;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:age<2,recordVideo,
    reducedMotion:age?'no-preference':'reduce'});
  const page=await ctx.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(25000);
  const tap=name=>R.button(page,name).tap();
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(out,age+'-'+name+'.jpg'),quality:87});
    if(recordVideo)await page.waitForTimeout(600);
  };
  const progress=()=>page.evaluate(()=>window.OnyouCampaign.roadStatus());
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).wilderness.labPrint);
  try {
    await page.goto(url);
    await page.evaluate(k=>{
      const done=Object.fromEntries(window.OnyouCampaign.missions.map(m=>[m.id,true]));
      const slot={done,note:{},at:'passover',departed:true,road:{done:{sea:true,desert:true},note:{},marks:{}}};
      localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:k,sound:false,slots:{[k]:slot}}));
      const t=BO.content.tiers[k];
      localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier:t.id,char:t.char,done:{},cards:[],notes:{},routed:false}));
    },age);
    await page.goto('about:blank');
    await page.goto(url+'#road-sinai');
    await R.sinai(page,{free:age===2 ? null:[.52,.30]});
    await tap('금송아지 사건으로');
    await R.calf(page,{slip:true});
    await tap('성막으로 떠나기');
    const pins=page.locator('.campaign-pin'),last=pins.last();
    await last.waitFor();
    await shot('01-사진');
    const original=await progress();
    assert.equal(original.count,3);
    assert.equal(await pins.count(),age===2?2:3);
    assert.equal(await saved(),undefined);
    const selected=page.locator('.campaign-pin[aria-pressed=true]');
    await pins.first().tap();
    assert.equal(await selected.count(),1);
    await pins.first().tap();
    assert.equal(await selected.count(),0);
    assert.equal(await saved(),undefined);
    if(age===2)await last.press('Space');else await last.tap();
    assert.equal(await selected.count(),1);
    const print=await R.cropOf(last), kept=await saved();
    assert.equal(kept.scene,'arrival');
    assert.deepEqual(await progress(),original);
    await shot('02-장막표시');
    for (const view of age===0?[{width:568,height:320},{width,height}]:[{width,height}]) {
      await page.setViewportSize(view);
      const bounds=await pins.evaluateAll(cards=>cards.map(c=>{
        const r=c.getBoundingClientRect();
        return [Math.floor(r.width),Math.floor(r.height),Math.max(0,-r.left, r.right-innerWidth),c.scrollWidth-c.clientWidth];
      }));
      assert(bounds.every(([w,h,o,s])=>Math.min(w,h)>=44 && o<=1 && s<=1),JSON.stringify(bounds));
      if(view.width===568)await shot('03-가로');
      const actions=await page.locator('#road-sinai-card > button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().bottom));
      assert(actions.every(y=>y<=view.height+1),JSON.stringify(actions));
      console.log(age,view,bounds);
    }
    await tap('성막에서 구름 살펴보기');
    await R.button(page,'머문 때').waitFor();
    await page.reload();
    await R.button(page,'머문 때').waitFor();
    assert.deepEqual(await saved(),kept);
    await R.tabernacle(page);
    await tap(R.words(age).ready);
    await R.assemble(page);
    const chosen=page.locator('.rv-use[aria-pressed=true]');
    await chosen.waitFor();
    assert.equal(await R.cropOf(chosen),print);
    assert.match(await chosen.innerText(),/산 앞에 친 장막/);
    await shot('04-미리고른사진');
    let want=print;
    if(age===1){
      const change=page.locator('.rv-use').filter({hasText:'멀리 선 백성'});
      await change.tap();
      want=await R.cropOf(change);
      assert.notEqual(want,print);
      assert.equal(await saved(),undefined);
      await page.reload();
      await chosen.waitFor();
      assert.equal(await R.cropOf(chosen),want);
      await shot('05-마음바꾸기');
    }
    await tap(R.words(age).carry);
    await page.locator('.rv-lab').waitFor();
    assert.equal(await saved(),undefined);
    await R.labCell(page,{slip:true});
    await shot('06-전달전');
    const picked=await page.evaluate(()=>BO.app2d.state.exodusTrail.tentRecord.trip.photo);
    if(age===1)assert.equal(picked.scene,'witness');else assert.deepEqual(picked,kept);
    await tap('최현 박사에게 사진 건네기');
    await page.waitForFunction(()=>window.OnyouCampaign.roadStatus().count===5);
    assert.deepEqual((await progress()).marks.photo,picked);
    await shot('07-도착');
    assert.deepEqual(errors,[]);
    console.log(age,'시내산 3/5 유지, 취소와 다시 고르기, 회전 또는 키보드, 재접속, 도착 5/5',picked);
  } catch(e) {
    console.error(errors);
    await shot('오류').catch(()=>{});
    throw e;
  } finally {await ctx.close();}
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try {
    const url=(site||await gameOrigin(browser)).replace(/\/$/,'')+'/preview.html';
    for (const k of [0,1,2])await play(browser,url,k);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
