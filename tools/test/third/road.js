// node tools/test/third/road.js [사진 폴더] [영상 폴더]
// 공개 입력만 사용하는 고정 경로 회귀. 저장·정답 자료·캔버스 좌표·시간은 주입하지 않는다.
const check = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const out = process.argv[2] || 'dist/check/third-road';
const record = process.argv[3];
const before = !!process.env.ROAD_BEFORE;
async function play(browser,origin){
  const viewport = {width:390,height:844};
  const p = await browser.newPage({viewport,hasTouch:true,isMobile:true,reducedMotion:'reduce',
      recordVideo:record?{dir:record,size:viewport}:undefined});
  p.setDefaultTimeout(12500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const dialog=p.locator('#rd-dialog');
  const title=p.locator('#rd-title');
  const act=p.locator('#rd-act');
  const note=p.locator('#rd-toast');
  const status=p.locator('#rd-env');
  const button=name=>p.getByRole('button',{name,exact:true});
  const tap=async name=>{await ((await dialog.isVisible())?dialog:p).getByRole('button',{name,exact:true}).tap();if(record)await p.waitForTimeout(290);};
  const shot=async name=>{
    await p.waitForTimeout(record?690:210);
    await p.screenshot({path:path.join(out,name+'.png')});
    console.log(name,await title.innerText(),await status.innerText(),(await note.innerText()).slice(0,85));
    check(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));
  };
  async function walk(str){
    for(const dir of str){
      await p.locator('[data-go="'+dir+'"]').tap();
      if(record)await p.waitForTimeout(130);
    }
  }
  const next=()=>tap('다음 현장으로');
  async function sketch(id){
    if(before)return;
    await p.locator('#rd-find').tap();
    check(!(await p.locator('#rd-find').isVisible()));
    check.match(await note.innerText(),/✧/);
    if(id===1)await shot('01-발견');
  }
  async function pressWatch(){
    const at = await act.boundingBox();
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:at.x+at.width/2,y:at.y+at.height/2}]});
    await p.waitForTimeout(2600);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
    await p.waitForTimeout(210);
  }
  try{
    await p.goto(origin+'/expedition.html#road');
    await act.waitFor();await p.evaluate(()=>document.fonts.ready);
    await shot('01-수레');
    if(!before){
      await tap('원정 메뉴');await tap('소리 켜기');
      check.equal(await p.evaluate(()=>window.OnyouCampaign.sound()),true);
      await tap('소리 끄기');
      check.equal(await p.evaluate(()=>window.OnyouCampaign.sound()),false);
      await tap('지도 돌아가기');
      await sketch(1);
    }
    await act.tap();await tap('한 수 되돌리기');
    if (!before) {
      // 390×844 첫 수레 위를 짚어 반대쪽, 화살표 쪽으로 각각 한 번 민다.
      const canvas = p.locator('#rd-world');
      const box = await canvas.boundingBox();
      const touch = await p.context().newCDPSession(p);
      const drag = async sign=>{
        const point=f=>({x:box.x+box.width*(.56+sign*.11*f),y:box.y+box.height*(.57+sign*.05*f)});
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(0)]});
        for(const f of [.4,.7,1])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(f)]});
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await p.waitForTimeout(240);
      };
      const initial=await canvas.getAttribute('aria-label');
      await drag(-1);check.match(await note.innerText(),/화살표/);
      check.equal(await canvas.getAttribute('aria-label'),initial);
      await drag(1);await touch.detach();check.match(await note.innerText(),/작업대에 닿았다/);
      await shot('01-끌기');
    } else await walk('e');
    await act.tap();await tap('손으로 고르게 누르기');
    for(let i=0;i<3;i++)await tap('흙을 한 겹 누르기');
    await walk('ee');await shot('02-가로막힘');await walk('senwnee');
    await act.tap();await tap('여분 물병');await next();
    await walk('nnnne');await sketch(2);await act.tap();await shot('03-강둑');
    await p.reload();await act.waitFor();check.match(await status.innerText(),/1\/2/);
    await walk('eeeees');await act.tap();await shot('04-두자리');
    if(!before){
      const lens=dialog.locator('.rd-river input');
      await lens.press('Home'); check.match(await dialog.locator('.rd-river figcaption').innerText(),/물결/);
      await shot('04-발판');
      await dialog.locator('.rd-river canvas').tap({position:{x:250,y:48}});
      check.match(await dialog.locator('.rd-river figcaption').innerText(),/누이/);
      await shot('04-둑');
    }
    await next();
    await walk('nnnnen');await sketch(3);await act.tap();await shot('05-웅크림');
    if(!before){
      check.match(await note.innerText(),/이르다/);
      for(let i=0;i<5;i++)await tap('한 동작');
      await act.tap();check.match(await note.innerText(),/늦었다/);
      await shot('05-착지');
    }
    for(const [id,route] of [['강가',''],['부엌','eeeesess']]){
      await walk(route);
      for(let j=0;j<14;j++){
        await tap('한 동작');await p.waitForTimeout(60);await act.tap();
        if((await status.innerText()).includes(id==='강가'?'1/2':'2/2'))break;
      }
      await shot('06-'+id);
    }
    if(!before){
      check.equal(await dialog.locator('.rd-jumps img').count(),2);
      check.deepEqual(await dialog.locator('.rd-jumps img').evaluateAll(list=>list.map(img=>img.naturalWidth)),[320,320]);
    }
    await next();await walk('e');await act.tap();await shot('07-발자국');
    await walk('nnenn');await sketch(4);await act.tap();await shot('08-합류');
    await p.reload();await act.waitFor();check.match(await status.innerText(),/2\/3/);
    await walk('eesees');await act.tap();await shot('09-세친구');
    await walk('nnenne');await act.tap();
    for(let i=0;i<3;i++)await dialog.locator('.rd-opts button').first().tap();
    await next();await walk('ee');await sketch(5);await shot('10-물통');
    if(!before){
      check(await p.locator('.rd-wait.rd-thirst').isVisible());
      await tap('원정 메뉴');await tap('이 현장 다시 시작');await tap('다시 시작');
      await p.reload();await act.waitFor();
      check.match(await p.locator('#rd-inventory').innerText(),/점선/);
      await shot('10-지난길');
      await walk('ee');
      for(let i=0;i<15;i++)await p.locator('.rd-wait').tap();
      check.match(await p.locator('#rd-inventory').innerText(),/물이 없다/);
      await shot('10-빈물통');
      await p.locator('.rd-wait').tap();
      await tap('현장 다시 걷기');
      await walk('ee');
    }
    await p.locator('.rd-wait').tap();await shot('11-햇볕');await tap('한 수 되돌리기');
    await walk('en');await act.tap();await shot('12-차양');
    await walk('eeennnenn');await act.tap();await shot('13-샘');await next();
    for(const route of ['ennn','enneen','essees']){
      await walk(route);if(route==='ennn')await sketch(6);
      await act.tap();
      await tap(route==='essees'?'세 기록 재구성':'지도 돌아가기');
    }
    const events=['산 위에서 백성을 위해 간구','송아지와 춤을 직접 봄','이튿날 다시 용서를 구함'];
    for(const i of [0,2,1])await tap(events[i]);
    await tap('기록 대조');await shot('14-증언');
    if(!before){
      check.equal(await dialog.locator('[data-fixed]').count(),1);
      await p.reload();await act.waitFor();await act.tap();
      check.equal(await dialog.locator('[data-fixed]').count(),1);
    }
    for(const i of before?[0,1,2]:[1,2])await tap(events[i]);
    await tap('기록 대조');await next();
    for(const [n,route] of [[1,'ene'],[2,'eeenenn']]){
      await walk(route);if(n===1)await sketch(7);
      await act.tap({timeout:10000});
      if(!before){
        if((await status.innerText()).includes('떠오른다'))check.doesNotMatch(await note.innerText(),/진을 쳤다|아직 머문다/);
        if(n===1)await pressWatch();
        else await act.press('Space',{delay:2450});
        check.doesNotMatch(await note.innerText(),/길을 나선다/);
        check.match(await status.innerText(),/떠오른다/);
        await shot('15-짐'+n);
      }
      for(let i=0;i<8;i++){
        if((await note.innerText()).includes('길을 나선다'))break;
        await act.tap();
      }
      check.match(await note.innerText(),/길을 나선다/);
      await shot('16-출발'+n);
    }
    await walk('enn');await act.tap();await tap('여정 마치기');
    await p.getByRole('heading',{name:'길 끝의 기록'}).waitFor();
    check.equal(await dialog.locator('details').count(),7);
    await shot('17-기록');
    if(!before){
      check.match(await dialog.innerText(),/7 \/ 7/);
      await p.reload();await dialog.waitFor();
      check.match(await dialog.innerText(),/7 \/ 7/);
      await dialog.locator('summary').nth(1).tap();
      await dialog.locator('.rd-river canvas').waitFor();
      await shot('18-두자리기록');
      await tap('지도 돌아가기');
      await tap('원정 메뉴');await tap('다른 장비로 다시 걷기');
      await tap('기록');
      await dialog.locator('summary').first().tap();
      await shot('19-지난원정');
    }
    check.deepEqual(errors,[]);
    console.log('일곱 길 새 방문 · 터치·재개·오답·완주 통과');
  }catch(e){
    console.error(errors,(await p.locator('body').innerText()).slice(-660));
    await shot('오류');throw e;
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{await play(browser,await gameOrigin(browser));}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
