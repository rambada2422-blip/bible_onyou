// N6 독립 시험. 첫 경로는 플레이어 조작·오디오 출력·오류를 격리해 측정한다.
// --journey 경로에서는 사진 주입 없이 기존 게임에서 걸어가 두 곳을 직접 촬영한다.
// node tools/test/third/jordan-story.js [증거폴더] [--journey http://127.0.0.1:포트/bible_onyou/preview3d.html]
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname,'../../..');
const out = process.argv[2] || '/tmp/jordan-story-check';
const journey = process.argv[3] === '--journey' && process.argv[4];
const movie = process.env.TEST_FILM || path.join(root,'web3d/assets/jordan-observation.mp4');
const recording = process.env.N6_RECORD;
const view = {width:390,height:844};
const log = (event,fields)=>console.log(JSON.stringify({event,...fields}));

// Master 뒤, AudioDestination 바로 앞의 실제 파형을 별도 분석기에서 읽는다.
// 재생기는 건드리지 않는다. 합성음을 스피커로 두 번 보내지 않는다.
function meter() {
  const connect = AudioNode.prototype.connect;
  const outputs = [], steps = [];
  AudioNode.prototype.connect = function (...args) {
    if (args[0]===this.context.destination) {
      const a=this.context.createAnalyser();
      a.fftSize=2048;
      connect.call(this,a);
      outputs.push(a);
    }
    return connect.apply(this,args);
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.buffer && Math.abs(this.buffer.duration-.19)<.001) steps.push(document.querySelector('.js6 video')?.currentTime);
    return start.apply(this,args);
  };
  window.outputCheck=()=>{
    const d=new Float32Array(2048);
    const rms=outputs.map(a=>{
      a.getFloatTimeDomainData(d);
      return Math.sqrt(d.reduce((sum,x)=>sum+x*x,0)/d.length);
    });
    return {rms,steps};
  };
}
async function fixture(page) {
  const film=await fs.readFile(movie);
  let fixtureError=false;
  await page.route('http://n6.local/**',route=>{
    const url = new URL(route.request().url());
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'});
    if (url.pathname==='/assets/jordan-observation.mp4') {
      if (fixtureError) return route.abort('failed');
      const range=route.request().headers()['range'], a=Number(range?.match(/bytes=(\d+)/)?.[1] || 0);
      const headers={'accept-ranges':'bytes','cache-control':'no-store'};
      if (range) headers['content-range']='bytes '+a+'-'+(film.length-1)+'/'+film.length;
      return route.fulfill({contentType:'video/mp4',body:film.subarray(a),headers,status:range?206:200});
    }
    return route.abort();
  });
  await page.goto('http://n6.local/');
  for (const css of ['web/css/app.css','web3d/css/game.css','web3d/css/jordan-story.css']) {
    await page.addStyleTag({path:path.join(root,css)});
  }
  for (const js of ['fx-audio','game-scene','game-save','game-ui','jordan-story']) {
    await page.addScriptTag({path:path.join(root,'web3d/js',js+'.js')});
  }
  const passed = await page.evaluate(()=>{
    const G = window.fixtureGame = {FX:BO3D.fx};
    const m=BO3D.gameModules;
    m.scene(G); m.save(G); m.ui(G);
    G.snd=G.el('button',{on:{click:()=>G.setMuted(!G.FX.audio.isMuted())}});
    const sample=(size,color)=>{
      const c=document.createElement('canvas');
      c.width=c.height=size;
      const b=c.getContext('2d');
      b.fillStyle=color;
      b.fillRect(0,0,size,size);
      b.fillStyle='white';b.font='bold 26px sans-serif';b.fillText('시험 사진',46,120);
      return c.toDataURL('image/jpeg',.82);
    };
    const bed=sample(220,'#814c2b'), people=sample(220,'#176872');
    const open=()=>BO3D.jordanStory.button(G);
    const invalid=[{}, {bed}, {people}, {bed,people:''}, {bed,people:sample(222,'#989f99')},
      {bed:people.slice(0,-8),people}, {bed:bed+'w'.repeat(262145),people}];
    for (const item of invalid) { G.clue=item; if (open()) return false; }
    G.clue={bed,people};
    document.body.appendChild(open());
    return invalid.length;
  });
  assert.equal(passed,7);
  log('보조 시험',{invalid:passed,film:path.basename(movie)});
  return value=>{fixtureError=value;};
}

