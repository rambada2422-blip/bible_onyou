// 세 연령의 마라·엘림을 실제 입력으로 확인한다. 게임 상태·시계·진행은 주입하지 않는다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/water-study');
const ages=process.argv.slice(3);
const sizes=[[320,568],[390,844],[1024,720]];
async function run(browser,root,k){
  const [width,height]=sizes[k],key=k===2;
  const size={width,height};
  const video=process.env.WATER_VIDEO;
  const p=await browser.newPage({viewport:size,hasTouch:true,reducedMotion:k===0?'reduce':'no-preference',
    ...(video?{recordVideo:{dir:video,size}}:{})});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.setDefaultTimeout(12000);
  const q=sel=>p.locator(sel),btn=name=>p.getByRole('button',{name,exact:true});
  const hit=el=>key?el.press('Enter'):el.tap();
  const image=async name=>{
    await p.waitForTimeout(120);
    await p.screenshot({path:path.join(out,k+'-'+name+'.jpg'),quality:89});
    const check=await p.evaluate(()=>{
      const d=document.querySelector('dialog[open]');
      if(!d)return null;
      const buttons=[...d.querySelectorAll('button,input')].filter(b=>b.offsetWidth>0);
      const credit=d.querySelector('.water-credit'),box=credit?.getBoundingClientRect();
      if(!credit?.innerText.includes('『탐험대 이야기』')||!box.height||box.top<0||box.bottom>innerHeight)
        throw Error('탐험대 이야기 표시 확인');
      if(innerWidth===568&&[...buttons,credit].some(b=>{
          const r=b.getBoundingClientRect();
          return r.top<0||r.bottom>innerHeight||r.right>innerWidth||r.left<0;
        }))throw Error('가로 화면 단추 위치 확인');
      return {text:d.innerText.replace(/\s+/g,'').length,n:buttons.length,overflow:d.scrollWidth-d.clientWidth,
        small:buttons.filter(b=>b.offsetWidth<44||b.offsetHeight<44).map(b=>b.outerHTML.slice(0,80))};
    });
    if(check){
      console.log(width,name,check);
      assert(check.overflow<=1&&!check.small.length);
      if(!k)assert(check.n<=5&&check.text<=120);
    }
  };
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  async function drag(points){
    await touch('touchStart',points[0]);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      for(let j=1;j<=6;j++)await touch('touchMove',{x:a.x+(b.x-a.x)*j/6,y:a.y+(b.y-a.y)*j/6});
    }
    await touch('touchEnd');
  }
  const center=async el=>{
    const r=await el.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const status=q('.water-note'),dots=q('.water-dot');
  async function enter(id){
    await p.goto(root+'#'+id);
    if(k){
      await hit(q('.wf-role').nth(1));
      assert.match(await q('.wf-talk span').innerText(),/최온/);
      await image(id+'-다른친구');
      await hit(q('.wf-role').first());
    }
    await hit(q('.wf-pin'));
    if(!k){
      await q('.wf-near-pair figure').last().tap();
      assert.equal(await q('.wf-near input').inputValue(),'100');
      await q('.wf-near input').press('Home');
      assert.equal(await q('.wf-near input').inputValue(),'0');
    }
    await image(id+'-현장');
    const open=q('.wf-tool [data-water="'+id+'"]');
    if(!k){
      const lens=await q('.wf-tool .wf-primary').boundingBox(),r=await open.boundingBox();
      console.log(width,id,{lens,open:r});
      assert(r.width>=44&&r.height>=44&&r.y+r.height<=height);
      assert(Math.abs(lens.y-r.y)<4);
    }
    await hit(open);
    await status.waitFor();
  }
  async function leave(){
    await hit(btn('닫기'));
    await q('.wf-dialog').waitFor({state:'detached'});
  }
  try{
    await p.goto(root);
    await p.getByRole('button',{name:'소리 끄기',exact:true}).tap();
    await btn('온우 선택 화면 열기').tap();
    await q('.tier').nth(k).tap();
    await btn('출발 준비 완료').tap();
    await p.locator('.entry-kit-start').waitFor();
    await enter('marah');await image('파문');
    await p.setViewportSize({width:568,height:320});await image('파문-가로');
    await p.setViewportSize({width,height});
    await hit(dots.nth(2));assert.match(await status.innerText(),/끊겼어요/);
    await image('파문-다시');
    if(k===2){
      await hit(dots.nth(5));assert.match(await status.innerText(),/가까운 점/);
      await hit(dots.nth(6));assert.match(await status.innerText(),/모래톱/);
      await image('물결-바깥');
    }
    if(k===1){
      const points=[];
      for(const e of await dots.all())points.push(await center(e));
      await drag(points);
    }else{
      await hit(dots.nth(0));
      await p.reload();
      await hit(q('.wf-tool [data-water=marah]'));
      await image('파문-복원');
      assert.equal(await q('.water-dot.marked').count(),1);
      for(let i=1;i<(k===0?3:5);i++)await hit(dots.nth(i));
    }
    await image('파문-완성');
    if(k){
      await hit(btn('반대쪽부터 그리기'));
      await image('안쪽-시작');
      assert.match(await q('.water-guide').innerText(),/안쪽/);
      const focused=q('.water-dot:focus');
      const name=()=>focused.getAttribute('aria-label',{timeout:3000});
      assert.match(await name(),/아래 물결 · 오른쪽/);
      await p.keyboard.press('Enter');
      await p.keyboard.press('Tab');
      assert.equal(await focused.count(),0);
      await p.keyboard.press('Shift+Tab');
      assert.match(await name(),/아래 물결 · 오른쪽/);
      async function link(target){
        for(let t=0;t<7;t++){
          if(target.test(await name())){await p.keyboard.press('Enter');return;}
          await p.keyboard.press('ArrowLeft');
        }
        assert.fail('선택할 수 없는 점');
      }
      await link(/위 물결 · 오른쪽/);
      assert.match(await status.innerText(),/2 \/ 5/);
      await p.reload();
      await hit(q('.wf-tool [data-water=marah]'));
      await p.setViewportSize({width:568,height:320});
      await image('안쪽-가로');
      assert.match(await q('.water-guide').innerText(),/안쪽/);
      assert.equal(await q('.water-dot.marked').count(),2);
      await dots.first().focus();
      if(k===2){await link(/사진 아래/);assert.match(await status.innerText(),/멀어졌어요/);}
      await link(/위 물결 · 왼쪽/);
      await link(/아래 물결 · 왼쪽/);
      await link(/아래 물결 · 가운데/);
      await image('안쪽-완성');
      assert.match(await q('.water-guide').innerText(),/가까운 물결/);
      await p.setViewportSize({width,height});
    }
    assert.match(await status.innerText(),/파문/);
    await leave();
    assert(await btn('접사 렌즈로 살펴보기').isVisible());
    if(!k){
      await hit(btn('접사 렌즈로 살펴보기'));
      await hit(btn('엘림의 샘 답사하기'));
    }
    await enter('elim');await image('그늘');
    assert(await q('.water-memory canvas').isVisible());
    const lines=q('.water-lines input');
    if(k){
      if(k===1){
        const r=await q('.water-shade').boundingBox();
        const rope=x=>({x:r.x+r.width*x,y:r.y+r.height*.32});
        await drag([rope(.4),rope(.12)]);
      }else await lines.first().press('Home');
      await image('그늘-하나');
      assert.equal(await q('.water-friend.cool').count(),2);
      await p.reload();await hit(q('.wf-tool [data-water=elim]'));
      assert.equal(await q('.water-friend.cool').count(),2);
      await image('그늘-복원');
      if(k===1){
        const r=await q('.water-shade').boundingBox();
        const rope=x=>({x:r.x+r.width*x,y:r.y+r.height*.32});
        await drag([rope(.6),rope(.87)]);
      }else await lines.last().press('End');
    }else{
      const board=q('.water-shade'),r=await board.boundingBox();
      const pos=x=>({x:r.x+r.width*x,y:r.y+r.height*.32});
      await drag([pos(.7),pos(.29)]);
      assert.equal(await q('.water-friend.cool').count(),2);
      assert(!(await btn('햇빛 방향 바꾸기').isVisible()));
      await image('그늘-지나침');
      await drag([pos(.3),pos(.45)]);
    }
    await image('그늘-완성');
    assert.equal(await q('.water-friend.cool').count(),3);
    if(!k){
      await hit(btn('마라 그림 열기'));await image('마라-다시');
      assert(await q('.water-memory canvas').isVisible());
      await hit(btn('반대쪽부터 그리기'));await image('파문-반대');
      await leave();await hit(btn('접사 렌즈로 살펴보기'));
      await p.getByText('지도·놀이',{exact:true}).tap();
      await hit(q('.wf-map-stop [data-water=elim]'));
      await image('지도-다시');assert.equal(await q('.water-friend.cool').count(),3);
      await hit(btn('햇빛 방향 바꾸기'));
      assert.notEqual(await q('.water-friend.cool').count(),3);
      await image('그늘-반대');
      assert(await q('.water-memory canvas').isVisible());
      const r=await q('.water-shade').boundingBox();
      await p.touchscreen.tap(r.x+r.width*.55,r.y+r.height*.32);
      assert.equal(await q('.water-friend.cool').count(),3);
      await image('그늘-짚기');
    }else{
      await p.setViewportSize({width:568,height:320});await image('그늘-가로');
      if(k===2){
        const spread=async()=>{
          await hit(btn('햇빛 방향 바꾸기'));
          await lines.first().press('Home');await lines.last().press('End');
          assert.equal(await q('.water-friend.cool').count(),2);
          assert.match(await status.innerText(),/천은 다 폈어요/);
        };
        await spread();await image('짧은천-오른해');
        assert(await q('.water-friend').last().getByText('볕',{exact:true}).isVisible());
        await p.reload();await hit(q('.wf-tool [data-water=elim]'));
        await image('짧은천-복구');
        assert.equal(await lines.first().inputValue(),'10');assert.equal(await lines.last().inputValue(),'90');
        assert.match(await status.innerText(),/천은 다 폈어요/);
        for(let i=0;i<8;i++)await lines.first().press('PageUp');
        assert.equal(await q('.water-friend.cool').count(),3);await image('짧은천-오른해완성');
        await spread();await image('짧은천-왼해');
        assert(await q('.water-friend').first().getByText('볕',{exact:true}).isVisible());
        const r=await q('.water-shade').boundingBox();
        await p.touchscreen.tap(r.x+r.width*.66,r.y+r.height*.32);
        assert.equal(await q('.water-friend.cool').count(),3);await image('짧은천-왼해완성');
      }
    }
    await leave();
    assert.deepEqual(errors,[]);
    console.log(width,'완료');
  }catch(e){
    console.log(errors);
    await p.screenshot({path:path.join(out,k+'-중단.jpg')});
    throw e;
  }finally{
    await p.close();
    if(video)await fs.rename(await p.video().path(),path.join(video,'물과그늘-'+width+'.webm'));
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH});
  try{
    const root=process.env.WATER_ORIGIN||await gameOrigin(b)+(process.env.WATER_ENTRY||'/index.html');
    for(const k of ages.length?ages.map(Number):[0,1,2])await run(b,root,k);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
