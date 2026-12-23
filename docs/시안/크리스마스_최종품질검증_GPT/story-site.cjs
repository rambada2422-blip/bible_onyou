/* Run the repository's campaign driver against the local release build. Choose age
 * and companion on the normal title screen in the very same fresh browser context. */
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '../../..');
const origin = process.argv[2] || 'http://127.0.0.1:3722';
const out = path.resolve(process.argv[3] || 'dist/final-story');
const lossAfterRiver=process.argv[4]==='no-gl-after-river';
const noGL=process.argv[4]==='no-gl-from-title';
if(noGL) {
  const {chromium}=require('playwright');
  const launch=chromium.launch.bind(chromium);
  chromium.launch=(opts={})=>launch({...opts,args:[...(opts.args||[]),'--disable-webgl']});
}
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname)) throw Error('Use a local build.');
fs.mkdirSync(out,{recursive:true});
const {observe,timedWalk}=require('./verify.cjs');
process.argv = [process.execPath, path.join(root,'tools/test/full/road-complete.js'),out];
process.env.CAMPAIGN_AGE='0';
require(path.join(root,'tools/test/game-server')).gameOrigin = async () => origin;
const roadScenes = require(path.join(root,'tools/test/campaign/road-scenes'));
const steps=roadScenes.desertSteps;
roadScenes.desertSteps=async function(p,...args){
  await p.locator('#rd-world').waitFor();
  await p.screenshot({path:path.join(out,'desert-map.jpg'),quality:84});
  return steps(p,...args);
};
if(lossAfterRiver){
  const scenes=require(path.join(root,'tools/test/campaign/scenes'));
  const riverbank=scenes.riverbank;
  scenes.riverbank=async function(p,...args){
    await riverbank(p,...args);
    await p.context().addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...options){
        return /webgl/i.test(type)?null:get.call(this,type,...options);
      };
    });
    console.log('강기슭을 정상 조작한 뒤 다음 문서부터 WebGL 사용 불가');
  };
}
const {paperVillage,riverPictures}=require('./native-photo-path.cjs');
if(noGL) require(path.join(root,'tools/test/campaign/scenes')).riverbank=page=>riverPictures(page,out);
const arrival = require(path.join(root, 'tools/test/full/road-return'));
const handOver = arrival.handOver;
arrival.handOver = (page, plan, chosen, shot) => handOver(page, plan, chosen, async name => {
  await shot(name);
  if (name !== '사진을-건넸다') return;
  await page.locator('.n7-enter').tap();
  await page.locator('.n7-view[open] .n7-toggle:enabled').waitFor();
  await page.locator('.n7-mark').filter({hasText:'건넨 순간'}).tap();
  const words = await page.locator('#n7-action').innerText();
  if (!words.includes('두 손으로 받아요')) throw Error('The handoff did not appear');
  await page.screenshot({path:path.join(out, 'last-scene.jpg'),quality:84});
  await page.locator('.n7-mark').filter({hasText:'내 사진'}).tap();
  if (!(await page.locator('#n7-action').innerText()).includes('내 사진')) throw Error('Missing last photo');
  await page.getByRole('button',{name:'연구실로',exact:true}).tap();
  console.log('마지막 10초 장면 · 사진 건넨 순간과 내 사진을 보고 연구실로 복귀');
});
const first = require(path.join(root,'tools/test/full/plague-campaign'));
const run = first.run;
first.run = (browser,url,plan,onward) => {
  const session = { async newContext(options) {
    const ctx = await browser.newContext(options);
    const p = await ctx.newPage();
    try {
      await p.addInitScript(observe);
      await p.goto(origin+'/index.html');
      await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();
      await p.locator('.char').first().tap();
      await p.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
      await p.locator('.hub #campaign-open').waitFor();
      console.log('시간표에서 확인한 친구와 나이',await p.locator('.hub-head .who').innerText());
      const villageEntrance=p.locator('.hub #hub-goshen');
      if(await villageEntrance.count()){
        await villageEntrance.tap();
        console.log('시간표 첫 화면의 고센 마을 단추를 사용');
      }else{
        await p.getByRole('button',{name:'출애굽기 원정',exact:true}).tap();
        await p.locator('#cx-road').tap();
      }
      const times=noGL ? await paperVillage(p) : await timedWalk(p,true);
      const own=await p.evaluate(()=>({village:JSON.parse(localStorage.getItem('onyou.goshen-village.v1'))?.step,
        next:JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).i,
        campaign:OnyouCampaign.status(0).count}));
      if((!noGL&&own.village!=='done')||own.next!==1||own.campaign!==0)throw Error('Unexpected handoff '+JSON.stringify(own));
      console.log('같은 저장의 고센 선택 현장',JSON.stringify({own,times}));
      await p.getByRole('button',{name:'원정 메뉴',exact:true}).tap();
      await p.getByRole('button',{name:'탐험 입구',exact:true}).tap();
      await p.locator('#title-more,.hub #campaign-open').first().waitFor({state:'attached'});
      console.log('원정 메뉴에서 돌아온 주소',p.url());
    } catch(e){
      console.error('고센 접속 경로',p.url(),e.message);
      await p.screenshot({path:path.join(out,'entry-failure.jpg'),quality:80,timeout:10000}).catch(()=>{});
      await ctx.close();throw e;
    }
    await p.close();
    return ctx;
  }};
  return run(session,url,plan,onward);
};
require(process.argv[1]);
