// 보조 검사만을 위한 모의 저장. 기록 없는 첫 진입과 실제 조작은 entry-flow.js가 따로 검증한다.
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gameOrigin,proxy} = require('../game-server');
const out = path.resolve(process.argv[2] || 'dist/check/entry-state');
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const url = process.argv[3] || await gameOrigin(browser)+'/index.html';
    const p = await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(20000); p.setDefaultNavigationTimeout(60000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    const tap = name => p.getByRole('button',{name,exact:true}).tap();
    const shot = name => p.screenshot({path:path.join(out,name+'.png')});
    const read = () => p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')));
    const status = n => p.evaluate(n=>window.OnyouCampaign.status(n),n);
    const choose = async n=>{
      await tap('단계');
      await p.locator('.tier').nth(n).tap();
      await tap('출발 준비 완료');
    };
    const field = {stageIds:['sinai'],stops:[{personalPhoto:{scene:'arrival',xy:[33,64]}}],earned:[true]};
    const save = {
      v:1,tier:'t1',char:'hyu',done:{},cards:[],notes:{},routed:false,
      journey:{tier:'t1',id:'EX-00',step:'arrive'},pausedJourneys:{'EX-01':{tier:'t1',id:'EX-01',step:'beat-1'}},
      palace:{chapter:9,beat:0,readChapters:{0:true,1:true,8:true},darknessVisit:{chapter:8,beat:1}},
      passover:{step:9,seen:0,tourRoom:{step:9,seen:2}},wilderness:field
    };
    await p.goto(url+'#home');
    await p.evaluate(seed=>localStorage.setItem('bo_demo_v1',JSON.stringify(seed)),save);
    await p.reload();
    try {
      await p.locator('[data-place=lab]').tap();
      assert.equal(await p.locator('.lab-count').innerText(),'현장 도감 0/10 · 왕궁 이야기 3/10');
      assert.equal(await p.locator('.lab-entry button').count(),0);
      assert.equal(await p.locator('button.lab-entry').count(),1);
      assert.equal(await p.locator('.lab-entry').filter({hasText:'왕궁 이야기 봄'}).count(),2);
      assert(!await p.getByRole('button',{name:/가족 카드/}).count());
      await shot('01-관람과현장분리');
      await tap('돌아가기');
      await choose(2);
      assert.equal((await status(0)).palaceRead,3);
      assert.equal((await status(2)).palaceRead,0);
      const hidden = await read();
      for (const k of ['journey','pausedJourneys','palace','passover','wilderness']) assert(!hidden[k],k);
      await p.reload();
      await choose(0);
      const returned = await read();
      for (const k of Object.keys(save)) assert.deepEqual(returned[k],save[k],k);
      assert.equal((await status(0)).palaceRead,3);
      assert.equal((await status(0)).parts,0);
      console.log('왕궁 관람과 현장 분리, 두 나이 교체 후 여정·왕궁·유월절·시내산 사진 복구');
      await p.evaluate(()=>{
        const c = window.OnyouCampaign;
        const done = Object.fromEntries(c.missions.map(m=>[m.id,true]));
        const road = {done:Object.fromEntries(c.legs.map(m=>[m.id,true])),note:{},marks:{photo:{scene:'arrival',xy:[33,64]}}};
        localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:0,sound:false,slots:{0:{done,note:{},at:'passover',departed:true,road}}}));
      });
      await p.reload();
      await p.locator('[data-place=lab]').tap();
      assert.deepEqual(await p.locator('.lab-amount').allTextContents(),['3/3','3/3','4/4']);
      assert.equal(await p.locator('.lab-count').innerText(),'현장 도감 10/10 · 왕궁 이야기 3/10');
      assert.equal(await p.locator('.lab-photos .campaign-photo').getAttribute('data-xy'),'33,64');
      await shot('02-조각과사진');
      await tap('아홉째 재앙 · 1분 가족 카드');
      await tap('보호자와 읽기');
      await shot('03-가족카드');
      await tap('닫기');
      await tap('최현 박사에게 건넨 사진 보기');
      assert.equal(await p.locator('#road-photo').getAttribute('data-xy'),'33,64');
      await shot('04-연구실');
      assert.equal((await status(0)).parts,10);
      assert.deepEqual(await read(),returned);
      console.log('열 조각·사진·가족 카드·연구실 재방문, 기존 진행 불변');
      await p.evaluate(()=>{
        const key='onyou.campaign.v1', data=JSON.parse(localStorage.getItem(key));
        delete data.slots[0].road;
        localStorage.setItem(key,JSON.stringify(data));
      });
      await p.goto(url+'#campaign');
      await p.reload();
      const contrast=async selector=>{
        const control=p.locator(selector);
        await control.scrollIntoViewIfNeeded();
        const ratio=await control.evaluate(e=>{
          const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((n,x,i)=>{
            const q=Number(x)/255;
            return n+[.2126,.7152,.0722][i]*(q<=.04045?q/12.92:Math.pow((q+.055)/1.055,2.4));
          },0);
          const style=getComputedStyle(e);
          return (luminance(style.color)+.05)/(luminance(style.backgroundColor)+.05);
        });
        console.log(selector, '명도 대비',ratio.toFixed(2));
        assert(ratio>=4.5);
      };
      await contrast('.entry-pillars');
      await shot('05-기둥갈림');
      await p.locator('#campaign-more summary').tap();
      await contrast('#campaign-family-again');
      await shot('06-가족카드입구');
      await tap('구름 기둥과 불 기둥 따라가기');
      await shot('07-구름기둥');
      assert.match(p.url(),/#pillar/);
      assert.deepEqual(errors,[]);
    } catch(e) {
      console.log(errors); await shot('중단'); throw e;
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
