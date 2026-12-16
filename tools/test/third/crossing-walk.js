// 독립 입구부터 실제 시간으로 두 갈래 걷기. 화면의 남은 거리·안내를 보고 행동하며 저장은 관찰만 한다.
// node tools/test/third/crossing-walk.js <증거폴더> [HTML] [before|after] [영상폴더]
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {openOfflineBundle,watchOfflineRequests}=require('../game-server');
const [out,file='dist/expedition.html',version='after',video]=process.argv.slice(2);
const before=version==='before', viewport={width:390,height:844}, log=[], errors=[];
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true,offline:true,
      recordVideo:video?{dir:video,size:viewport}:undefined});
    ctx.setDefaultTimeout(6500);
    ctx.setDefaultNavigationTimeout(30000);
    const requests=watchOfflineRequests(ctx);
    ctx.on('weberror',e=>errors.push(e.error().message));
    const p=await openOfflineBundle(ctx,file);
    const by=id=>p.locator('#cx-'+id);
    const tap=name=>p.getByRole('button',{name,exact:true}).tap();
    const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.crossing.v1')));
    const shot=async name=>{
      await p.screenshot({path:path.join(out,name+'.jpg'),quality:89});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    };
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(950);
    await shot('00-입구');
    await by('sound').tap();
    await by('start').tap();
    const start=Date.now();
    const wait=ms=>p.waitForTimeout(ms);
    for(const way of ['shelf','open']){
      let axis='',look=false,pause=false,choice=false,shotFork=false,shotWind=false,lift=false,reroute=false;
      const side=async k=>{
        if (k===axis) return;
        if (axis) await p.keyboard.up(axis);
        if (k) await p.keyboard.down(k);
        axis=k;
      };
      const hold=async ms=>{
        await p.keyboard.down('Space');
        await wait(ms);
        await p.keyboard.up('Space');
      };
      const prefix=way==='shelf'?'1-바위':'2-트인';
      await by('pace').tap();
      await side('a');
      let last='',lastZ=-1,stuck=Date.now();
      for(let n=0;n<1000;n++) {
        const ui=await p.evaluate(()=>{
          const el=id=>document.getElementById('cx-'+id);
          return {z:128-parseInt(el('metres').textContent,10),msg:el('message').textContent,
            use:el('use').textContent,place:el('place').textContent,mode:document.getElementById('crossing').dataset.mode};
        });
        if(ui.mode==='end') break;
        if(ui.mode==='pause'){await tap('계속 걷기');continue;}
        if(ui.z!==lastZ){stuck=Date.now();lastZ=ui.z;}
        if(Date.now()-stuck>17000) throw Error('걸음 멈춤 '+JSON.stringify(ui));
        if(last!==ui.msg){last=ui.msg;log.push({way,ms:Date.now()-start,...ui});}
        if(!look&&ui.z>=5&&way==='shelf'){
          await side('');
          await by('look').tap();
          await wait(2300);
          await shot(prefix+'-물고기');
          await by('look').tap();
          await side('a');
          await by('pace').tap();
          look=true;
          continue;
        }
        if(ui.use==='등불에 답하기'){
          await by('use').tap();
          await shot(prefix+'-등불');
          continue;
        }
        if(!choice&&ui.z>=21) {
          await side(way==='shelf'?'a':'d');
          choice=true;
        }
        if(!shotFork&&ui.z>=25) {
          await shot(prefix+'-갈림길');
          shotFork=true;
        }
        if(!pause&&ui.z>=38&&way==='shelf'){
          await side('');
          await p.keyboard.press('Escape');
          await shot(prefix+'-멈춤');
          await p.reload();
          await by('start').tap();
          await by('pace').tap();
          pause=true;
          continue;
        }
        if(ui.z>=54) await side('d');
        else if(ui.z>=38) await side(way==='shelf'?'a':'d');
        if(ui.msg.includes('모래를 누르면')&&!reroute) {
          reroute=true;
          await side(ui.msg.includes('왼쪽')?'a':'d');
          await wait(720);
          continue;
        }
        if(!shotWind&&ui.msg.includes('팽팽')){
          await shot(prefix+'-옆바람');
          if(way==='shelf') await hold(2300);
          shotWind=true;
          continue;
        }
        if(!lift && ui.use==='짐 함께 들기') {
          await side('');
          await hold(250);
          await shot(prefix+'-짐놓침');
          await p.keyboard.down('Space');
          await wait(770);
          await shot(prefix+'-짐들기');
          await wait(1600);
          await p.keyboard.up('Space');
          lift=true;
          continue;
        }
        if(ui.use==='짐 함께 들기') await hold(2200);
        await wait(140);
      }
      await side('');
      await by('panel').waitFor();
      const current=await saved();
      assert.equal(current.ended,true);
      assert(current.traveler);
      assert.equal(current.route,way);
      console.log(way,'등불',current.light,'물고기',!!current.school,'짐',current.traveler,
        '방풍',current.gusts,'회고',Object.keys(current.trails||{}),'경과',Date.now()-start);
      await shot(prefix+'-도착');
      if (!before) {
        await tap('걸어온 길 보기');
        await shot(prefix+'-회고');
        assert.equal(await p.locator('.cx-trip.done').count(),way==='shelf'?1:2);
        await tap('건너편으로 돌아가기');
      }
      if(way==='shelf') await tap('다른 길로 건너기');
      else {
        for (const label of ['소고 두드리기','테두리 치기','소고 두드리기']) { await tap(label); await wait(300); }
        await wait(1320);
        await shot('3-소고');
        assert.deepEqual((await saved()).song.map(v=>v.rim),[false,true,false]);
      }
    }
    if (!before) {
      await p.reload();
      await tap('건너편 다시 보기');
      await tap('걸어온 길 보기');
      assert.equal(await p.locator('.cx-trip.done').count(),2);
      await shot('4-복귀');
      await tap('지난 소고 듣기');
      await wait(1500);
      assert.match(await by('eyebrow').innerText(),/내 소고 메아리/);
    }
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    await ctx.close();
    if(video) await p.video().saveAs(path.join(video,version+'.webm'));
  } finally {
    fs.writeFileSync(path.join(out,'물벽조작기록.json'),JSON.stringify({version,viewport,errors,log},null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
