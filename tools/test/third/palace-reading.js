'use strict';
// 단독 이야기의 두 방식 비교. 자동 진행이 없으므로 화면에 보이는 선택지·버튼으로만 조작한다.
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server'),{serve}=require('./site-server');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out='dist/check/palace-reading',target='source',video]=process.argv.slice(2);
async function play(browser,url,grouped,width){
  const name=(grouped?'묶어':'하나씩')+'-'+width;
  const c=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true,locale:'ko-KR',
    ...(grouped&&video?{recordVideo:{dir:video,size:{width,height:width===320?568:844}}}:{})});
  const p=await c.newPage();p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(90000);
  const errors=[],log=[],seen=new Set();
  p.on('pageerror',e=>errors.push(e.message));
  const button=label=>p.getByRole('button',{name:label,exact:true});
  const shot=key=>p.screenshot({path:path.join(out,name+'-'+key+'.jpg'),quality:90});
  async function tap(el,kind){
    const text=await el.innerText();
    log.push({chapter:[...seen].at(-1),kind,text});await el.tap();
  }
  try{
    await p.goto(url+'#palace');
    await p.locator('.palace-chapter').waitFor();
    if(grouped){
      await tap(button('묶어 읽기'),'읽기 전환');
      assert.equal(await p.locator('.palace-lines article').count(),3);
      await p.reload();
      await button('하나씩 읽기').waitFor();
      await p.locator('.palace-lines').scrollIntoViewIfNeeded();await shot('묶음');
    }
    for(let step=0;step<60;step++){
      const chapter=Number((await p.locator('.palace-chapter').innerText()).split('/')[0]);
      if(!seen.has(chapter)){
        seen.add(chapter);await shot(chapter+'장');
      }
      const options=p.locator('.palace-option:visible');
      const next=p.locator('.palace-foot button.onpaper');
      if(await options.count()){
        if(await next.isDisabled()){
          // 첫 답을 틀리면 실제 안내를 보고 나머지 선택을 시도한다. 비교 두 모드에 동일 규칙을 쓴다.
          for(let i=0;i<await options.count()&&await next.isDisabled();i++)await tap(options.nth(i),'추리');
          assert(await next.isEnabled());
        }else await tap(options.first(),'예상');
      }
      const finish=await next.innerText()==='이야기 마치기';
      const row=await p.locator('.palace-nav').evaluate(n=>({width:n.scrollWidth,screen:innerWidth}));
      assert(row.width<=row.screen+2,'상단 도구 잘림 '+JSON.stringify(row));
      await tap(next,'진행');
      if(finish)break;
    }
    assert.equal(seen.size,10);
    const record=await p.evaluate(()=>{const s=OnyouCampaign.status();return {read:s.palaceRead,parts:s.parts};});
    if(target!=='before')assert.deepEqual(record,{read:10,parts:0});
    const counts=log.reduce((a,k)=>{a[k.kind]=(a[k.kind]||0)+1;return a;},{});
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({counts,log,record,errors},null,2));
    assert.deepEqual(errors,[]);console.log(name,counts,record);
    return counts;
  }catch(e){await shot('실패');console.log(name,log.slice(-4),errors,(await p.locator('body').innerText()).slice(-290));throw e;}
  finally{await c.close();}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const s=target==='source'?null:await serve(target);
  try{
    const url=s?s.url+'preview.html':await gameOrigin(b)+'/index.html';
    const a=await play(b,url,false,390);
    const z=await play(b,url,true,390);
    await play(b,url,true,320);
    assert(z.진행<a.진행);assert.equal(z.예상,a.예상);assert.equal(z.추리,a.추리);
    console.log('통과');
  }finally{await b.close();s?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
