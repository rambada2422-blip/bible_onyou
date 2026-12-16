// 물벽 단독의 최초 연령과 현장음, 지도와 두 창의 소리 전환. UI로만 저장한다.
// node tools/test/third/crossing-settings.js <기록 폴더> [http://127.0.0.1:포트/bible_onyou/]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {gameOrigin} = require('../game-server');
const [out, staging] = process.argv.slice(2);

// 원래 재생 및 연결은 그대로 두고 앱이 만든 매체와 Web Audio 출력의 상태만 관찰한다.
function observeAudio() {
  const media = new Set(), contexts = new Set();
  const play = HTMLMediaElement.prototype.play, connect = AudioNode.prototype.connect;
  HTMLMediaElement.prototype.play = function (...args) {
    media.add(this);
    return play.apply(this,args);
  };
  AudioNode.prototype.connect = function (...args) {
    if (args[0] === this.context.destination) contexts.add(this.context);
    return connect.apply(this,args);
  };
  window.crossingAudioRead = () => ({
    media: [...media].map(m=>({ playing:!m.paused && !m.muted && m.volume>0, time:m.currentTime })),
    contexts: [...contexts].map(c=>c.state)
  });
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({args:['--disable-webgl']});
  const log=[],errors=[];
  try {
    const base = staging ? new URL(staging) : new URL('/web/',await gameOrigin(browser));
    assert.equal(base.hostname,'127.0.0.1');
    const home = new URL(staging?'preview.html':'index.html',base).href;
    const expedition = new URL('expedition.html',base).href;
    const groups=['8~10세','11~13세','14~19세'];
    const sizes=[[320,568],[390,844],[568,320]];
    for(const [age,[width,height]] of sizes.entries()) {
      const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      ctx.setDefaultTimeout(12000);
      ctx.setDefaultNavigationTimeout(60000);
      ctx.on('weberror',e=>errors.push(e.error().message));
      const p=await ctx.newPage();
      await p.addInitScript(observeAudio);
      const button=(name,page=p)=>page.getByRole('button',{name,exact:true});
      const read=key=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      const solo=()=>read('onyou.crossing.v1');
      const shared=()=>read('onyou.campaign.v1');
      const sound=button('현장음');
      async function check(label,enabled,audible=false) {
        await p.locator('#cx-sound[aria-pressed="'+enabled+'"]').waitFor();
        assert.equal(await sound.innerText(),enabled?'소리 켬':'소리 끔');
        await p.waitForFunction(expect=>{
          const {media,contexts}=window.crossingAudioRead();
          return expect ? contexts.includes('running') && media.some(m=>m.playing && m.time>0)
            : !contexts.includes('running') && !media.some(m=>m.playing);
        },audible);
        await p.waitForTimeout(250);
        const audio=await p.evaluate(()=>window.crossingAudioRead());
        const state=await solo();
        log.push({age,label,enabled,audible,url:p.url(),audio,solo:state && {z:state.z,friend:state.friend}});
        await p.screenshot({path:path.join(out,age+'-'+label+'.jpg'),quality:87});
        assert.equal(audio.contexts.includes('running'),audible);
        assert.equal(audio.media.some(m=>m.playing),audible);
      }
      async function walk() {
        await p.locator('#cx-start').tap();
        await p.waitForFunction(()=>parseInt(document.querySelector('#cx-metres').textContent,10)<126);
      }
      try {
        await p.goto(home+'#pillar');
        await button('소리 끄기').tap();
        await p.getByRole('button',{name:new RegExp(groups[age])}).tap();
        await button('출발 준비 완료').tap();
        await p.goto(home+'#marah');
        await button('탐험 입구').tap();
        await button('출애굽기 원정').tap();
        await p.locator('.cx-person').waitFor();
        assert.equal(await p.locator('.cx-person').inputValue(),String(age));
        const before=await shared();
        assert.equal(before.tier,age);
        assert.equal(await solo(),null);
        await check('01-입구',false);
        if(age!==0) {
          await walk();
          await check('02-걷기',false);
          await p.keyboard.press('Escape');
          const stopped=await solo();
          assert.equal(stopped.friend,age);
          await p.goto(expedition+'#crossing-journey');
          await button('바닷길 이어 걷기').waitFor();
          assert.match(await p.locator('.cx-mission').innerText(),new RegExp(groups[age]));
          await check('03-이어걷기',false);
          assert.deepEqual(await solo(),stopped);
          assert.deepEqual(await shared(),before);
          await p.getByRole('link',{name:'탐험 입구'}).tap();
          await button('소리 켜기').tap();
          await button('출애굽기 원정').tap();
          await check('04-지도켜고재입장',true);
          await button('바닷길 이어 걷기').tap();
          await check('05-소리와재개',true,true);
          const resumed=await solo();
          assert(resumed.z>=stopped.z && resumed.friend===age);
          assert.deepEqual(await shared(),{...before,sound:true});
          continue;
        }

        // 새싹 설정으로 시작한 아이가 따로 수첩에서 온우의 도전을 고른다.
        await p.locator('.cx-person').selectOption('2');
        const map=await ctx.newPage();
        await map.goto(home+'#home');
        await button('소리 켜기',map).waitFor();
        await p.bringToFront();
        await walk();
        await check('02-걷기',false);
        await sound.tap();
        await check('03-현장음',true,true);
        await button('소리 끄기',map).tap();
        await check('04-지도에서끄기',false);
        await p.bringToFront();
        if (await button('계속 걷기').isVisible()) await button('계속 걷기').tap();
        await sound.focus();
        await p.keyboard.press('Enter');
        await check('05-다시켜기',true,true);
        await p.keyboard.press('Escape');
        await sound.tap();
        await check('06-멈춘뒤끄기',false);
        await button('소리 켜기',map).tap();
        await check('07-멈춘뒤지도켜기',true);
        await p.bringToFront();
        await button('계속 걷기').tap();
        await check('08-재개',true,true);
        await button('잠시 멈춤').tap();
        const progress=await solo();
        assert.equal(progress.friend,2);
        assert.deepEqual(await shared(),{...before,sound:true});
        await map.close();
        await p.getByRole('link',{name:'탐험 입구'}).tap();
        await button('소리 끄기').tap();
        await button('출애굽기 원정').tap();
        await button('바닷길 이어 걷기').waitFor();
        assert.match(await p.locator('.cx-mission').innerText(),/온우/);
        await check('09-기존동료',false);
        assert.deepEqual(await solo(),progress);
        await p.goto(expedition+'#crossing-campaign');
        await check('10-후반원정',false);
        assert.match(await p.locator('.cx-mission').innerText(),/최온/);
        await walk();
        await p.keyboard.press('Escape');
        assert.equal((await read('onyou.crossing.campaign.v1.0')).friend,0);
        const independent=await solo();
        assert.deepEqual(independent,{...progress,sound:false});
        await p.goto(expedition+'#road');
        await button('원정 메뉴').tap();
        await button('소리 켜기').tap();
        await button('소리 끄기').tap();
        await button('물벽 사이로').tap();
        await check('11-일곱지도',false);
        assert.deepEqual(await solo(),independent);
      } catch(err) {
        await p.screenshot({path:path.join(out,age+'-중단.jpg'),quality:87}).catch(()=>{});
        throw err;
      } finally { await ctx.close(); }
    }
    assert.deepEqual(errors,[]);
    console.log('물벽 최초 3연령·수동 동료와 거리·단독/원정 분리·현장음·지도 두 창 확인');
  } finally {
    fs.writeFileSync(path.join(out,'결과.json'),JSON.stringify({log,errors},null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
