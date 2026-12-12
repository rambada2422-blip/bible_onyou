/* 사진과 수첩의 실제 조작으로 만나 연습과 다음 장면의 무늬를 확인한다.
   판정·세대·저장은 바꾸지 않는다. 3연령의 과제와 중간 재개, 다른 배치를 따로 검사한다. */
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [url,out,...modes]=process.argv.slice(2);
const layouts={'작은손':[320,568,0],'가로':[568,320,0],'중간':[390,844,1],'큰손':[360,740,2],'자판':[1366,768,2]};
async function sample(browser,mode){
  const [width,height,age]=layouts[mode],kb=mode==='자판';
  const p=await browser.newPage({viewport:{width,height},isMobile:!kb,hasTouch:!kb,reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(22000);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  const client=await p.context().newCDPSession(p);
  const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
  const hit=async el=>kb?el.press('Enter'):el.tap();
  const tap=name=>hit(btn(name));
  const cards=q('.mt-tent'),home=i=>cards.nth(i),tool=q('.mt-tool');
  const photo=tag=>p.screenshot({path:path.join(out,mode+'-'+tag+'.jpg'),quality:88});
  const visible=async tag=>{
    await p.waitForTimeout(200);await photo(tag);
    const m=await q('.wf-dialog-body').evaluate(body=>{
      const nodes=[...body.querySelectorAll('button')].filter(n=>n.offsetWidth);
      const bounded=nodes.map(n=>n.getBoundingClientRect()).every(r=>r.left>=-.5&&r.right<=innerWidth+.5&&r.height>=43.98&&r.width>=43.98);
      const pane=body.closest('dialog'),rect=pane.getBoundingClientRect();
      return {count:nodes.length,letters:body.innerText.replace(/\s/g,'').length,bounded,
        extra:Math.round(body.scrollWidth-body.clientWidth),bottom:Math.round(Math.max(...nodes.map(n=>n.getBoundingClientRect().bottom))-rect.bottom)};
    });
    console.log(mode,tag,JSON.stringify(m));
    assert(m.bounded&&m.extra<=1&&m.count<=5,'너비와 입력 수');
    if(age===0)assert(m.letters<=120,'어린 연령 글자 수');
    assert(m.bottom<=1,'첫 화면의 그릇·장막과 이동 도구');
  };
  const center=async el=>{const r=await el.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const contact=(type,at)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:at?[{id:1,...at}]:[]});
  async function drag(from,to){
    const a=await center(from),b=await center(to);
    await contact('touchStart',a);
    for(let k=1;k<=8;k++)await contact('touchMove',{x:a.x+(b.x-a.x)*k/8,y:a.y+(b.y-a.y)*k/8});
    await contact('touchEnd');
  }
  async function bring(from,to){
    if(kb){await hit(home(from));await hit(home(to));}
    else await drag(home(from),home(to));
  }
  const counts=()=>cards.evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('.mt-cup:not(.mt-empty)').length));
  async function open(id){
    const node=q('.wf-map-stop [data-game="'+id+'"]');
    if(!await node.isVisible())await hit(p.getByText('지도·놀이',{exact:true}));
    await hit(node);await q('.wf-dialog').waitFor();
  }
  try{
    await p.goto(url+'#pillar');await hit(q('.tier').nth(age));await tap('출발 준비 완료');
    await p.goto(url+'#manna');await hit(q('.wf-pin'));
    if(age)await hit(q('.wf-role').first());
    await tap('접사 렌즈로 살펴보기');
    await p.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');await tap('알갱이 위치 기록');
    await q('.wf-dialog').waitFor({state:'detached'});
    if(age){
      await hit(q('.wf-role').nth(1));await p.getByRole('slider').press('End');await tap('장비 고정');
      await hit(q('.wf-pin'));await hit(q('.wf-role').nth(2));
      for(const name of ['땅 위 알갱이 관찰','거두는 사람들 관찰','담은 그릇 관찰','땅 위의 작은 알갱이'])await tap(name);
    }
    await photo('01-지도');
    await open('manna');
    const item=q('.wf-map-stop [data-game="manna"]');
    const label=()=>item.textContent();
    let placed=0;
    for(const who of ['최온','휴','온우']){
      assert.equal(await label(),'세 친구의 그릇 · '+placed+'/3');
      await tap(who+' 그릇');placed++;
    }
    await visible('02-그릇');
    const ready='세 친구의 그릇 ✓ · 장막 나누기';
    assert.equal(await label(),ready,'먼저 채운 그릇과 다음 선택 활동을 구분');
    await hit(q('.mt-open'));
    await visible('03-식구');
    if(!age){
      await drag(tool,home(0));await drag(tool,home(0));
      assert.deepEqual(await counts(),[2,0,0]);assert.equal(await q('.mt-wait').count(),2);
      await visible('04-많이줌');await bring(0,1);
      assert.deepEqual(await counts(),[1,1,0]);
    }else if(age===1){
      await bring(0,1);assert.deepEqual(await counts(),[4,2,3]);
    }else{
      await hit(tool);await bring(0,1);assert.deepEqual(await counts(),[4,3,2]);
    }
    const before=await counts();
    assert.equal(await label(),ready);
    await p.reload();await open('manna');await visible('05-이어하기');assert.deepEqual(await counts(),before);
    assert.equal(await label(),ready,'장막 도전 중에 재접속해도 앞의 완료가 남는다');
    if(!age){for(const i of [1,2,1,2])await hit(home(i));}
    if(age===1){await bring(0,2);await bring(0,1);}
    if(age===2){
      assert.match(await tool.innerText(),/2몫/,'재방문에서 고른 양까지 복원');
      await hit(tool);assert.match(await tool.innerText(),/1몫/);
      await bring(0,2);await bring(0,1);
    }
    assert.equal(await q('.mt-full').count(),3);
    await visible('06-맞춤');
    if(age===2)assert.match(await q('.wf-game-message').innerText(),/3번/);
    const msg=await q('.wf-game-message').innerText();assert.match(msg,/무늬/);
    await hit(tool);assert.equal(await q('.mt-full').count(),0);
    await visible('07-다른배치');
    await hit(q('.mt-exit'));await hit(btn('닫기'));
    assert.match(await label(),/세 친구의 그릇 · (잎|해|물결) 무늬 ✓/,'장막을 마친 뒤 다시 해도 마지막 무늬 보존');
    await tap('여섯째 날과 일곱째 날 답사하기');
    if(!age){
      await hit(q('.wf-pin'));await tap('접사 렌즈로 살펴보기');
      await open('sabbath');assert.equal(await q('.mt-patch').count(),1);
      await visible('08-무늬');await tap('내일 그릇');await tap('두 날의 사진 맞추기');await photo('09-두날');
    }
    assert.deepEqual(errors,[]);console.log(mode,'장막과 저장 통과',msg);
  }catch(e){
    await photo('실패').catch(()=>{});console.error(mode,(await p.locator('body').innerText()).slice(-320));throw e;
  }finally{await p.close();}
}
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--disable-webgl']});
  try{
    await fs.mkdir(out,{recursive:true});
    for(const mode of (modes.length?modes:Object.keys(layouts)))await sample(b,mode);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
