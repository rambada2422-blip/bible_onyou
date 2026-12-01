// 카드 04. 게임 입력으로 경계를 건넌 시각과 샤론 힌트를 잰다. 아이의 인지는 별도 관찰한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen');
const bundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const saveKey = 'bo_goshen_v1';
const verse = '그 날에 내가 내 백성의 거하는 고센 땅을 구별하여 그곳에는 파리 떼가 없게 하리니 이로 말미암아 나는 세상 중의 여호와인 줄을 네가 알게 될 것이라';
const question = '하나님은 어느 땅에 파리 떼가 없게 하셨나요?';
const asHash = text => createHash('sha256').update(text).digest('hex');
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), saveKey);
const button = (page, name) => page.getByRole('button', {name, exact:typeof name === 'string'});
const events = state => state.run.events || [];
const event = (state, key) => events(state).find(item => item.key === key);
const waitForEvent = (page, key, timeout = 10000) => page.waitForFunction(
  ([store, name]) => JSON.parse(localStorage.getItem(store))?.run?.events?.some(item => item.key === name),
  [saveKey, key], {polling:150, timeout});

// 실행 중인 게임이 내보낸 프레임과 오디오를 옆에서 읽는다. 위치·시간·판정을 바꾸지 않는다.
async function instrument(page) {
  await page.addInitScript(() => {
    const probe = window.borderProbe = {frame:null, audio:null};
    Object.defineProperty(window, 'GoshenWorld', {
      configurable:true,
      set(world) {
        Object.defineProperty(window, 'GoshenWorld', {configurable:true, writable:true, value:{
          ...world,
          create(canvas, options) {
            const onFrame = options.onFrame;
            return world.create(canvas, {...options, onFrame(info) {
              probe.frame = info;
              return onFrame(info);
            }});
          }
        }});
      }
    });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function(...args) {
      probe.voice = this;
      return play.apply(this,args);
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(target, ...rest) {
      const connected = connect.call(this, target, ...rest);
      if (target === this.context.destination && this instanceof GainNode) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 2048;
        connect.call(this, meter);
        probe.audio = {ctx:this.context, meter};
      }
      return connected;
    };
  });
}

async function levels(page, duration = 1100) {
  return page.evaluate(async ms => {
    const readings = [], wingDb = [];
    const end = performance.now() + ms;
    do {
      const audio = window.borderProbe.audio;
      if (!audio || audio.ctx.state !== 'running') readings.push(0);
      else {
        const data = new Float32Array(audio.meter.fftSize);
        audio.meter.getFloatTimeDomainData(data);
        readings.push(Math.sqrt(data.reduce((sum, x) => sum + x*x, 0) / data.length));
        const spectrum = new Float32Array(audio.meter.frequencyBinCount);
        audio.meter.getFloatFrequencyData(spectrum);
        const hzPerBin = audio.ctx.sampleRate/audio.meter.fftSize;
        wingDb.push(Math.max(...spectrum.slice(Math.ceil(160/hzPerBin),Math.floor(275/hzPerBin)+1)));
      }
      await new Promise(done => setTimeout(done, 60));
    } while (performance.now() < end);
    const finite=wingDb.filter(Number.isFinite);
    return {rms:readings.reduce((a,b) => a+b, 0)/readings.length, peak:Math.max(...readings),
      wingsDb:finite.length?finite.reduce((a,b)=>a+b,0)/finite.length:null};
  }, duration);
}

async function makePage(browser, origin, legacy) {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  page.setDefaultTimeout(18000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/goshen.html', r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  if (legacy) await page.addInitScript(state => {
    if (!localStorage.getItem('bo_demo_v1')) localStorage.setItem('bo_demo_v1', JSON.stringify(state));
  }, legacy);
  await instrument(page);
  await page.goto(origin + '/goshen.html', {waitUntil:'domcontentloaded'});
  return {page, errors};
}

