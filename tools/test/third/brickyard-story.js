// N1 · 실제 E1 첫 방문에서 8초 선택 장면, 사진 표식, 공방 연결을 확인한다.
// node tools/test/third/brickyard-story.js [증거 폴더] [배포 URL 또는 디렉터리] [녹화 폴더]
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {serve}=require('./site-server');
const {gameOrigin,proxy}=require('../game-server');
const layoutIssues=require('../layout-issues');
const [, ,out='dist/check/brickyard',site,video]=process.argv;

async function play(browser,url,tier){
  const viewport=[{width:320,height:568},{width:390,height:844},{width:1366,height:768}][tier];
  const reduced=tier===0;
  const recordVideo=video&&tier===1?{dir:video,size:viewport}:undefined;
  const p=await browser.newPage({viewport,hasTouch:true,isMobile:tier!==2,recordVideo,reducedMotion:reduced?'reduce':'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.stack||e.message));
  p.setDefaultTimeout(16000);
  // 재생 신호를 노드에 병렬로 연결해 관측한다. 게임 입력이나 진행 상태를 바꾸지 않는다.
  await p.addInitScript(()=>{
    const data=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration===8&&!this.loop){
        const meter=this.context.createAnalyser();this.connect(meter);
        const row={time:performance.now(),max:0,offset:args[1],end:null};
        data.push(row);
        const buf=new Float32Array(1024);
        const sample=setInterval(()=>{
          meter.getFloatTimeDomainData(buf);
          for(const v of buf)row.max=Math.max(row.max,Math.abs(v));
        },22);
        this.addEventListener('ended',()=>{clearInterval(sample);row.end=performance.now();meter.disconnect();});
      }
      return start.apply(this,args);
    };
    window.n1Sound=()=>data;
    const stamps=[];
    window.n1Open=[];
    document.addEventListener('click',event=>{
      if(!event.target.closest('.by-yard-launch'))return;
      const log={};
      window.n1Open.push(log);
      const t=performance.now();
      requestAnimationFrame(()=>{
        const dialog=document.querySelector('.by-story');
        if(!dialog)return;
        log.skip=performance.now()-t;
        const monitor=new MutationObserver(()=>{
          if(!dialog.hasAttribute('aria-busy')){
            log.ready=performance.now()-t;
            monitor.disconnect();
          }
        });
        monitor.observe(dialog,{attributes:true});
      });
    },true);
    let last;
    function measure(now) {
      const pos=document.querySelector('.by-story-line input')?.value;
      if(pos!==last){
        stamps.push([now,pos]);last=pos;
      }
      requestAnimationFrame(measure);
    }
    requestAnimationFrame(measure);
    window.n1Times=()=>stamps;
  });
  const shot=async name=>{
    await p.waitForTimeout(165);
    await p.screenshot({path:path.join(out,'t'+(tier+1)+'-'+name+'.png')});
    const dialog=p.locator('.by-story[open]');
    if(await dialog.count()){
      const dims=await dialog.evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
      console.log(tier+1,name,'넘침',dims);
      assert.equal(dims[0],0);
    }
  };
  const by=name=>p.getByRole('button',{name,exact:true});
  const tap=async(...names)=>{for(const name of names)await by(name).tap();};
  const pos=p.getByRole('slider',{name:'일터 장면 위치'});
  const signal=()=>p.evaluate(()=>window.n1Sound());
  const fit=async()=>assert.deepEqual(await p.evaluate(layoutIssues,'.by-story'),[]);
  try{
    await p.goto(url,{timeout:50000});
    await tap('탐험 시작');await p.locator('.tier').nth(tier).tap();
    await tap('출발 준비 완료');await p.locator('.node.play').first().tap();
    await by('일터 장면 보기 · 8초').waitFor();await shot('00-선택');
    const begin=Date.now();
    await tap('일터 장면 보기 · 8초');
    await by('건너뛰기').waitFor();
    console.log(tier+1,'건너뛰기 표시 대기',Date.now()-begin,'ms');
    await p.locator('.by-story[open]:not([aria-busy])').waitFor();
    console.log(tier+1,'입구에서 첫 화면 대기',Date.now()-begin,'ms');
    console.log(tier+1,'입력 후 첫 프레임·조작 가능 시점(ms)',await p.evaluate(()=>window.n1Open));
    if(reduced){
      await shot('01-첫그림');await fit();
      const value=await pos.inputValue();
      await p.waitForTimeout(520);
      assert.equal(await pos.inputValue(),value);
      await tap('바구니 표시하기');await shot('02-바구니');
      await p.setViewportSize({width:568,height:320});
      await tap('다음 그림');await shot('03-가로');await fit();
      await tap('다음 그림','다음 그림');await shot('04-손');
      await by('짚 표시하기').press('Enter');await shot('05-짚');
      await p.setViewportSize(viewport);
      await pos.press('End');await shot('06-일터로');await fit();
      await tap('다시 보기','건너뛰기');
      assert.deepEqual(await signal(),[]);
    }else{
      await by('일시정지').waitFor();
      if(tier===2){
        // 재생 중 움직이는 바구니에도 표시가 남아야 한다.
        const spot=await by('바구니 표시하기').boundingBox();
        await p.touchscreen.tap(spot.x+spot.width/2,spot.y+spot.height/2);
        assert.equal(await by('바구니 표시하기').getAttribute('aria-pressed'),'true');
        await tap('소리 끄기');await shot('01-무음');
        const count=(await signal()).length;
        await tap('일시정지','처음부터');
        await p.waitForTimeout(1100);
        assert.equal((await signal()).length,count);
        await tap('소리 켜기');
      }
      await tap('일시정지');
      const at=await pos.inputValue();
      await shot('01-일시정지');await fit();
      assert.equal(await pos.inputValue(),at);
      if(tier!==2)await tap('바구니 표시하기');
      await tap('자막 끄기');await shot('02-표시');
      assert(await p.locator('.by-story-caption').isHidden());
      await tap('자막 켜기','처음부터');
      await p.waitForFunction(()=>Number(document.querySelector('.by-story-line input').value)>3.85);
      await shot('03-흙');
      await by('일터로').waitFor();await shot('04-끝');
      await tap('짚 표시하기');await shot('05-두표시');
      assert.equal(await pos.inputValue(),'8');
      const times=await p.evaluate(()=>window.n1Times());
      const audio=await signal();
      const whole=audio.findLast(v=>v.offset===0);
      console.log(tier+1,'재생 구간',audio);
      await fs.writeFile(path.join(out,'t'+(tier+1)+'-시각.json'),JSON.stringify({audio,times}));
      assert(whole?.max>.003);
      assert(whole.end-whole.time>=7600&&whole.end-whole.time<10800);
      await tap('다시 보기','건너뛰기');
      if(tier===2){
        await tap('장면 다시 보기 · 8초');
        await p.locator('.by-story[open]:not([aria-busy])').waitFor();
        await tap('소리 끄기','건너뛰기');
        assert.equal(await p.locator('.by-nav .rs-music').getAttribute('data-muted'),'true');
        const count=(await signal()).length;
        await tap('장면 다시 보기 · 8초');
        await by('소리 켜기').waitFor();
        await p.waitForTimeout(800);assert.equal((await signal()).length,count);
        await tap('일시정지');await shot('06-무음복귀');
        await tap('건너뛰기');
        console.log(tier+1,'반복 입구 응답',await p.evaluate(()=>window.n1Open));
      }
    }
    await shot('07-표시복귀');
    await p.reload();await tap('이어서 탐험하기');
    await by('장면 다시 보기 · 8초').waitFor();
    assert.equal(await p.locator('.by-yard-signs span').count(),2);
    await shot('08-새로고침');
    await tap('장면 다시 보기 · 8초');await p.keyboard.press('Escape');
    await tap('짓고 있는 성 살펴보기','운반 중인 벽돌 바구니 살펴보기','성으로 오르는 운반길 살펴보기');
    if(reduced){
      await p.locator('.find-word').first().tap();
      await p.locator('.find-word:not(.found)').first().tap();
    }
    await p.locator('.by-work').scrollIntoViewIfNeeded();
    await p.locator('.by-work .by-yard-badge').waitFor();await shot('09-흙바구니');
    await tap('흙바구니 잡기','작업판 놓기');
    await p.locator('.by-work .by-yard-badge').waitFor();await shot('10-짚단');
    await tap('짚단 잡기','흙더미 놓기');
    assert.equal(await p.locator('.by-work .by-yard-badge').count(),0);
    assert.deepEqual(errors,[]);console.log(tier+1,'N1 관찰과 공방 연결 통과');
  }catch(error){
    await p.screenshot({path:path.join(out,'t'+(tier+1)+'-중단.png')});
    console.error(errors,(await p.locator('body').innerText()).slice(-350));throw error;
  }finally{await p.close();}
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const local=site&&!/^https?:/.test(site)?await serve(site):null;
  const browser=await chromium.launch(site?{}:{proxy});
  try{
    const url=site?(local?.url||site)+'preview.html':(await gameOrigin(browser))+'/index.html';
    for(const tier of process.env.N1_TIER?[Number(process.env.N1_TIER)-1]:[0,1,2])await play(browser,url,tier);
  }finally{await browser.close();local?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