async function checks(page,setFault) {
  const button=name=>page.getByRole('dialog').getByRole('button',{name,exact:true});
  const video=page.locator('.js6 video');
  const launch=page.locator('.js6-open');
  const snap=async label=>page.screenshot({path:path.join(out,label+'.png'),timeout:30000});
  async function state() {
    return video.evaluate(v=>({paused:v.paused,t:v.currentTime,ended:v.ended,
      caption:document.querySelector('#js6-caption').innerText,rate:v.playbackRate,
      muted:v.muted,active:document.activeElement.innerText,notice:document.querySelector('.js6-notice').innerText,
      ...window.outputCheck()}));
  }
  async function measure(label,live) {
    await page.waitForTimeout(340);
    const s=await state();
    assert.equal(s.rms.length,1);
    log(label,s);
    if (live) assert(s.rms[0]>.00005);
    else assert(s.rms[0]<.00001);
    return s;
  }
  async function size(w,h) {
    await page.setViewportSize({width:w,height:h});
    const layout=await page.locator('.js6').evaluate(d=>{
      const r=d.getBoundingClientRect();
      const rects=[...d.querySelectorAll('button')].map(n=>{
        const b=n.getBoundingClientRect();
        return [b.x,b.y,b.width,b.height,document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===n];
      });
      return {rects,area:[r.width,r.height],overflow:[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]};
    });
    log('화면',{w,h,...layout});
    assert(layout.rects.every(([x,y,b,k,ok])=>ok && x>=0 && y>=0 && x+b<=w+1 && y+k<=h+1 && b>=44 && k>=44));
    assert(layout.overflow.every(x=>x<=1));
    await snap((journey?'현장':'시험')+'-'+w+'x'+h);
  }
  async function enter() {
    await launch.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.js6 video')?.readyState>=3);
    const s=await state();
    assert(s.paused && s.t===0 && s.active==='재생' && s.rate===1 && s.muted);
    const pics=await page.locator('.js6-pair img').evaluateAll(list=>list.map(n=>[n.naturalWidth,n.naturalHeight]));
    assert.deepEqual(pics,[[220,220],[220,220]]);
  }
  async function closed() {
    await page.locator('.js6').waitFor({state:'detached'});
    assert(await launch.evaluate(n=>document.activeElement===n));
    assert.equal(await page.locator('.js6 video').count(),0);
  }
  await enter();
  await page.waitForTimeout(400);
  assert.equal((await state()).t,0);
  if (!journey) await size(320,568);
  await page.locator('.js6-pair button').last().tap();
  await page.waitForFunction(()=>!document.querySelector('.js6 video').seeking);
  assert((await state()).paused && (await state()).t===5.625);
  await size(568,320);
  assert.match((await state()).caption,/앞줄/);
  if (!journey) await size(1280,720);
  await page.locator('.js6-pair button').first().tap();
  await page.waitForFunction(()=>!document.querySelector('.js6 video').seeking);
  assert.match((await state()).caption,/강바닥/);
  await size(view.width,view.height);
  await button('다시 보기').tap();
  const wind=await measure('바람 재생',true);
  assert(wind.t<3.5 && !wind.paused);
  await button('일시정지').tap();
  const pause=await measure('멈춤',false);
  await page.waitForTimeout(250);
  assert.equal((await state()).t,pause.t);
  await button('이어 보기').tap();
  await button('소리 끄기').tap();
  await measure('재생 중 무음',false);
  await button('소리 켜기').tap();
  await page.waitForFunction(()=>document.querySelector('.js6 video').currentTime>4.15);
  const walk=await measure('걷는 장면',true);
  assert.match(walk.caption,/앞줄/);
  assert(walk.steps.length>0 && walk.steps.every(t=>t>=3.5));
  await page.waitForFunction(()=>document.querySelector('.js6 video').ended);
  const end=await measure('끝',false);
  assert(end.paused && end.t===8 && end.rate===1);
  assert(end.steps.every(t=>t>=3.5 && t<8));
  assert(end.steps.every((t,i)=>!i || t-end.steps[i-1]>=.22));
  await button('다시 보기').tap();
  await page.waitForFunction(()=>document.querySelector('.js6 video').currentTime>.08);
  await button('건너뛰기').tap();
  await closed();
  if (!journey) {
    await enter();await button('재생').tap();
    // 합성 visibilitychange. 실제 기기 앱 전환과 구별한다.
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert((await measure('화면 가림 신호 후',false)).paused);
    await page.keyboard.press('Escape');await closed();
    await enter();await button('재생').tap();
    await page.evaluate(()=>window.fixtureGame.setMuted(true));
    await button('소리 켜기').waitFor();
    await measure('외부 음소거',false);
    await page.keyboard.press('Escape');await closed();
    await enter();
    await button('재생').press('Enter');
    assert(!(await measure('무음 재진입',false)).paused);
    await page.keyboard.press('Escape');await closed();
    setFault(true);
    await launch.press('Enter');
    await button('재시도').waitFor();
    await snap('시험-자산없음');
    await button('건너뛰기').tap();await closed();
    await launch.press('Enter');
    await button('재시도').waitFor(); setFault(false);
    await button('재시도').tap();
    await page.waitForFunction(()=>document.querySelector('.js6 video')?.currentTime>.05);
    await button('소리 켜기').tap();
    await measure('자산 복구',true);
    await page.keyboard.press('Escape');await closed();
  }
}