async function joystick(page) {
  const client = await page.context().newCDPSession(page);
  let start, pressed = false;
  async function touch(type, x, y) {
    await client.send('Input.dispatchTouchEvent', {type,touchPoints:type === 'touchEnd' ? [] : [{x, y, id:1}]});
  }
  async function steer(x, y) {
    if (!pressed) {
      const rect = await page.locator('#gs-stick').boundingBox();
      assert(rect, '이동 조이스틱이 화면에 있어야 한다');
      start = {x:rect.x+rect.width*.5, y:rect.y+rect.height*.5, reach:Math.min(rect.width,rect.height)*.43};
      await touch('touchStart', start.x, start.y);
      pressed = true;
    }
    await touch('touchMove',start.x+x*start.reach,start.y+y*start.reach);
  }
  async function release() {
    if (pressed) await touch('touchEnd');
    pressed = false;
  }
  return {steer, release, dispose:async () => {await release();await client.detach();}};
}

async function walkTo(page, stick, x, z, tolerance=.55) {
  const limit = Date.now() + 20000;
  try {
    for (;;) {
      const info = await page.evaluate(() => borderProbe.frame);
      assert(info, '월드가 관찰 프레임을 보내야 한다');
      const dx=x-info.x, dz=z-info.z, length=Math.hypot(dx,dz);
      if(length <= tolerance) return info;
      assert(Date.now()<limit, '이동 중 정체 '+JSON.stringify({x,z,at:[info.x,info.z],near:info.near}));
      await stick.steer(dx/length, dz/length);
      await page.waitForTimeout(Math.min(130,Math.max(45,length*55)));
    }
  } finally { await stick.release(); }
}

async function photograph(page,file) {
  await page.screenshot({path:path.join(out,file+'.png')});
}

async function exploreBorder(page, stick, tier, muted) {
  const result = {tier, muted, route:tier === 'middle' ? '남쪽 재료 길' : '집 앞 길'};
  const action = page.locator('#gs-action');
  await walkTo(page,stick,-4.8,0);
  if(tier!=='middle') {
    await action.tap();
    assert((await saved(page)).run.seen.house);
  }
  assert.doesNotMatch(await page.locator('#gs-guidance, .gs-guidance').innerText(),/고센.*파리.*없|파리.*없는.*고센/);
  // 발견 징글이 끝난 뒤 같은 160~275Hz 날개음 대역을 잰다.
  await page.waitForTimeout(750);
  result.egypt = await levels(page);
  if (tier === 'middle') {
    await walkTo(page,stick,-6,2.5);
    await action.tap();
    await walkTo(page,stick,-1,2.2);
  }
  await walkTo(page,stick,4.5,0);
  const border = await saved(page);
  assert(event(border,'firstGoshenEntry'));
  assert(!event(border,'hintOpened'), '첫 고센 도착 전에 샤론의 해설이 열렸음');
  result.goshen = await levels(page);
  if(muted) {
    assert(result.egypt.peak < .0001 && result.goshen.peak < .0001, '음소거 지역에서 출력이 생김');
  } else {
    assert(result.egypt.rms > .0001 && result.egypt.rms > result.goshen.rms*2, JSON.stringify(result));
  }
  if(tier==='middle') {
    await action.tap();
    assert((await saved(page)).run.seen.field);
    assert(!(await saved(page)).run.seen.house);
  }
  await photograph(page, tier+'-고센');
  await page.keyboard.down('ArrowLeft');
  try { result.steps = await levels(page,900); }
  finally { await page.keyboard.up('ArrowLeft'); }
  if(!muted) assert(result.steps.peak>result.goshen.rms, '고센 걷기의 발걸음 출력');
  else assert(result.steps.peak<.0001);
  await walkTo(page,stick,-3.9,1.45);
  assert.equal(await page.evaluate(()=>borderProbe.frame.region),'egypt');
  await photograph(page, tier+'-애굽');
  if(tier==='middle') {
    await walkTo(page,stick,-4.8,0);
    await action.tap();
    assert((await saved(page)).run.seen.house);
  }
  if(tier === 'older') {
    await page.locator('#gs-hide').tap();
    await walkTo(page,stick,-2.7,-1.65,.32);
    await page.locator('#gs-hide').tap();
    await waitForEvent(page,'detected');
    await page.waitForFunction(() => borderProbe.frame && Math.hypot(borderProbe.frame.x+3.9,borderProbe.frame.z-1.45)<1.1);
    assert((await saved(page)).run.seen.house);
  }
  await walkTo(page,stick,4.5,0);
  assert.equal(await page.evaluate(()=>borderProbe.frame.region),'goshen');
  await waitForEvent(page,'bagGlow',35000);
  const idle=await saved(page);
  const glow=event(idle,'bagGlow'), cross=event(idle,'firstGoshenEntry');
  assert(glow.atMs >= {young:20000,middle:25000,older:30000}[tier]-500);
  result.firstCrossMs = cross.atMs;
  result.firstStopMs = event(idle,'firstGoshenStop')?.atMs ?? null;
  result.firstHintMs = glow.atMs;
  if(tier!=='middle') await action.tap();
  assert((await saved(page)).run.seen.field);
  return result;
}

