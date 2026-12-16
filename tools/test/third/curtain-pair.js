// 세 연령의 성막 천 기록. 실제 화면과 키 입력으로만 진행하고, 저장은 변화가 없는지 읽기만 한다.
// node tools/test/third/curtain-pair.js [사진 폴더] [웹 루트 주소]
'use strict';
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const out=path.resolve(process.argv[2]||'dist/check/curtain-pair');
const web=process.argv[3]?.replace(/\/$/,'');
const wide={width:568,height:320}, tall={width:320,height:568};
async function run(browser,url,age){
  const p=await browser.newPage({viewport:wide,hasTouch:true,isMobile:true,reducedMotion:age===1?'no-preference':'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  const q=sel=>p.locator(sel);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const tap=name=>btn(name).tap();
  const slider=q('.cs-tools input');
  const photo=q('.cs-pair-photo');
  const note=()=>q('.cs-pair [role=status]').innerText();
  async function drag(row,dy,cancel=false){
    const cdp=await p.context().newCDPSession(p);
    const b=await photo.boundingBox();
    const point=f=>({x:b.x+b.width*.80,y:b.y+row*b.height+dy*f});
    const send=(type,f)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:f==null?[]:[point(f)]});
    await send('touchStart',0);
    for(const f of [.25,.50,.75,1])await send('touchMove',f);
    await send(cancel?'touchCancel':'touchEnd');
    await cdp.detach();
    await p.waitForTimeout(180);
  }
  const book=()=>p.evaluate(()=>{
    const old=JSON.parse(localStorage.getItem('bo_demo_v1')).exodusTrail;
    const {pair,pairOpen,reading,...notes}=old.curtainNotes;
    return {index:old.index,pages:old.pages,best:old.best,book:old.book,restored:old.restored,notes};
  });
  async function shot(name){
    await p.waitForTimeout(150);
    const layout=await p.evaluate(()=>{
      const pair=document.querySelector('.cs-pair[open]');
      const modal=pair||document.querySelector('.cs-dialog');
      const selectors=pair?'.cs-pair-photo,button':'.cs-frame,.cs-tools input,.cs-hook,.cs-fastener,.cs-align';
      const measures=[...modal.querySelectorAll(selectors)].filter(n=>n.getClientRects().length).map(n=>{
        const b=n.getBoundingClientRect();
        return {item:n.getAttribute('aria-label')||n.className,top:b.y,bottom:b.bottom,w:b.width,h:b.height};
      });
      return {spill:modal.scrollWidth-modal.clientWidth,frame:measures.find(b=>b.item.includes('기록 조절'))||measures[0],
        bad:measures.filter(b=>b.w<43.5||b.h<43.5||b.top<-.5||b.bottom>innerHeight+.5),
        state:pair?pair.querySelector('p').textContent:document.querySelector('.cs-help p').textContent};
    });
    console.log(age+1,name,Math.round(layout.frame.top),Math.round(layout.frame.bottom),layout.state,layout.bad);
    await p.screenshot({path:path.join(out,'t'+(age+1)+'-'+name+'.jpg'),quality:90});
    assert.equal(layout.spill,0);assert.deepEqual(layout.bad,[]);
  }
  try{
    await p.goto(url+'pillar');await q('.tier').nth(age).tap();await tap('출발 준비 완료');
    await p.goto(url+'tabernacle');await tap('성막 천 살펴보기');await p.evaluate(()=>document.fonts.ready);
    const music=q('.cs-dialog .rs-music');
    if(await music.innerText()==='음악 듣기')await music.tap();
    if(await music.getAttribute('data-muted')!=='true')await music.tap();
    assert.equal(await music.getAttribute('data-muted'),'true');
    await tap('고리 있는 가장자리 확대');await slider.scrollIntoViewIfNeeded();
    await shot('01-가장자리');
    if(age===1){
      await slider.press('Home');for(let i=0;i<5;i++)await slider.press('ArrowDown');
    }else await slider.tap();
    await shot('02-맞춤');
    await tap('금 갈고리');await shot('03-갈고리');
    assert.equal(await q('.cs-align').isVisible(),age>0);
    if(age>0){
      const before=await book();
      await tap('선택 · 두 끝까지 맞추기');await shot('04-두끝');
      if(age===1){
        assert.match(await note(),/간격을 2칸 넓혀요/);
        await drag(.50,25);
        assert.match(await note(),/전체를 위로 2칸/);
        await shot('05-엇나감');
        await tap('천 기록으로');await tap('두 끝 대조 계속하기');
        assert.match(await note(),/전체를 위로 2칸/);
        await drag(.54,-28);
        assert.match(await note(),/간격을 2칸 넓혀요/);
        await drag(.74,28,true);
        assert.match(await note(),/간격을 2칸 넓혀요/);
        await drag(.74,28);
      }else{
        assert.match(await note(),/위 ✓/);
        await drag(.53,-33);
        assert.match(await note(),/가운데 ✓/);
        await tap('방향 보기');assert.match(await note(),/간격을 1칸 좁혀요/);
        await p.setViewportSize(tall);await p.reload();await photo.waitFor();
        await shot('05-중간복귀');
        assert.match(await note(),/간격을 1칸 좁혀요/);
        await tap('말씀 펼치기 · 출 36:12');await q('.by-scroll').waitFor();
        await p.reload();await q('.wf-verse:focus').waitFor();
        assert.equal(await q('.wf-verse:focus').getAttribute('data-verse'),'36:12');
        assert.equal(await q('.wf-verse').count(),6);
        await tap('닫기');await q('.by-scroll').waitFor({state:'detached'});
        await shot('06-말씀후');
        assert.match(await note(),/간격을 1칸 좁혀요/);
        await drag(.15,23);
      }
      assert.match(await note(),/대조 완료 · 3\/3/);
      await shot('07-일치');
      await p.setViewportSize(wide);
      await btn('다른 기록 대조하기').press('Enter');
      assert.equal(await photo.evaluate(n=>document.activeElement===n),true);
      if(age===1){
        await btn('전체 위로').press('Enter');await btn('전체 위로').press('Enter');
      }else{
        for(const key of ['ArrowDown','ArrowDown','ArrowLeft','ArrowLeft'])await p.keyboard.press(key);
      }
      assert.match(await note(),/대조 완료 · 3\/3/);
      await shot('08-키보드');
      assert.equal(await music.getAttribute('data-muted'),'true');
      await p.keyboard.press('Escape');await q('.cs-pair').waitFor({state:'detached'});
      assert.equal(await q('.cs-align').evaluate(n=>n===document.activeElement),true);
      assert.deepEqual(await book(),before);
    }
    await tap('위아래 고리도 걸어 보기');await shot('09-위아래');
    await tap('아래 고리 걸기');await p.reload();await btn('위 고리 걸기').waitFor();
    await shot('10-저장');await tap('위 고리 걸기');await shot('11-세곳');
    await tap('전체 그림');assert.match(await q('.cs-card figcaption').innerText(),/50개/);
    await tap('구름 기록으로');await q('.cs-dialog').waitFor({state:'detached'});
    const badge=btn('성막 천 살펴보기');
    await badge.scrollIntoViewIfNeeded();
    assert.match(await badge.innerText(),/고리 세 곳 완료/);
    assert.equal((await badge.innerText()).includes('두 끝 대조 ✓'),age>0);
    await p.screenshot({path:path.join(out,'t'+(age+1)+'-12-수첩.jpg'),quality:90});
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error('시험 실패',age,errors,(await q('body').innerText()).slice(-355));
    await p.screenshot({path:path.join(out,'실패-'+age+'.jpg')});
    throw e;
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--disable-webgl']});
  try{
    const url=web?web+'/preview.html#':await gameOrigin(browser)+'/index.html#';
    for(const age of [2,1,0])await run(browser,url,age);
    console.log('세 연령의 천·막대, 양끝 대조, 이전 세 고리와 말씀, 회전·저장 보존 통과');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
