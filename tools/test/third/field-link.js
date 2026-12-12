// 새 브라우저에서 실제 '다른 탐험'으로 3D를 열고, 저장을 건드리지 않고 지도로 돌아오는지 확인한다.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const [url,out,...modes]=process.argv.slice(2);
async function test(mode){
  const [key,size]=mode.split('-'),[width,height]=size.split('x').map(Number),mobile=width<1000;
  const unsupported=key==='off',fresh=key==='title',index=key==='older'?2:key==='middle'?1:0;
  const browser=await chromium.launch({args:unsupported?['--disable-webgl']:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(40000);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const hit=l=>mobile?l.tap():l.press('Enter');
  const open=btn('3D 체험판 · 요단강과 호렙 탐험');
  const back=p.getByRole('link',{name:'탐험 입구로 돌아가기',exact:true});
  const shot=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
    await p.screenshot({path:path.join(out,mode+'-'+name+'.jpg'),quality:88});
  };
  const read=()=>p.evaluate(()=>['bo_demo_v1','onyou.campaign.v1','bo3d.save.v1'].map(k=>localStorage.getItem(k)));
  try{
    await p.goto(url);
    await hit(btn('소리 끄기'));
    if(fresh)await hit(p.locator('#title-more summary'));
    else{
      await hit(btn('탐험 시작'));
      await hit(p.locator('.tier').nth(index));
      await hit(p.locator('.char').nth((index+1)%3));
      await hit(btn('출발 준비 완료'));
      await p.locator('#campaign-open').waitFor();
    }
    await open.scrollIntoViewIfNeeded();await shot('1-입구');
    const before=await read();
    assert.equal(JSON.parse(before[1]).sound,false);
    await hit(open);
    await p.waitForURL('**/preview3d.html?from=home');
    await back.waitFor();
    if(unsupported)await p.getByRole('heading',{name:'이 기기에서는 3D 탐험을 열 수 없어요'}).waitFor();
    else{
      assert.equal(await p.locator('.tier').nth(fresh?1:index).getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('.char').nth(fresh?1:(index+1)%3).getAttribute('aria-pressed'),'true');
      await p.locator('.tier[aria-pressed=true]').scrollIntoViewIfNeeded();
      await shot('2-선택');
    }
    assert.deepEqual(await read(),before);
    await back.scrollIntoViewIfNeeded();await shot('3-돌아가기');
    const r=await back.boundingBox();
    assert(r&&r.height>=44&&r.width>=44&&r.y>=-1&&r.y+r.height<=height+1,JSON.stringify(r));
    await hit(back);
    await p.waitForURL('**/preview.html#home');
    if(fresh)await hit(p.locator('#title-more summary'));
    else await p.locator('#campaign-open').waitFor();
    await open.waitFor();await shot('4-복귀');
    assert.deepEqual(await read(),before);
    if(!unsupported&&!fresh){
      await hit(open);await back.waitFor();
      await hit(btn('탐험 시작'));await p.getByText('시간 나침반',{exact:true}).first().waitFor();
      await shot('5-나침반');
      const result=await read();
      assert.deepEqual(result.slice(0,2),before.slice(0,2));
      assert.equal(JSON.parse(result[2]).tier,'t'+(index+1));
      assert.equal(JSON.parse(result[2]).ch,['hyu','onwoo','choeon'][index]);
      assert.equal(JSON.parse(result[2]).muted,true);
      await p.reload();await btn('이어서 탐험하기').waitFor();await back.waitFor();
      await shot('6-저장');await hit(back);
      await p.waitForURL('**/preview.html#home');await open.waitFor();
      assert.deepEqual(await read(),result);
    }
    assert.deepEqual(errors,[]);console.log(mode,'통과',r);
  }catch(e){
    console.error(mode,errors,(await p.locator('body').innerText()).slice(-220));
    await p.screenshot({path:path.join(out,mode+'-오류.jpg')});throw e;
  }finally{await browser.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  for(const name of modes.length?modes:['off-320x568','title-568x320','young-390x844','middle-320x568','older-1366x768'])await test(name);
})().catch(e=>{console.error(e);process.exitCode=1;});
