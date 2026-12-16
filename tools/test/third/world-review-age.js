'use strict';
// Supplemental audit of voluntary standalone palace reading. This is not a campaign gate.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server'),{serve}=require('./site-server');
(async()=>{
  const dir=process.argv[2];
  await fs.mkdir(dir,{recursive:true});
  const site=process.argv[3]?await serve(process.argv[3]):null;
  const browser=await chromium.launch(site?{executablePath:'/usr/bin/chromium'}:{proxy});
  try{
    const home=site?site.url+'preview.html':await gameOrigin(browser)+'/index.html';
    const viewport={width:360,height:740};
    for(let i=0;i<3;i++){
      const p=await browser.newPage({viewport,hasTouch:true,isMobile:true,locale:'ko-KR'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      const button=name=>p.getByRole('button',{name,exact:true});
      p.setDefaultTimeout(30000);
      await p.goto(home);
      await button('소리 끄기').tap();
      await button(['최온','휴','온우'][i]+' 선택 화면 열기').tap();
      await p.locator('.tier').nth(i).tap();await button('출발 준비 완료').tap();
      const age=await p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).tier);
      assert.equal(age,'t'+(i+1));
      await p.goto(home+'#palace');
      const screen=p.locator('.palace-screen');
      await screen.waitFor();
      const read=async name=>{
        await p.evaluate(()=>document.fonts.ready);
        const m=await screen.evaluate(el=>{
          const group=el.querySelector('.palace-lines, .palace-turns');
          const panel=el.querySelector('.palace-scroll');
          const len=n=>n?.innerText.replace(/\s+/g,'').length||0;
          return {totalMinusNav:len(el)-len(el.querySelector('.palace-nav')),groupChars:len(group),
            articles:group?.querySelectorAll('article').length||0,extraScrollPx:panel.scrollHeight-panel.clientHeight,
            across:el.scrollWidth-el.clientWidth,
            liveSounds:[...document.querySelectorAll('video,audio')].filter(v=>!v.paused&&!v.muted).length};
        });
        console.log(age,name,JSON.stringify(m));
        await p.screenshot({path:path.join(dir,age+'-'+name+'.jpg'),quality:90});
        assert.equal(m.liveSounds,0);
        assert(m.across<=1);
        return m;
      };
      const original=await read('첫화면');
      await button('묶어 읽기').tap();
      await p.locator('.palace-lines article, .palace-turns').first().waitFor();
      const group=await read('묶음');
      if(i===0){
        const turns=p.locator('.palace-turns button');
        assert.equal(await turns.count(),4);
        assert(group.totalMinusNav-original.totalMinusNav<30);
        assert(group.extraScrollPx-original.extraScrollPx<=77);
        const text=p.locator('.palace-panel .palace-words');
        const lines=new Set([await text.textContent()]);
        for(const index of [1,3,2]){
          await turns.nth(index).tap();
          assert.equal(await turns.nth(index).getAttribute('aria-pressed'),'true');
          const box=await turns.nth(index).boundingBox();assert(box.height>=44&&box.width>=44);
          lines.add(await text.textContent());
        }
        assert.equal(lines.size,4);
        const active=await text.textContent();
        await p.reload();await turns.nth(2).waitFor();
        assert.equal(await text.textContent(),active);
        assert.equal(await turns.nth(2).getAttribute('aria-pressed'),'true');
        await read('세번째말-복귀');
        await p.locator('.palace-foot .onpaper').tap();
        await p.locator('.palace-option').first().waitFor();
        await button('이전').tap();
        assert.equal(await turns.first().getAttribute('aria-pressed'),'true');
      }else{
        assert.equal(group.articles,3);
      }
      await button('하나씩 읽기').tap();const restored=await read('원복');
      assert.equal(restored.totalMinusNav,original.totalMinusNav);
      assert.deepEqual(errors,[]);
      await p.close();
    }
  }finally{await browser.close();site?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
