// 카드 04. 게임 입력으로 경계를 건넌 시각과 샤론 힌트를 잰다. 아이의 인지는 별도 관찰한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const {joystick,walkTo} = require('../mobile-stick');
const {goshenAlbum} = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/goshen');
// 별도 실행 시 배포형도 같은 경로와 판정으로 시험한다. 기본 전체 검사에는 단일본을 쓴다.
const web = /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(process.argv[3]||'') ? process.argv[3] : null;
const bundle = web ? null : path.resolve(process.argv[3] || 'dist/goshen.html');
const paper = process.argv[4]==='map';
function gameURL(origin){
  const url=new URL(web||origin+'/goshen.html');
  if(paper)url.searchParams.set('view','map');
  return url.href;
}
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
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  page.setDefaultNavigationTimeout(60000);
  const errors = context.errors = [];
  context.origin = origin;
  page.on('pageerror', e => errors.push(e.message));
  if(!web)await page.route(paper?'**/goshen.html?view=map':'**/goshen.html', r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  if (legacy) await page.addInitScript(state => {
    if (!localStorage.getItem('bo_demo_v1')) localStorage.setItem('bo_demo_v1', JSON.stringify(state));
  }, legacy);
  await instrument(page);
  await page.goto(gameURL(origin), {waitUntil:'domcontentloaded'});
  return {page, errors};
}

