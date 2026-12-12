'use strict';
// 저장, 시계, 해답 주입 없이 걸어서 두 전망과 세 박 소고를 확인한다.
// node tools/test/third/road-traces.js 사진폴더 [expedition.html 또는 -] [--before|--reverse|--overlap|--pc|-] [영상폴더]
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const [out='dist/check/road-traces',entry,mode,video]=process.argv.slice(2);
const before=mode==='--before',overlap=mode==='--overlap',reverse=mode==='--reverse'||overlap,pc=mode==='--pc';
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium',args:['--disable-webgl']});
  try{
    const home=entry&&entry!=='-'?entry:await gameOrigin(browser)+'/expedition.html';
    const viewport=pc?{width:1280,height:800}:overlap?{width:390,height:844}:reverse?{width:568,height:320}:{width:320,height:568};
    const page=await browser.newPage({isMobile:!pc,hasTouch:true,viewport,reducedMotion:'reduce',
      recordVideo:video?{dir:video,size:viewport}:undefined});
    page.setDefaultTimeout(9000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const el=q=>page.locator(q),act=el('#rd-act'),dialog=el('#rd-dialog'),note=el('#rd-toast');
    async function visible(locator){
      const box=await locator.boundingBox();
      assert(box&&box.width>=43.95&&box.height>=43.95&&box.x>=0&&box.y>=0&&box.y+box.height<=viewport.height+1,JSON.stringify(box));
      const inside=await locator.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return [r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.x+r.width/2,y)));
      });
      assert(inside,'주요 단추가 가려지지 않는다.');
    }
    const hit=async name=>((await dialog.isVisible())?dialog:page).getByRole('button',{name,exact:true}).tap();
    const wait=ms=>page.waitForTimeout(ms);
    const screen=async name=>{
      await wait(video?420:100);
      await page.screenshot({path:path.join(out,name+'.jpg'),quality:91});
      const text=await ((await dialog.isVisible())?dialog:el('#rd-task')).innerText();
      console.log(name,text.replace(/\s+/g,' ').slice(-115));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    };
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')));
    const steps=async sequence=>{
      for(const d of sequence){
        if(reverse)await page.keyboard.press(({n:'ArrowUp',e:'ArrowRight',s:'ArrowDown',w:'ArrowLeft'})[d]);
        else await el('[data-go="'+d+'"]').tap();
        if(video)await wait(85);
      }
    };
    const next=()=>hit('다음 현장으로');
    async function lens(id,first){
      const label='0'+(first?2:3)+'-'+id;
      await screen(label+'-도착');
      if(before){await act.tap();return;}
      const view=el('.rd-bank');
      await view.waitFor();
      await visible(view);await visible(act);
      const aim=async (x,y=.5)=>{
        const b=await view.boundingBox();
        await page.touchscreen.tap(b.x+b.width*x,b.y+b.height*y);
      };
      const previous=(await read()).s.notes.length;
      if(id==='J'&&(!reverse||overlap)){
        await aim(.5,.1);
        assert.match(await el('.rd-bank-tip').innerText(),/아래쪽/);
        await screen(label+'-위쪽');
      }
      if(reverse&&!overlap){
        await view.focus();await view.press('Home');await view.press('Enter');
      }else await aim(.05);
      assert.equal((await read()).s.notes.length,previous);
      await screen(label+'-다른자리');
      if(reverse&&!overlap){
        if(id==='S')await view.press('End');
        else for(let i=0;i<5;i++)await view.press('ArrowRight');
        await view.press('Enter');
      }else if(overlap&&id==='J'){
        const b=await view.boundingBox();
        assert(117>b.x&&117<b.x+b.width&&595>b.y&&595<b.y+b.height,JSON.stringify(b));
        await page.touchscreen.tap(117,595);
        await screen('03-J-한번만');
        assert(await dialog.isVisible(),'관찰했을 때 결과 창이 그대로 남아야 한다.');
        const nextButton=await dialog.locator('.rd-opts button').first().boundingBox();
        console.log('낮은 발판과 다음 단추 좌표',b,nextButton);
        assert.equal((await read()).i,1);
      }else if(id==='J')await aim(.50);
      else{
        const b=await view.boundingBox();
        const input=await page.context().newCDPSession(page);
        const touch=(type,f)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:f==null?[]:[{x:b.x+b.width*f,y:b.y+b.height*.5}]});
        await touch('touchStart',.12);await touch('touchMove',.4);await touch('touchMove',.56);
        await screen(label+'-가림');await touch('touchMove',.91);await touch('touchEnd');await input.detach();
      }
      assert((await read()).s.flags[id]);assert((await read()).s.bank[id]);
      await screen(label+'-기록');
    }
    try{
      const audio=await page.context().newCDPSession(page);
      let tones=0;
      audio.on('WebAudio.audioNodeCreated',event=>{if(event.node.nodeType.includes('Oscillator'))tones++;});
      await audio.send('WebAudio.enable');
      await page.goto(home+'#road');await act.waitFor();await screen('01-수레');
      if(pc){await hit('원정 메뉴');await hit('소리 켜기');await hit('지도 돌아가기');}
      await steps('e');await act.tap();await hit('손으로 고르게 누르기');
      for(let i=0;i<3;i++)await hit('흙을 한 겹 누르기');
      await steps('eesenwnee');await act.tap();await hit(reverse?'관찰 렌즈':'여분 물병');await next();
      const first=reverse?'S':'J',second=reverse?'J':'S';
      await steps(reverse?'nnnneeeeees':'nnnne');await lens(first,true);
      if(!before){
        await hit('다시 보기');await screen('02-재관찰');await hit('지도 보기');
      }
      await page.reload();await act.waitFor();
      assert.equal((await read()).s.notes.length,1);
      if(!before)assert((await read()).s.bank[first]);await screen('02-재개');
      await hit('한 수 되돌리기');assert.equal((await read()).s.notes.length,0);
      if(!before)assert(!(await read()).s.bank?.[first]);
      await screen('02-취소');
      if(pc){
        await act.tap();assert.equal((await read()).s.bank,undefined);await hit('다시 보기');await lens(first,true);
        assert.equal((await read()).s.notes.length,1);
      }else await lens(first,true);
      await steps(reverse?'nwwwww':'eeeees');await lens(second,false);
      await screen('04-두시야');const dial=el('.rd-river input');
      if(!before)await visible(dial);
      await dial.press('Home');assert.match(await dial.getAttribute('aria-valuetext'),reverse?/누이/:/물결/);
      await screen('04-첫장소');await dial.press('End');assert.match(await dial.getAttribute('aria-valuetext'),reverse?/물결/:/누이/);
      await screen('04-둘째장소');await next();await steps('nnnnen');
      for(const [i,walk] of ['','eeeesess'].entries()){
        await steps(walk);
        for(let j=0;j<14;j++){
          await hit('한 동작');await wait(45);await act.tap();
          if((await read()).s.notes.length>i||(await read()).s.shots.length>i)break;
        }
      }
      await next();if(pc)await page.emulateMedia({reducedMotion:'no-preference'});
      await steps('e');await act.tap();await screen('05-안내');
      if(!before){
        assert.equal(await el('.rd-guide-next').getAttribute('data-go'),'n');
        await visible(el('.rd-guide-next'));
      }
      await steps('e');await screen('05-벗어남');
      if(!before){
        assert.equal(await el('.rd-guide-next').count(),0);
        assert.match(await el('#rd-task').innerText(),/벗어났/);
      }
      await hit('한 수 되돌리기');await steps('n');await screen('05-한걸음');
      await page.reload();await act.waitFor();await screen('05-재개');
      if(!before){
        assert.equal(await el('.rd-guide-next').getAttribute('data-go'),'n');
        assert.equal((await read()).s.guide.n,1);
      }
      await steps('nenn');await act.tap();await screen('06-왼쪽만남');
      const twoTrails=!pc&&!reverse&&!before;
      if(!pc)await act.tap();
      await steps('eese');
      if(twoTrails){
        await act.tap();await screen('06-다시부르기');
      }
      await steps('es');
      if(twoTrails){
        assert.equal((await read()).s.guide.n,2);
        assert.equal((await read()).s.guided.H,4,'두 번 짚은 안내를 합산하지 않는다.');
      }
      await act.tap();await screen('06-오른쪽만남');
      assert((await read()).s.flags.H);await act.tap();
      if(twoTrails){
        await steps('nnnn');await act.tap();await steps('ee');
        assert.equal((await read()).s.guide.n,2);
      }else await steps(reverse||before?'nnenne':'nnnnee');
      await act.tap();await screen('07-소고');
      const pad=dialog.locator('.rd-opts button').first();
      if(!before)await visible(pad);
      if(pc)await el('.rd-drum canvas').click();else await pad.press('Enter');
      await pad.press('Enter');await screen('07-두박');
      if(before)await wait(1150);else await el('.rd-drum[data-phase=late]').waitFor();await pad.press('Enter');await screen('07-결과');
      if(!before){
        assert.match(await dialog.innerText(),/빠|빨/);assert.match(await dialog.innerText(),/늦/);
        assert.match(await dialog.innerText(),/한 번에 가장 길게 밟은 자국/);
        const firstTry=(await read()).s.rhythm;
        assert.deepEqual(firstTry.checks,['fast','slow']);
        assert.deepEqual(firstTry.steps,pc?[4,0]:[4,4]);
        assert.equal(firstTry.goal,reverse?2:4);
        await visible(dialog.locator('.rd-opts button').last());
        await hit('세 박 다시 치기');await pad.press('Enter');await page.keyboard.press('Escape');
        await page.reload();await act.waitFor();await act.tap();await screen('07-다시열기');
        assert.deepEqual((await read()).s.rhythm,firstTry);
        await hit('세 박 다시 치기');await pad.focus();
        await pad.press('Enter');
        for(let i=0;i<2;i++){
          await page.waitForFunction(()=>document.querySelector('.rd-drum[data-phase=now]'));
          if(!i&&video)await page.screenshot({path:path.join(out,'08-신호.jpg'),quality:90});
          await pad.press('Enter');
        }
        await screen('08-정박');assert.match(await dialog.innerText(),/2\s*\/\s*2/);
      }
      await next();await page.reload();await act.waitFor();await hit('기록');
      for(const title of ['누이가 보던 강둑','뒤에 남은 발자국']){
        await dialog.locator('summary').filter({hasText:title}).tap();
        await screen('09-'+title);
        if(!before){
          const saved=dialog.locator(title.includes('강둑')?'.rd-river':'.rd-echo');
          await saved.scrollIntoViewIfNeeded();
          await screen('10-'+title);
          assert(await saved.isVisible());
        }
      }
      if(!before){
        const records=(await read()).entries;
        assert.deepEqual(Object.keys(records[1].bank),[first,second]);
        assert.deepEqual(records[3].rhythm.checks,['now','now']);
        assert.match(await dialog.innerText(),/물결 짚음/);assert.match(await dialog.innerText(),/함께 친 박 2/);
      }
      console.log('소리 설정', (await read()).sound,'WebAudio oscillator 생성',tones);
      if(pc)assert(tones>=10);else assert.equal(tones,0);
      await audio.detach();
      assert.deepEqual(errors,[]);
    }catch(e){
      await page.screenshot({path:path.join(out,'실패.jpg')});
      console.error(await note.innerText().catch(()=>''),(await el('body').innerText()).slice(-320),errors);throw e;
    }finally{await page.close();}
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