async function adjustLoad(page, stick) {
  await walkTo(page, stick, 0, 1.4);
  await page.locator('#gs-action').tap();
  const bar=page.locator('#gs-timing');
  await bar.waitFor({state:'visible'});
  // 공통 조준창 안에서 누른다. 실제 화면이 그리는 바늘과 목표를 따라간다.
  const buttonRect=await page.locator('#gs-action').boundingBox();
  const handle={x:buttonRect.x+buttonRect.width/2,y:buttonRect.y+buttonRect.height/2};
  for(let attempt=0; attempt<6 && await bar.isVisible(); attempt++) {
    await page.waitForFunction(() => {
      const needle=document.querySelector('.gs-needle').getBoundingClientRect();
      const window=document.querySelector('.gs-target').getBoundingClientRect();
      const x=needle.x+needle.width/2;
      return x>window.x+window.width*.30 && x<window.x+window.width*.70;
    },null,{polling:'raf',timeout:10000});
    await page.touchscreen.tap(handle.x,handle.y);
  }
  await bar.waitFor({state:'hidden'});
}

async function showPhoto(page) {
  const photo=page.locator('#gs-panel img.gs-photo');
  await photo.waitFor();
  await photo.evaluate(n=>n.decode());
  const pixels=await photo.evaluate(n=>[n.naturalWidth,n.naturalHeight]);
  assert(pixels.every(n=>n>=120),'사진이 작거나 해독되지 않음 '+pixels);
  const src=await photo.getAttribute('src');
  assert.match(src,/^data:image\/jpeg;base64,/);
  return asHash(src);
}