// 패널의 두 장(애굽·고센 순서)을 해시로 읽는다.
async function pairHashes(page) {
  const pair=page.locator('#gs-panel .ga-pair').first();
  await pair.locator('img').first().waitFor();
  const sources=await pair.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(async n=>{await n.decode();
    if(n.naturalWidth<120||n.naturalHeight<80)throw new Error('사진이 작거나 해독되지 않음');return n.getAttribute('src');})));
  sources.forEach(src=>assert.match(src,/^data:image\/jpeg;base64,/));
  return sources.map(asHash);
}
const campaignCount=(page,tier)=>page.evaluate(t=>window.OnyouCampaign.status(t).count,tier);
// 앱을 닫고 같은 기기(같은 저장소)에서 다시 연다.
async function reopen(page) {
  const context=page.context();
  await page.close();
  const next=await context.newPage();
  next.setDefaultTimeout(18000);next.setDefaultNavigationTimeout(60000);
  next.on('pageerror',e=>context.errors.push(e.message));
  if(!web)await next.route(paper?'**/goshen.html?view=map':'**/goshen.html', r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  await instrument(next);
  await next.goto(gameURL(context.origin), {waitUntil:'domcontentloaded'});
  return next;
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
    // 손질-02: 들켰을 때 '꿀밤' 대신 강기슭과 같은 말 '들킬 뻔했어요'.
    await page.waitForFunction(()=>document.body.innerText.includes('앗, 들킬 뻔했어요!'));
    assert(!(await page.evaluate(()=>document.body.innerText)).includes('꿀밤'));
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

async function run(browser, origin, tier, name, muted) {
  let {page, errors} = await makePage(browser, origin);
  let stick = await joystick(page);
  try {
    if(muted) {
      await button(page,'소리 끄기').tap();
      await button(page,'소리 켜기').waitFor();
    }
    await button(page,name).tap();
    await page.waitForFunction(()=>borderProbe.frame?.region === 'egypt');
    assert.equal(await page.locator('.gs-paper').count(),paper?1:0,'신청한 방식의 화면');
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
    const panel=page.locator('#gs-panel');
    await panel.locator('.ga-scene canvas').waitFor();
    // 짐을 내려놓으면 휴의 카메라가 먼저 열린다. 두 곳의 차이는 아이가 사진에서 먼저 본다.
    assert.equal((await saved(page)).run.phase,'album');
    assert.doesNotMatch(await panel.innerText(),/파리|고센 땅/);
    await photograph(page,tier+'-카메라');
    const done=await goshenAlbum(page,{subject:'bowl',first:tier==='middle'?'egypt':null,wrong:tier==='young',
      rub:tier!=='older',byButton:tier==='older',mismatch:tier==='middle'});
    // 수첩은 찍은 순서와 상관없이 애굽, 고센 순서로 놓는다.
    const urls=['egypt','goshen'].map(place=>asHash(done.photos.find(x=>x.place===place).url));
    if(tier==='middle') {
      // 11~13세는 주민의 통역 단서를 들은 뒤 말씀을 편다. 세 친구는 짐을 둔 밭 곁에 서 있다.
      await page.locator('#gs-action').waitFor();
      assert.equal((await saved(page)).run.phase,'read');
      await walkTo(page,stick,2.2,-1.8);
      await page.locator('#gs-action').tap();
      await button(page,'온우의 말씀 펼치기').tap();
    }
    await panel.locator('.ga-pair').waitFor();
    assert.deepEqual(await pairHashes(page),urls,'말씀 수첩에 방금 찍은 두 장');
    if(tier==='young') {
      await page.waitForFunction(()=>borderProbe.voice?.readyState>=2 && borderProbe.voice?.currentTime>.05);
      report.narrationPlayed=true;
      await button(page,'가족 카드에 담기').tap();
    } else {
      assert.equal(await panel.locator('blockquote').innerText(),verse);
      assert.match(await panel.innerText(),/대한성서공회.*1961/);
    }
    if(tier==='middle') {
      // 고침 66 (12-18): 답 두 단추는 같은 보통 색이다. 진한 단추가 없는 두 단추 줄은 첫 단추가 저절로 진해져,
      // 틀린 답 '애굽 집 앞 사진'이 진한 단추였다 (아이 흉내 65판에서 11~13세 봇이 네 번 누름).
      const darkAnswers=()=>panel.locator('.gs-choices button.primary').allInnerTexts();
      await button(page,'사진에 장소 붙이기').tap();
      await button(page,'애굽 집 앞 사진').waitFor();
      assert.deepEqual(await darkAnswers(),[],'사진에 장소 붙이기: 답 단추를 진하게 칠하지 않음');
      await button(page,'애굽 집 앞 사진').tap();
      await panel.getByText('주민이 가리킨 담 너머 밭과 사진을 다시 살펴보세요.').waitFor();
      assert.deepEqual(await darkAnswers(),[],'다시 고를 때도 답 단추를 진하게 칠하지 않음');
      await button(page,'고센 밭길 사진').tap();
    }
    if(tier==='older') {
      await button(page,'근거를 사진에 붙이기').tap();
      await button(page,'내 백성의 거하는 고센 땅').tap();
      await panel.getByText(/방금 고른 부분은 장소를 가리켜요/).waitFor();
      await button(page,'나는 세상 중의 여호와인 줄을 네가 알게 될 것이라').tap();
    }
    await panel.getByText(question,{exact:true}).waitFor();
    assert.deepEqual(await pairHashes(page),urls);
    assert.equal(await panel.locator('.ga-pair .ga-stamp').count(),1);
    assert.equal(await panel.locator('.gs-question').count(),1);
    if(tier!=='young') assert.equal(await panel.locator('blockquote').innerText(),verse);
    assert.match(await panel.innerText(),/그릇 두 장 · 애굽 집 앞에 날갯짓 도장/);
    const finished=await saved(page);
    assert.equal(finished.reward.part,'goshen');
    assert.equal(finished.reward.entry,'goshen');
    assert.equal(finished.reward.active,'bowl');
    assert.deepEqual(['egypt','goshen'].map(place=>asHash(finished.reward.pages.bowl.photos.find(x=>x.place===place).url)),urls);
    assert.deepEqual(finished.reward.pages.bowl.stamp,done.stamp);
    assert.equal(finished.run.album,null,'완성한 사진은 가족 카드로 옮기고 진행 중 칸을 비운다');
    assert(event(finished,'completed'));
    report.completedMs=event(finished,'completed').atMs;
    report.activeTimesMs=finished.run.timeMs;
    report.events=events(finished);
    report.gear=finished.gear;
    report.photoDigest=urls;
    report.firstCrossMs=event(finished,'firstGoshenEntry').atMs;
    assert(report.completedMs<300000, '자동 첫 완주 5분 초과 '+JSON.stringify(report));
    await photograph(page,tier+'-가족카드');
    await button(page,'보호자와 읽기').tap();
    assert.deepEqual(await pairHashes(page),urls);
    assert.equal(await panel.locator('.gs-question').innerText(),question);
    await button(page,'아이의 가족 카드').tap();
    await button(page,'내 도감 열기').tap();
    assert.deepEqual(await pairHashes(page),urls);
    assert.match(await panel.innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
    assert.equal(finished.reward.bonus,tier==='older');
    await button(page,'1분 가족 카드').tap();
    // 완료 직후 앱을 닫았다 다시 연다. 두 장과 도장이 그대로 보여야 한다.
    await stick.dispose();
    page=await reopen(page);
    stick=await joystick(page);
    await page.locator('#gs-panel .ga-pair').waitFor();
    assert.deepEqual(await pairHashes(page),urls);
    assert.equal(await page.locator('#gs-panel .ga-pair .ga-stamp').count(),1);
    assert.deepEqual((await saved(page)).reward,finished.reward);
    assert.equal(await campaignCount(page,tier),1,'고센 한 번 완료 = 원정 기록 1');
    await button(page,'다시 탐사하기').tap();
    await button(page,name).tap();
    await page.locator('#gs-notes').tap();
    assert.deepEqual(await pairHashes(page),urls);
    assert.match(await page.locator('#gs-panel').innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
    if(tier==='young') {
      // 처음부터 다시 해서 같은 물건을 또 완성하면, 바꿀지는 아이가 고른다. 고르지 않은 사진은 그대로다.
      await button(page,'탐사로 돌아가기').tap();
      await walkTo(page,stick,-4.8,0);
      await page.locator('#gs-action').tap();
      await walkTo(page,stick,4.5,0);
      await page.locator('#gs-action').tap();
      await adjustLoad(page,stick);
      await walkTo(page,stick,4.5,0);
      await page.locator('#gs-action').tap();
      await goshenAlbum(page,{subject:'bowl',rub:false,byButton:true});
      await button(page,'가족 카드에 담기').tap();
      await page.getByRole('heading',{name:'같은 물건을 또 찍었어요'}).waitFor();
      assert.equal(await page.locator('#gs-panel .ga-pair').count(),2);
      await button(page,'지난 사진').tap();
      await page.getByRole('heading',{name:'고센 기록 완성'}).waitFor();
      assert.match(await page.locator('#gs-panel').innerText(),/이미 받았어요/);
      assert.deepEqual((await saved(page)).reward.pages.bowl,finished.reward.pages.bowl,'고르지 않으면 지난 사진이 남는다');
      assert.deepEqual(await pairHashes(page),urls);
      // 카메라만 다시 꺼내 다른 물건을 찍으면 새 펼침면이 된다. 조각과 도감은 그대로 하나씩이다.
      await button(page,'다른 물건도 찍기').tap();
      const cord=await goshenAlbum(page,{subject:'cord',rub:true});
      await button(page,'가족 카드에 담기').tap();
      await page.getByRole('heading',{name:'고센 기록 완성'}).waitFor();
      const both=await saved(page);
      assert.deepEqual(Object.keys(both.reward.pages).sort(),['bowl','cord']);
      assert.deepEqual(both.reward.pages.bowl,finished.reward.pages.bowl);
      assert.deepEqual(both.reward.pages.cord.photos.map(x=>asHash(x.url)),cord.photos.map(x=>asHash(x.url)));
      assert.match(await page.locator('#gs-panel').innerText(),/가방끈 두 장 · 애굽 집 앞에 날갯짓 도장/);
      await button(page,'그릇 사진 보기').tap();
      assert.deepEqual(await pairHashes(page),urls);
      await button(page,'내 도감 열기').tap();
      assert.match(await page.locator('#gs-panel').innerText(),/부속 조각 1개 · 기본 도감 기록 1개/);
      assert.match(await page.locator('#gs-panel').innerText(),/사진첩 기록 2개 · 그릇, 가방끈/);
      assert.equal(await campaignCount(page,tier),1,'다시 해도 원정 기록은 1');
      report.pages=Object.keys(both.reward.pages);
    }
    assert.deepEqual(errors,[]);
    return report;
  } catch(error) {
    console.error(tier,'실패 직전',error.message);
    await photograph(page,tier+'-실패').catch(e=>console.error('실패 화면 저장 오류',e.message));
    const state=await saved(page);
    const ui=(await page.locator('body').innerText()).slice(0,750);
    const frame=await page.evaluate(()=>window.borderProbe.frame);
    console.error(tier, JSON.stringify({phase:state?.run?.phase,events:state?.run?.events, frame,ui,errors}));
    throw error;
  } finally { await stick.dispose();await page.context().close(); }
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
  } finally {await stick.dispose();await page.context().close();}
}

async function migration(browser,origin,profile,expected) {
  const {page,errors}=await makePage(browser,origin,profile);
  try{
    if(expected) {
      await page.locator('#gs-action').waitFor();
      assert.equal((await saved(page)).tier,expected);
    } else {
      await button(page,/11.*13세/).waitFor();
      assert(await page.locator('#gs-panel').isVisible());
    }
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1'))),profile);
    assert.deepEqual(errors,[]);
  } finally {await page.context().close();}
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  if(!web)await fs.access(bundle);
  if(paper)console.log('별도 그림 지도 검사 · WebGL 끄기');
  if(web)console.log('웹 제공 파일',web);
  const browser=await chromium.launch({proxy,args:paper?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  try {
    const origin=await gameOrigin(browser), summaries=[];
    for(const [tier, name, muted] of [['young',/8.*10세/,false],['middle',/11.*13세/,true],['older',/14.*19세/,false]]) {
      summaries.push(await run(browser,origin,tier,name,muted));
      await fs.writeFile(path.join(out,'플레이.json'),JSON.stringify(summaries,null,2));
    }
    summaries.push(await silentFirstVisit(browser,origin));
    await fs.writeFile(path.join(out,'플레이.json'),JSON.stringify(summaries,null,2));
    // 3차의 연령 경계. 섞여 있는 예전 기호는 그대로 두고 숫자 나이로 판정한다.
    for (const [age,expected] of [[10,'young'],[11,'middle'],[13,'middle'],[14,'older'],[17,'older'],[18,'older'],[19,'older']]){
      await migration(browser,origin,{tier:'t3',profile:{age}},expected);
    }
    await migration(browser,origin,{tier:'t3'},null);
    console.log('고센 04 · 세 연령, 경계 왕복, 소리·무음, 가족 사진, 이전 저장 · no errors');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
