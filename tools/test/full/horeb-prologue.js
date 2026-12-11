// 05. 손가락으로 같은 호렙을 걸어 직접 찍은 양 떼가 말씀·가족 카드로 이어지는지 확인한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin,proxy} = require('../game-server');
const out = path.resolve(process.argv[2] || 'dist/check/horeb-prologue');
const key = 'bo_horeb_prologue_v1';
const verse = '하나님이 가라사대 내가 정녕 너와 함께 있으리라 네가 백성을 애굽에서 인도하여 낸 후에 너희가 이 산에서 하나님을 섬기리니 이것이 내가 너를 보낸 증거니라';
const button = (p,name)=>p.getByRole('button',{name,exact:true});
const saved = p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);

async function play(browser,origin) {
  const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  const cdp = await p.context().newCDPSession(p);
  async function touch(type,x,y) {
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  }
  try {
    await p.goto(origin+'/preview.html#home');
    await p.evaluate(()=>localStorage.setItem('bo3d.save.v1','{"existing":"이전 호렙 여행"}'));
    await p.locator('#title-more > summary').tap(); // 2차-02: 처음 화면의 다른 입구는 '다른 탐험' 접기 안에 있다.
    await button(p,'프롤로그 · 휴와 호렙 첫 탐사').tap();
    await p.waitForURL('**/preview3d.html?mission=prologue');
    const start = Date.now();
    await button(p,'8~10세').tap();
    const camera = button(p,'사진 찍기');
    await camera.tap();
    await p.getByText(/너무 멀어서 사진에 담기지 않았어요/).waitFor();
    await button(p,'샤론의 가방').tap();
    await button(p,'담던 풍경으로 돌아가기').tap();
    await p.screenshot({path:path.join(out,'양떼로_걷기.png')});
    // 오른쪽 화면을 밀어 양 떼를 시야 밖으로 보냈다가 같은 폭만큼 되돌린다.
    await touch('touchStart',360,400); await touch('touchMove',50,400); await touch('touchEnd');
    await p.waitForTimeout(900);
    await camera.tap(); await p.getByText(/오른쪽 화면을 밀어 움직이는 무리/).waitFor();
    await touch('touchStart',80,320); await touch('touchMove',390,320); await touch('touchEnd');
    // 이동은 왼손 엄지로 직접 한다. 상태는 도착 여부를 읽을 때만 사용한다.
    await touch('touchStart',80,650); await touch('touchMove',80,573);
    await p.waitForFunction(()=>BO3D.debug.state().z<24,null,{timeout:60000});
    await touch('touchEnd');
    await camera.tap();
    const target = button(p,'사진에서 동물 찾기');
    await target.waitFor(); const first = await saved(p);
    assert(first.photo && first.marks.length>0); const firstPhotoTime = Date.now()-start;
    await p.reload();await button(p,'이어서 탐험하기').tap();
    assert.equal(await target.locator('img').getAttribute('src'),first.photo);
    await target.scrollIntoViewIfNeeded();
    const box=await target.boundingBox(), hit=first.marks.reduce((a,b)=>a[2]>b[2]?a:b);
    await target.tap({position:{x:box.width*hit[0]/1000,y:box.height*hit[1]/1000}});
    await button(p,'산기슭에서 무슨 일이 있었을까?').tap();
    await p.locator('.awe-on').waitFor();
    await p.setViewportSize({width:740,height:360});
    await button(p,'출 3:12 말씀 인장').waitFor({timeout:110000});
    await button(p,'출 3:12 말씀 인장').tap();assert.equal(await p.locator('blockquote').innerText(),verse);
    await button(p,'두루마리 닫기').tap();await button(p,'내 사진을 가족 카드에 담기').tap();
    const final=await saved(p);assert.equal(final.photo,first.photo);
    assert.deepEqual(final.reward,{part:'horeb',entry:'horeb-flock'});
    assert(Date.now()-start<300000);
    await p.setViewportSize({width:320,height:568});await p.reload();
    await button(p,'내 가족 카드 열기').tap();
    assert.equal(await p.locator('.prologue-photo').getAttribute('src'),first.photo);
    const question = p.getByText('하나님은 모세에게 어떤 약속을 주셨나요?',{exact:true});
    await question.waitFor();
    await p.locator('.prologue-sheet .sheet').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    const questionBox = await question.boundingBox();
    const controls = await p.locator('.prologue-sheet .sheet-foot').boundingBox();
    assert(questionBox.y >= 0 && questionBox.y + questionBox.height <= controls.y);
    await p.screenshot({path:path.join(out,'휴의_가족카드.png')});
    assert.equal(await p.evaluate(()=>localStorage.getItem('bo3d.save.v1')),'{"existing":"이전 호렙 여행"}');
    await button(p,'첫째 재앙으로').tap();await p.waitForURL('**/goshen.html?mission=riverbank');await button(p,'8~10세').waitFor();
    assert.deepEqual(errors,[]);
    console.log('첫 촬영까지',Math.round(firstPhotoTime/1000),'초 · 시작~가족 카드 확인',Math.round((Date.now()-start)/1000),'초');
  } finally {await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try {await play(b,await gameOrigin(b));console.log('호렙 첫 탐사 · 두 방향 조작·말씀·가족 카드 · no errors');}
  finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