async function run(browser, origin, tier, name, muted) {
  const {page, errors} = await makePage(browser, origin);
  const stick = await joystick(page);
  try {
    if(muted) {
      await button(page,'소리 끄기').tap();
      await button(page,'소리 켜기').waitFor();
    }
    await button(page,name).tap();
    await page.waitForFunction(()=>borderProbe.frame?.region === 'egypt');
    assert.equal((await saved(page)).tier, tier);
    assert.equal((await saved(page)).run.startedMuted,muted);
    const report=await exploreBorder(page, stick, tier, muted);
    const before=(await saved(page)).run;
    await page.setViewportSize({width:740,height:360});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#gs-action').waitFor();
    assert.deepEqual((await saved(page)).run.seen,before.seen);
    assert.equal((await saved(page)).run.phase,before.phase);
    assert.equal(await page.locator('#gs-sound').getAttribute('aria-label'),muted?'소리 켜기':'소리 끄기');
    await page.setViewportSize({width:390,height:844});
    await adjustLoad(page,stick);
    await walkTo(page,stick,4.5,0);
    await page.locator('#gs-action').tap();
    if(tier==='middle') await walkTo(page,stick,2.2,-1.8);
    await page.locator('#gs-action').tap();
    const panel=page.locator('#gs-panel');
    await panel.waitFor();
    if(tier==='middle') await button(page,'온우의 말씀 펼치기').tap();
    if(tier==='young') {
      await page.waitForFunction(()=>borderProbe.voice?.readyState>=2 && borderProbe.voice?.currentTime>.05);
      report.narrationPlayed=true;
    }
    if(tier!=='young') {
      assert.equal(await panel.locator('blockquote').innerText(),verse);
      assert.match(await panel.innerText(),/대한성서공회.*1961/);
    }
    await button(page,'현장에서 확인하기').tap();
    await walkTo(page,stick,4.5,0);
    await page.locator('#gs-action').tap();
    const picture=await showPhoto(page);
    if(tier==='middle') await button(page,'고센').tap();
    if(tier==='older') await button(page,'나는 세상 중의 여호와인 줄을 네가 알게 될 것이라').tap();
    if(tier==='young') await button(page,'도감에 담기').tap();
    await panel.getByText(question,{exact:true}).waitFor();
    assert.equal(await showPhoto(page),picture);
    assert.equal(await panel.locator('.gs-question').count(),1);
    if(tier!=='young') assert.equal(await panel.locator('blockquote').innerText(),verse);
    const finished=await saved(page);
    assert.equal(finished.reward.part,'goshen');
    assert.equal(finished.reward.entry,'goshen');
    assert.equal(asHash(finished.reward.photo),picture);
    assert(event(finished,'completed'));
    report.completedMs=event(finished,'completed').atMs;
    report.activeTimesMs=finished.run.timeMs;
    report.events=events(finished);
    report.gear=finished.gear;
    report.photoDigest=picture;
    report.firstCrossMs=event(finished,'firstGoshenEntry').atMs;
    assert(report.completedMs<300000, '자동 첫 완주 5분 초과 '+JSON.stringify(report));
    await photograph(page,tier+'-가족카드');
    const cardPhoto=page.locator('#gs-current-photo');
    const folded=await cardPhoto.boundingBox();
    await button(page,'사진 전체 보기').tap();
    assert.equal(await button(page,'사진 접기').getAttribute('aria-expanded'),'true');
    const imageDimensions=await cardPhoto.evaluate(n=>({width:n.clientWidth,height:n.clientHeight,
      naturalWidth:n.naturalWidth,naturalHeight:n.naturalHeight}));
    report.cardPhoto={foldedWidth:folded.width,foldedHeight:folded.height,expanded:imageDimensions};
    assert(imageDimensions.height>folded.height);
    assert(Math.abs(imageDimensions.height/imageDimensions.width-imageDimensions.naturalHeight/imageDimensions.naturalWidth)<.05);
    await button(page,'사진 접기').tap();
    assert.equal(await button(page,'사진 전체 보기').getAttribute('aria-expanded'),'false');
    await button(page,'보호자와 읽기').tap();
    assert.equal(await showPhoto(page),picture);
    assert.equal(await panel.locator('.gs-question').innerText(),question);
    await button(page,'아이의 가족 카드').tap();
    await button(page,'내 도감 열기').tap();
    assert.equal(await showPhoto(page),picture);
    assert.match(await panel.innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
    assert.equal(finished.reward.bonus,tier==='older');
    await button(page,'1분 가족 카드').tap();
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await showPhoto(page),picture);
    assert.deepEqual((await saved(page)).reward,finished.reward);
    await button(page,'다시 탐사하기').tap();
    await button(page,name).tap();
    await page.locator('#gs-notes').tap();
    assert.equal(await showPhoto(page),picture);
    assert.match(await panel.innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
    if(tier==='young') {
      await button(page,'탐사로 돌아가기').tap();
      await walkTo(page,stick,-4.8,0);
      await page.locator('#gs-action').tap();
      await walkTo(page,stick,4.5,0);
      await page.locator('#gs-action').tap();
      await adjustLoad(page,stick);
      await walkTo(page,stick,4.5,0);
      await page.locator('#gs-action').tap();
      await page.locator('#gs-action').tap();
      await button(page,'현장에서 확인하기').tap();
      await walkTo(page,stick,6.5,-2.3);
      await page.locator('#gs-action').tap(); // 전망 기록 뒤 그 자리에서 촬영한다.
      await page.locator('#gs-action').tap();
      const second=await showPhoto(page);
      await button(page,'도감에 담기').tap();
      await button(page,'내 도감 열기').tap();
      assert.equal(await showPhoto(page),second);
      assert.match(await panel.innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
      assert((await saved(page)).gear.lookout);
    }
    assert.deepEqual(errors,[]);
    return report;
  } catch(error) {
    await photograph(page,tier+'-실패');
    const state=await saved(page);
    const ui=(await page.locator('body').innerText()).slice(0,750);
    const frame=await page.evaluate(()=>window.borderProbe.frame);
    console.error(tier, JSON.stringify({phase:state?.run?.phase,events:state?.run?.events, frame,ui,errors}));
    throw error;
  } finally { await stick.dispose();await page.close(); }
}

// 같은 낮은 연령·집 앞 경로에서 첫 방문의 소리만 꺼서 비교한다.
async function silentFirstVisit(browser,origin) {
  const {page,errors}=await makePage(browser,origin);
  const stick=await joystick(page);
  try {
    await button(page,'소리 끄기').tap();
    await button(page,/8.*10세/).tap();
    await page.waitForFunction(()=>borderProbe.frame?.region==='egypt');
    await walkTo(page,stick,-4.8,0);
    await page.locator('#gs-action').tap();
    const egypt=await levels(page);
    await photograph(page,'young-무음-애굽');
    await walkTo(page,stick,4.5,0);
    await waitForEvent(page,'firstGoshenStop');
    const goshen=await levels(page);
    await photograph(page,'young-무음-고센');
    const state=await saved(page);
    assert.equal(state.run.startedMuted,true);
    assert(!event(state,'hintOpened'));
    assert(!event(state,'bagGlow'));
    assert.equal(egypt.peak,0);
    assert.equal(goshen.peak,0);
    assert.deepEqual(errors,[]);
    return {tier:'young',muted:true,route:'집 앞 길 · 최초 정지까지',egypt,goshen,
      firstCrossMs:event(state,'firstGoshenEntry').atMs,firstStopMs:event(state,'firstGoshenStop').atMs};
  } finally {await stick.dispose();await page.close();}
}

async function migration(browser,origin,profile,expected) {
  const {page,errors}=await makePage(browser,origin,profile);
  try{
    if(expected) {
      await page.locator('#gs-action').waitFor();
      assert.equal((await saved(page)).tier,expected);
    } else {
      await button(page,/11.*14세/).waitFor();
      assert(await page.locator('#gs-panel').isVisible());
    }
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1'))),profile);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  await fs.access(bundle);
  const browser=await chromium.launch({proxy,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  try {
    const origin=await gameOrigin(browser), summaries=[];
    for(const [tier, name, muted] of [['young',/8.*10세/,false],['middle',/11.*14세/,true],['older',/15.*17세/,false]]) {
      summaries.push(await run(browser,origin,tier,name,muted));
      await fs.writeFile(path.join(out,'플레이.json'),JSON.stringify(summaries,null,2));
    }
    summaries.push(await silentFirstVisit(browser,origin));
    await fs.writeFile(path.join(out,'플레이.json'),JSON.stringify(summaries,null,2));
    await migration(browser,origin,{tier:'t3',profile:{age:14}},'middle');
    await migration(browser,origin,{tier:'t3'},null);
    console.log('고센 04 · 세 연령, 경계 왕복, 소리·무음, 가족 사진, 이전 저장 · no errors');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
