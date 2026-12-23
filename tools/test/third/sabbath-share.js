/* 광야의 실제 접사·세 친구·두 날 사진으로 진입한다.
   입력은 화면에서만, 저장은 원래 기록이 바뀌지 않았는지 비교할 때만 읽는다. */
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [url,out,...modes]=process.argv.slice(2);
const layouts={
  작은손:[320,568,0,2],다른집:[360,740,0,1],세로:[390,844,1,2],
  가로:[568,320,2,1],자판:[1366,768,2,2],직행:[568,320,0,-1],미완성:[320,568,1,-1],두눈금:[320,568,2,2]
};
async function route(browser,mode){
  const [width,height,level,stamp]=layouts[mode],kb=mode==='자판',live=mode==='다른집'||mode==='직행';
  const p=await browser.newPage({viewport:{width,height},isMobile:!kb,hasTouch:!kb,reducedMotion:'reduce'});
  p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
  const act=b=>kb?b.press('Enter'):b.tap();
  async function tap(...names){for(const name of names)await act(btn(name));}
  const trip=q('.wf-trip'),sliders=trip.locator('input'),menu=q('.wf-live-stop>summary');
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
  async function drag(a,b){
    await a.scrollIntoViewIfNeeded();await b.scrollIntoViewIfNeeded();
    const pos=async n=>{const r=await n.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
    const start=await pos(a),end=await pos(b);
    await touch('touchStart',start);
    for(let j=1;j<=9;j++)await touch('touchMove',{x:start.x+(end.x-start.x)*j/9,y:start.y+(end.y-start.y)*j/9});
    await touch('touchEnd');
  }
  const shot=tag=>p.screenshot({path:path.join(out,mode+'-'+tag+'.jpg'),quality:88});
  async function view(tag){
    await p.waitForTimeout(90);await shot(tag);
    const metrics=await trip.evaluate(el=>{
      const area=el.parentNode;
      const buttons=[...area.querySelectorAll('button')].filter(b=>b.offsetWidth);
      const controls=[...buttons,...el.querySelectorAll('input')];
      const rects=controls.map(b=>b.getBoundingClientRect());
      const d=area.closest('dialog');
      return {buttons:buttons.length,letters:area.innerText.replace(/\s/g,'').length,
        extra:area.scrollWidth-area.clientWidth,
        missed:rects.filter(r=>r.width<43.98||r.height<43.98||r.left<-.5||r.right>innerWidth+.5).length,
        clipped:d?Math.ceil(Math.max(...rects.map(r=>r.bottom))-d.getBoundingClientRect().bottom):0};
    });
    console.log(mode,tag,JSON.stringify(metrics));
    assert(metrics.extra<=1&&!metrics.missed&&metrics.clipped<=1,'조작부 크기와 위치');
    if(!level)assert(metrics.buttons<=5&&metrics.letters<=120,'어린 연령의 단추와 문장');
  }
  async function survey(manna){
    await act(q('.wf-pin'));if(level)await act(q('.wf-role').first());
    await tap('접사 렌즈로 살펴보기');
    if(manna){
      await p.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');
      await tap('알갱이 위치 기록');await q('.wf-dialog').waitFor({state:'detached'});
    }
    if(!level)return;
    await act(q('.wf-role').nth(1));await p.getByRole('slider').press('End');await tap('장비 고정');
    await act(q('.wf-pin'));await act(q('.wf-role').nth(2));
    if(manna)await tap('땅 위 알갱이 관찰','거두는 사람들 관찰','담은 그릇 관찰','땅 위의 작은 알갱이');
    else await tap('일곱째 날','진영의 장막 관찰','여섯째 날','거두는 사람들 관찰','두 날의 진영');
  }
  async function open(id){
    if(live&&id==='sabbath'){await act(menu);return;}
    const node=q('.wf-map-stop [data-game="'+id+'"]');
    if(!await node.isVisible())await act(p.getByText('지도·놀이',{exact:true}));
    await act(node);await q('.wf-dialog').waitFor();
  }
  const protectedState=()=>p.evaluate(()=>{
    const saved=JSON.parse(localStorage.getItem('bo_demo_v1'));
    const {stops,earned,sketches,tentNotes,sound}=saved.wilderness;
    return {done:saved.done,cards:saved.cards,stops,earned,sketches,tentNotes,sound};
  });
  const values=()=>sliders.evaluateAll(nodes=>nodes.map(n=>Number(n.value)));
  async function set(index,value){
    const knob=sliders.nth(index);
    const first=Number(await knob.inputValue());
    for(let i=0;i<Math.abs(first-value);i++)await knob.press(first>value?'ArrowLeft':'ArrowRight');
    assert.equal(Number(await knob.inputValue()),value);
  }
  const memo=trip.locator('.wf-trip-memo');
  const sizes=async()=>trip.locator('.wf-trip-tent b').evaluateAll(nodes=>nodes.map(b=>Number(b.innerText.match(/(\d+)명/)[1])));
  const sum=nums=>nums.reduce((x,y)=>x+y,0);
  const names=['잎','해','물결'];
  const expected=[[1,3,2],[2,3,4],[2,4,3]][level];
  async function split(goal){
    if(!level)await drag(btn(goal[0]+'몫'),trip.locator('.wf-trip-counts>span').last());
    else if(level===1)await set(0,sum(goal));
    else{await set(0,goal[0]);await set(1,goal[1]);}
    assert.equal(await trip.locator('.wf-trip-counts>span').last().innerText(),'내일 '+sum(goal)+'몫');
  }
  async function judge(goal){
    await tap('하루 넘기기');await trip.locator('.wf-trip-reason').waitFor();
    assert.match(await trip.innerText(),/두 날 모두/);
    assert.deepEqual(await sizes(),goal);
    assert.deepEqual(await trip.locator('.wf-trip-review').evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('.mt-cup:not(.mt-empty)').length)),goal);
  }
  try{
    await p.goto(url+'#pillar');await act(q('.tier').nth(level));await tap('출발 준비 완료');
    await p.goto(url+(mode==='직행'?'#manna-rest':'#manna'));
    await tap('설정','소리 켜짐');await btn('소리 꺼짐').waitFor();await tap('닫기');
    if(mode!=='직행'){
      await survey(true);await open('manna');await tap('최온 그릇','휴 그릇','온우 그릇');
      await act(q('.mt-open'));
      const home=i=>q('.mt-tent').nth(i);
      const order=!level?(stamp===2?[0,1,1,2,1,2]:[0,2,1,1,2,1]):
        level===1?(stamp<0?[1]:[1,1,2]):stamp===1?[1,1,2,1]:[1,1,1,2];
      for(const i of order){if(level)await act(home(0));await act(home(i));}
      if(stamp>=0){
        assert.match(await q('.wf-game-message').innerText(),new RegExp(names[stamp]+' 무늬'));
        await shot('00-만나장막');
        if(mode==='작은손'||mode==='가로')await tap('다른 배치로');
      }
      await act(q('.mt-exit'));await tap('닫기','여섯째 날과 일곱째 날 답사하기');
    }
    await survey(false);await open('sabbath');await tap('내일 그릇');await shot('01-두몫');
    if(width===568){
      for(const selector of ['.wf-trip-open','.wf-day-sort']){
        const r=await q(selector).boundingBox();
        assert(r.y>=0&&r.y+r.height<=height+.5,'두 몫 뒤 사진과 장막 단추가 함께 보여야 함');
      }
    }
    const photos=mode==='세로'||mode==='가로'||live;
    if(photos)await tap('두 날의 사진 맞추기','진영의 장막 고르기','일곱째 날 사진 놓기','거두는 사람들 고르기','여섯째 날 사진 놓기');
    if(photos&&width===568){
      await p.waitForTimeout(180);await shot('01b-두사진');
      for(const selector of ['.wf-trip-open','.wf-day-keys button:first-child','.wf-day-keys button:last-child']){
        const visible=await q(selector).evaluate(b=>{
          const r=b.getBoundingClientRect();
          return r.bottom<=innerHeight+.5&&r.top>=0&&r.height>=44&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        });
        assert(visible,'두 사진과 장막 단추가 작은 가로에 함께 보여야 함');
      }
    }
    const old=await protectedState();
    assert.equal(old.sound,false);
    const entry=q('.wf-trip-open');
    assert.match(await entry.innerText(),new RegExp((stamp===-1?'연습':names[stamp])+' 장막의 이틀'));
    await act(entry);
    if(level){await view('02-이웃');await act(trip.locator('.wf-trip-house').first());}
    await view('03-처음');
    if(level===2){
      const supplies=await trip.locator('.wf-trip-tent b').evaluateAll(nodes=>nodes.map(b=>Number(b.innerText.match(/(\d+)몫/)[1])));
      await act(memo);assert.deepEqual((await sizes()).map(n=>2*n),supplies);await view('04-메모');
    }
    const current=stamp===-1?2:stamp,goal=await sizes();
    assert.deepEqual(goal,level?[expected[current],expected[0]]:[expected[current]]);
    const start=await values();
    if(level&&!kb){
      const slider=sliders.first(),box=await slider.boundingBox();
      const max=Number(await slider.getAttribute('max'));
      const here=box.x+14+(box.width-28)*start[0]/max,y=box.y+box.height/2;
      await touch('touchStart',{x:here,y});
      for(let i=1;i<=8;i++)await touch('touchMove',{x:here+(box.x+box.width-8-here)*i/8,y});
      await touch('touchEnd');
      assert.equal(Number(await slider.inputValue()),max,'터치로 눈금을 끝까지');
      await set(0,start[0]);
    }
    if(level===2){
      assert.equal(sum(start),sum(goal));assert.notDeepEqual(start,goal);
      if(kb){await p.keyboard.press('Tab');assert.equal(await q('input:focus').count(),1);}
    }else if(!level){
      await drag(btn((goal[0]-1)+'몫'),trip.locator('.wf-trip-counts>span').last());
      await drag(btn((goal[0]+1)+'몫'),trip.locator('.wf-trip-counts>span').last());
      assert.match(await trip.innerText(),new RegExp('내일 '+(goal[0]+1)+'몫'));
    }
    await tap('하루 넘기기');await view('05-부족');
    // 12-16 성경 문구 손질 (출 16:18·22–30, e76316d2): '모자라요' 대신 무엇을 덜·더 남겼는지 말한다.
    assert.match(await trip.innerText(),level===2?/장막 몫을 \d+몫 덜 남겼어요/:level?/오늘 먹을 몫을 \d+몫 덜 남겼어요/:/일곱째 날 몫을 \d+몫 더 남겨서 여섯째 날에 먹을 몫이 줄었어요/);
    await p.reload();await open('sabbath');await view('06-재개');await tap('여섯째 날로');
    assert.deepEqual(await values(),start);
    if(level===2)await act(memo);
    await split(goal);await view('07-다시나눔');
    if(!kb)await p.setViewportSize({width:height,height:width});
    await judge(goal);await view('08-두날');
    if(!kb)await p.setViewportSize({width,height});
    await tap('장막 고르기');
    const houses=trip.locator('.wf-trip-house');
    assert.match(await trip.innerText(),new RegExp(sum(goal)+'몫씩 ✓'));
    assert.equal(await houses.filter({hasText:'몫씩 ✓'}).count(),1);
    await act(houses.filter({hasNotText:'몫씩 ✓'}).last());
    if(level===2)await act(memo);
    let another=await sizes();assert.notDeepEqual(goal,another);
    if(level===2)assert.notEqual(start[0],(await values())[0]);
    await split(another);await judge(another);await view('09-다른선택');
    const all=mode==='작은손';
    if(all){
      await tap('장막 고르기');await view('09b-두집');
      assert.equal(await houses.filter({hasText:'몫씩 ✓'}).count(),2);
      await act(houses.filter({hasNotText:'몫씩 ✓'}));another=await sizes();
      assert.deepEqual(another,[1]);await tap('1몫');await judge(another);await view('09c-세집');
    }
    const tally=level?/2\/2 ✓/:all?/3\/3 ✓/:/2\/3/;
    await tap(photos?'사진으로':'그릇으로');
    assert.match(await entry.innerText(),tally);
    assert.deepEqual(await protectedState(),old,'원래 원정·광야·세 친구·사진·소리 기록 보전');
    await p.reload();await open('sabbath');await act(entry);await view('10-나중');
    assert.match(await trip.innerText(),/두 날 모두/);
    assert.deepEqual(await sizes(),another);assert.deepEqual(await protectedState(),old);
    await tap(photos?'사진으로':'그릇으로');
    if(photos)await tap('그릇으로 돌아가기');
    await tap('다시 해 보기','내일 그릇');
    assert.match(await entry.innerText(),tally);
    assert.deepEqual(errors,[]);
    console.log(mode,'무음 · 저장 · 두 장막 확인',goal,another);
  }catch(e){
    await shot('실패').catch(()=>{});console.error(mode,(await q('body').innerText()).slice(-380));throw e;
  }finally{await p.close();}
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium',args:['--disable-webgl']});
  try{
    await fs.mkdir(out,{recursive:true});
    for(const mode of modes.length?modes:Object.keys(layouts))await route(b,mode);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
