// 발자국 위 바람과 짐. 거리, 안내, 화면만 보고 걷는다. 브라우저 저장은 검증 시점에만 읽는다.
'use strict';
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {openOfflineBundle,watchOfflineRequests}=require('../game-server');
const [out,origin='dist/expedition.html',age='2',pass='after']=process.argv.slice(2);
const before=pass==='before',web=origin.startsWith('http');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM});
  try {
    const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true,
      reducedMotion:age==='2'?'reduce':'no-preference',offline:!web});
    ctx.setDefaultTimeout(9500);ctx.setDefaultNavigationTimeout(45000);
    const requests=web?[]:watchOfflineRequests(ctx),errors=[];
    ctx.on('weberror',e=>errors.push(e.error().message));
    const p=web?await ctx.newPage():await openOfflineBundle(ctx,origin);
    if(web)await p.goto(origin+'expedition.html');
    const by=id=>p.locator('#cx-'+id);
    const button=name=>p.getByRole('button',{name,exact:true});
    const tap=name=>button(name).tap();
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.crossing.v1')));
    const shot=async name=>{
      await p.screenshot({path:path.join(out,name+'.jpg'),quality:89});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    };
    const wait=ms=>p.waitForTimeout(ms);
    const hold=async ms=>{
      await p.keyboard.down('Space');await wait(ms);await p.keyboard.up('Space');
    };
    let axis='';
    async function steer(k){
      if(axis===k)return;
      if(axis)await p.keyboard.up(axis);
      if(k)await p.keyboard.down(k);
      axis=k;
    }
    async function review(side,prefix,snapshot){
      const data=snapshot.trails[side],events=data.signals;
      assert(events.length>0);assert.equal(events.filter(e=>e.action==='low').length,data.sync);
      const pack=events.findIndex(e=>e.bag);
      assert(pack>=0&&events[pack].lift>=74);
      if(side==='shelf')assert(events[pack].tries>=1);
      const enter=async()=>tap((side==='open'?'트인 모랫길':'바위 그늘길')+' 신호 짚기');
      await enter();
      const descend='↓ 몸 낮추기',raise='↑ 짐 들기';
      const rail=p.locator('.cx-scrub'),image=p.locator('.cx-shot');
      const active=async()=>Number(await rail.getAttribute('aria-valuenow'))-1;
      async function drag(node,x,y,x2,y2){
        await node.scrollIntoViewIfNeeded();const r=await node.boundingBox();
        const cdp=await ctx.newCDPSession(p);
        const touch=(type,i)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{
          x:r.x+r.width*(x+(x2-x)*i/6),y:r.y+r.height*(y+(y2-y)*i/6)
        }]});
        await touch('touchStart',0);
        for(let i=1;i<=6;i++)await touch('touchMove',i);
        await touch('touchEnd');await cdp.detach();
      }
      const count=await active();await shot(prefix+'-첫신호');
      const first=events[count];
      await tap(first.bag?descend:raise);await shot(prefix+'-방향오답');
      assert(!(await read()).signals[count].seen);
      await drag(image,.55,first.bag?.85:.15,.54,first.bag?.12:.87);
      await shot(prefix+'-동행');assert((await read()).signals[count].seen);
      await drag(rail,.1,.5,.99,.5);
      assert.equal(await active(),events.length-1);await shot(prefix+'-끝신호');
      await rail.press('Home');
      for(let i=0;i<pack;i++)await rail.press('ArrowRight');
      assert.equal(await active(),pack);await shot(prefix+'-짐신호');
      await drag(image,.69,.85,.68,.12);assert((await read()).signals[pack].seen);
      await shot(prefix+'-짐연습');
      await p.setViewportSize({width:568,height:320});
      await wait(200);await shot(prefix+'-회전');
      const regions=await p.locator('.cx-memory button').evaluateAll(nodes=>nodes.map(b=>b.getBoundingClientRect().toJSON()));
      assert(regions.every(r=>r.width>=44&&r.height>=44));
      await button('다음 신호').press('Enter');
      const at=await active();await button(events[at].bag?raise:descend).press('Enter');
      await shot(prefix+'-키보드');assert((await read()).signals[at].seen);
      await p.setViewportSize({width:320,height:568});await wait(200);await shot(prefix+'-세로');
      const ready=await button(descend).boundingBox();
      assert(ready.y+ready.height<=568.5,'작은 화면에서 손동작 단추가 보여야 함');
      await tap('기억으로 찾기');
      const low=events.findIndex(e=>e.action==='low');
      const target=age==='0'||low<0?pack:low;
      const towards=target===0?1:0;
      if(towards)await tap('다음 신호');
      await tap(events[towards].bag?raise:descend);await shot(prefix+'-기억오답');
      assert(!(await read()).signals[towards].found);
      await rail.press('Home');for(let i=0;i<target;i++)await rail.press('ArrowRight');
      await tap(events[target].bag?raise:descend);await shot(prefix+'-기억정답');
      assert((await read()).signals[target].found);
      await tap('두 길 지도로');await shot(prefix+'-지도기록');
      const again=await read();
      for(const k of ['z','x','light','school','traveler','route','gusts','sync','back','ended','sound','friend','track'])assert.deepEqual(again[k],snapshot[k]);
      assert.equal(again.sound,false);assert.deepEqual(again.trails[side].signals,again.signals);
      await p.reload();await tap('건너편 다시 보기');await tap('걸어온 길 보기');
      await shot(prefix+'-지도재개');assert.deepEqual((await read()).trails[side].signals,again.signals);
      if(side==='shelf'){
        await tap('트인 모랫길 신호 짚기');await shot(prefix+'-다른길기록');
        await p.keyboard.press('End');await tap('두 길 지도로');
      }
      await p.setViewportSize({width:360,height:740});
    }
    await by('start').waitFor();
    await by('sound').tap();await p.locator('.cx-person').selectOption(age);
    await shot('00-동료');await by('start').tap();
    for(const side of ['open','shelf']){
      const prefix=side==='shelf'?'2-그늘':'1-모래',direction=side==='shelf'?'a':'d';
      let choice=false,rest=false,released=false,wind=0,last='',avoid=false;
      await by('pace').tap();await steer('a');
      for(let i=0;i<720;i++){
        const view=await p.evaluate(()=>{
          const text=name=>document.getElementById('cx-'+name).innerText;
          return {left:parseInt(text('metres'),10), action:text('use'), text:text('message'),
            mode:document.querySelector('#crossing').dataset.mode};
        });
        if(view.mode==='end')break;
        if(view.mode==='pause'){await tap('계속 걷기');continue;}
        const z=128-view.left;
        if(last!==view.text)console.log(prefix,view.left,view.text);
        const newWind=view.text.includes('팽팽')&&view.text!==last;
        last=view.text;
        if(view.action==='등불에 답하기'){await by('use').tap();continue;}
        if(!choice&&z>=20){
          choice=true;await steer('');await p.locator('.cx-branch.'+side).tap();await shot(prefix+'-갈림길');continue;
        }
        if(newWind) {
          wind++;await shot(prefix+'-바람'+wind);
          if((side==='shelf'&&wind===2)||(side==='open'&&wind===1)){
            await hold(2620);await shot(prefix+'-낮춤'+wind);
          }
          continue;
        }
        if(!rest&&z>=40) {
          rest=true;await by('pace').tap();
          if(side==='open'){
            await steer('');await by('pause').tap();await tap('걸어온 길 보기');
            await shot(prefix+'-중간지도');await tap('멈춘 길로 돌아가기');await tap('계속 걷기');
          }
        }
        if(!avoid&&view.text.includes('모래를 누르면')){
          avoid=true;await steer(view.text.includes('왼쪽')?'a':'d');await wait(950);continue;
        }
        if(view.action==='짐 함께 들기'){
          await steer('');
          if(!released&&side==='shelf'){
            released=true;await hold(250);await shot(prefix+'-짐내림');
          }
          await hold(2070);await shot(prefix+'-짐들기');continue;
        }
        if(z>=55)await steer('d');else if(z>=36)await steer(direction);
        await wait(115);
      }
      await steer('');await by('panel').waitFor();await shot(prefix+'-도착');
      const trip=await read();assert(trip.ended&&trip.traveler);assert.equal(trip.route,side);
      console.log('도착',prefix,JSON.stringify(trip.trails[side]));
      await tap('걸어온 길 보기');await shot(prefix+'-지도');
      if(!before)await review(side,prefix,trip);
      await tap('건너편으로 돌아가기');
      if(side==='open')await tap('다른 길로 건너기');
    }
    assert.deepEqual(errors,[]);
    if(!web)assert.equal(requests.length,0);
    await ctx.close();
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