async function main() {
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  let page;
  try {
    page=await browser.newPage({viewport:view,isMobile:true,hasTouch:true,reducedMotion:'reduce',
      recordVideo:recording ? {dir:recording,size:view} : undefined});
    page.setDefaultTimeout(journey?90000:18000);
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    await page.addInitScript(meter);
    if (journey) await field(page);
    else await checks(page,await fixture(page));
    assert.deepEqual(errors,[]);
    console.log('통과');
  } finally {
    try {
      if (page && recording) {
        const capture=page.video();
        await page.close();
        log('브라우저 기록',{file:await capture.path()});
      }
    } finally { await browser.close(); }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});

// 3D 탐험판. 키보드와 실제 오른쪽 드래그로 걷고 돌며, 디버그 객체는 결과만 읽는다.
async function field(page) {
  const b=name=>page.getByRole('button',{name,exact:true});
  const snapshot=label=>page.screenshot({path:path.join(out,'현장-'+label+'.png'),timeout:45000});
  const state=()=>page.evaluate(()=>({
    ...BO3D.debug.state(),angle:BO3D.debug.view(),photos:BO3D.debug.clues(),
    quality:BO3D.debug.quality(),camera:BO3D.debug.camera().finite,
    size:[document.querySelector('canvas').width,document.querySelector('canvas').height]
  }));
  const record=()=>page.evaluate(()=>localStorage.getItem('bo3d.save.v1'));
  const url=new URL(journey);url.searchParams.set('q','low');
  async function walk(key,axis,bound,sign) {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(([axis,bound,sign])=>sign*(BO3D.debug.state()[axis]-bound)>=0,[axis,bound,sign],{timeout:180000});
    }finally{await page.keyboard.up(key);}
  }
  async function turn(to) {
    const start=(await state()).angle;
    const dx=Math.round((start-to)/.008);
    const x=dx>0?211:370;
    await page.mouse.move(x,330);
    await page.mouse.down();await page.mouse.move(x+dx,330,{steps:3});await page.mouse.up();
    assert(Math.abs((await state()).angle-to)<.02);
  }
  async function capture(id,x,z) {
    const s=await state();
    const a=Math.atan2(x-s.x,z-s.z);
    await turn(a<0?2*Math.PI+a:a);
    await page.waitForFunction(id=>BO3D.debug.jordanShots().some(r=>r.id===id && r.ok),id,{timeout:85000});
    log('셔터 앞 '+id,await state());
    await page.locator('.cam3').tap();
    await page.waitForFunction(id=>BO3D.debug.clues().includes(id),id);
    await snapshot('촬영-'+id);
    await page.locator('.dex3').tap();
  }
  try {
    await page.goto(url.href);
    await page.locator('.tier').nth(2).tap();
    await b('탐험 시작').tap();
    await b('여호수아').tap();
    await b('둘러보자').tap();
    await page.locator('.cam3').waitFor();
    log('여호수아 첫 화면',await state());
    await walk('w','z',12,-1);await walk('d','x',8.65,1);
    await capture('bed',58,-6);
    await b('닫기').waitFor();
    assert.equal(await page.locator('.js6-open').count(),0);
    await b('닫기').tap(); await turn(Math.PI);
    await walk('a','x',-19.75,-1);
    await capture('people',-44.5,-7);
    await page.locator('.js6-open').waitFor();
    const before=await record(), footing=await state();
    const saved=JSON.parse(before);
    assert.equal(saved.tier,'t3');
    assert(saved.clues.bed && saved.clues.people);
    assert.notEqual(saved.clues.bed,saved.clues.people);
    await snapshot('두장');
    await checks(page);
    const after=await record(), moved=await state();
    assert.deepEqual(JSON.parse(after),saved);
    assert.deepEqual(footing,moved);
    log('탐험 복귀',moved);
    await b('닫기').tap();
    await page.locator('.cam3').waitFor();
    await page.reload();
    await b('이어서 탐험하기').tap();
    await page.locator('.dex3').tap();
    await page.locator('.js6-open').tap();
    await page.waitForFunction(()=>document.querySelector('.js6 video')?.readyState>=3);
    const same=await page.locator('.js6-pair img').evaluateAll(list=>list.map(n=>n.src));
    assert.deepEqual(same,[saved.clues.bed,saved.clues.people]);
    await snapshot('재입장');
    await page.keyboard.press('Escape');
    await b('닫기').tap();
    await page.locator('.cam3').waitFor();
    log('이어 하기',await state());
  } catch(e) {
    console.error((await page.locator('body').innerText()).slice(0,700));
    await snapshot('오류');
    throw e;
  }
}
