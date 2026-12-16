// Complete the sixth plague using the controls a mobile player has on screen.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests} = require('../game-server');
const output=path.resolve(process.argv[2] || 'dist/check/kiln-lookout');
const file=path.resolve(process.argv[3] || 'dist/kiln-lookout.html');
const ages=['8~10세','11~13세','14~19세'];
const sites={camp:[-1,2.2],bench:[-4.6,.1],high:[-3.3,-3],lookout:[3.9,-1.9],yard:[-.15,-3.12]};
const exactQuestion='모세가 하늘 높이 날려 보낸 것은 무엇일까요? 그림에서 찾아봐요.';
const expectedFilm='81bcf42c43625e34a967d77d181d3ce05c8de00f51c9a55692ba0686753008b3';
const familyReplayFilm='ce20860ed3be3a7ee2a94ecbbd24a8bc268e74c7aee2d87cb940a11ff12c4c83';
const familyQuestion = '술객들은 무엇 때문에 모세 앞에 서지 못했나요?';
const ending = '바로의 마음을 굳게 하신 분은 여호와셨어요.';
const reason = '요술사들도 종기 때문에 모세 앞에 설 수 없었어요.';
const parentQuestions = [
  '모세가 하늘 높이 날려 보낸 것은 무엇이었니?',
  '요술사들은 왜 모세 앞에 서지 못했니?',
  '셋째 재앙 때와 이번에 요술사들의 모습은 어떻게 달랐니?'
];

async function assertYardPhoto(page, photo, viewfinder) {
  assert.match(photo, /^data:image\/jpeg;base64,/, '촬영 버튼으로 만든 JPEG이어야 함');
  const image = await page.evaluate(async ([src, screen]) => {
    async function sample(url) {
      const shot = new Image();
      shot.src = url;
      await shot.decode();
      const preview = document.createElement('canvas');
      preview.width = 24;
      preview.height = 14;
      const ctx = preview.getContext('2d');
      // Exclude the viewfinder border and compare the same part of the two images.
      ctx.drawImage(shot,shot.width*.12,shot.height*.12,shot.width*.76,shot.height*.76,0,0,24,14);
      return {width:shot.width,height:shot.height,pixels:ctx.getImageData(0,0,24,14).data};
    }
    const {width,height,pixels} = await sample(src);
    const visible = await sample(screen);
    const colors = new Set();
    let difference = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      colors.add([pixels[i], pixels[i + 1], pixels[i + 2]].join(','));
      for (let channel = 0; channel < 3; channel++) {
        difference += Math.abs(pixels[i + channel] - visible.pixels[i + channel]);
      }
    }
    return {width,height,colors:colors.size,error:difference/(24*14*3)};
  }, [photo, 'data:image/png;base64,' + viewfinder.toString('base64')]);
  assert.deepEqual([image.width,image.height],[360,210]);
  assert(image.colors > 20 && image.error < 30,
    '저장된 뜰 사진과 플레이어가 본 관측틀이 같아야 함 ' + JSON.stringify(image));
}

async function showsPhoto(panel, photo) {
  assert(await panel.locator('img:visible').evaluateAll((images, expected) =>
    images.some(image => image.src === expected), photo), '플레이 중 찍은 사진이 다시 보여야 함');
}

async function entireRecordFrame(panel) {
  const photos = panel.locator('.kiln-record-photo img, .kiln-record-linked img');
  assert(await photos.count() > 0);
  assert(await photos.evaluateAll(images => images.every(image =>
    getComputedStyle(image).objectFit === 'contain')), '뜰에서 맞춘 사진 구도가 수첩에서 잘리면 안 됨');
}

async function connectRecord(panel, record, destination) {
  await panel.locator('[data-kiln-record="' + record + '"]').tap();
  await panel.locator('[data-kiln-target="' + destination + '"]').tap();
}

async function dragToPhoto(panel, cdp, id) {
  const chip = panel.locator('[data-kiln-record="' + id + '"]');
  const target = panel.locator('[data-kiln-target="' + id + '"]');
  await chip.scrollIntoViewIfNeeded();
  const middle = async control => {
    const rect = await control.boundingBox();
    return {x:rect.x + rect.width / 2,y:rect.y + rect.height / 2};
  };
  const from = await middle(chip), to = await middle(target);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  try {
    for (let step = 1; step <= 12; step++) {
      const point = {x:from.x+(to.x-from.x)*step/12,y:from.y+(to.y-from.y)*step/12};
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
    }
  } finally {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
}

async function compareRecords(panel, step, save, restore, goal) {
  await goal(step);
  const order = () => panel.locator('[data-kiln-record]').evaluateAll(items =>
    items.map(item => item.dataset.kilnRecord));
  const displayed = await order();
  assert.deepEqual(displayed,step === 'match' ? ['sixth','third'] : ['third','sixth']);
  assert.deepEqual(await panel.locator('[data-kiln-target]').evaluateAll(items =>
    items.map(item => item.dataset.kilnTarget)), ['third','sixth']);
  await connectRecord(panel, 'third', 'sixth');
  assert.match(await panel.innerText(), /두 기록의 자리가 바뀌었어요/);
  assert.deepEqual((await save()).slots[step] || [], []);
  await connectRecord(panel, 'sixth', 'sixth');
  assert.deepEqual((await save()).slots[step], ['sixth']);
  await restore(step);
  assert.deepEqual((await save()).slots[step], ['sixth']);
  assert.deepEqual(await order(), displayed, '다시 열었을 때 말씀 카드의 자리가 유지되어야 함');
  assert(await panel.locator('[data-kiln-target="sixth"]').isDisabled());
  await connectRecord(panel, 'third', 'third');
}

async function moveYardFrame(page, cdp) {
  const box = await page.locator('#kilnYardFrame').boundingBox();
  assert(box, '뜰 관측틀이 화면에 보여야 함');
  const start = {x:box.x + box.width * .72, y:box.y + box.height * .29};
  await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[start]});
  try {
    for (let move = 1; move <= 12; move++) {
      const point = {x:start.x - box.width * .42 * move / 12,y:start.y + box.height * .32 * move / 12};
      await cdp.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[point]});
    }
  } finally {
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
  }
}

async function parentCard(page, age, photo) {
  await page.locator('#kilnAdult').tap();
  const card = page.locator('#kilnReport');
  await card.waitFor();
  await card.locator('[data-report-age="' + ((age + 1) % 3) + '"]').tap();
  assert.match(await card.innerText(), /부속\s*0\/1.*도감\s*0\/1/);
  await card.locator('[data-report-age="' + age + '"]').tap();
  const copy = await card.innerText();
  assert.match(copy, /부속\s*1\/1.*도감\s*1\/1/);
  assert(copy.includes(parentQuestions[age]));
  assert(copy.includes('바로는 모세와 아론의 말을 받아들이지 않았습니다.'));
  await showsPhoto(card, photo);
  await card.locator('#kilnReportClose').tap();
}

async function legacyCheckpoints(browser) {
  const context = await browser.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true,offline:true});
  try {
    const page = await openOfflineBundle(context, file);
    const key = 'onyou.kiln-lookout.v1.0';
    const select = () => page.locator('#kilnStart').tap();
    await page.locator('[data-age="0"]').tap();
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({step:'end',strapped:true})), key);
    await select();
    await page.locator('#kilnField[data-step="worker"]').waitFor();
    const migrated = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    assert.equal(migrated.strapped, true);
    assert.equal(migrated.completed, false);
    assert.equal(migrated.photo, null);
    await page.reload();
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({step:'family',completed:true})), key);
    await select();
    const family = page.locator('#kilnPanel:visible');
    assert((await family.innerText()).includes(familyQuestion));
    assert.match(await family.innerText(), /대표 관찰 그림/);
    await family.locator('img').first().evaluate(image => image.decode());
    await family.getByRole('button',{name:'왕궁 이야기 다시 보기'}).tap();
    const video = family.locator('video');
    await video.waitFor();
    await page.waitForFunction(() => document.querySelector('#kilnPanel video')?.readyState >= 1);
    const replay = await video.evaluate(async scene => {
      const data = await (await fetch(scene.currentSrc)).arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', data);
      return {duration:scene.duration,sha:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')};
    });
    assert.equal(replay.sha,familyReplayFilm);
    assert(replay.duration > 42 && replay.duration < 43);
    await family.locator('[data-kiln-next]').tap();
    assert((await family.innerText()).includes(familyQuestion));
  } finally {
    await context.close();
  }
}

async function savedDustAndOptionalBonus(browser, finished) {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true});
  try {
    const page = await openOfflineBundle(context, file);
    const storage = 'onyou.kiln-lookout.v1.2';
    // This fixture represents an existing 08 photo. It must take precedence over the default illustration.
    const oldPhoto = 'data:image/jpeg;base64,' + (await fs.readFile(path.join(__dirname,
      '../../../web/assets/palace-watch/dust-ground.jpg'))).toString('base64');
    const beforeMatch = {...finished,step:'match',completed:false,bonus:false,stamped:false,slots:{}};
    await page.evaluate(([key,state,dust]) => {
      localStorage.setItem(key,JSON.stringify(state));
      localStorage.setItem('onyou.dust-yard.v1.2',JSON.stringify({completed:true,photo:dust}));
    },[storage,beforeMatch,oldPhoto]);
    await page.locator('[data-age="2"]').tap();
    await page.locator('#kilnStart').tap();
    const panel = page.locator('#kilnPanel');
    await showsPhoto(panel,oldPhoto);
    await showsPhoto(panel,finished.photo);
    assert.doesNotMatch(await panel.innerText(), /대표 관찰 그림/);
    await connectRecord(panel,'third','third');
    await connectRecord(panel,'sixth','sixth');
    await panel.locator('[data-kiln-next]').tap();
    await panel.getByRole('button',{name:/건너뛰/}).tap();
    await page.locator('#kilnField[data-step="reward"]').waitFor();
    const result = await page.evaluate(key => JSON.parse(localStorage.getItem(key)),storage);
    assert.equal(result.completed,true);
    assert.equal(result.bonus,false);
    assert.match(await panel.innerText(), /부속 조각 1개 · 도감 기록 1개/);
  } finally {
    await context.close();
  }
}

async function walk(page, cdp, site, point = null) {
  const [x,z]=point || sites[site];
  const field = page.locator('#kilnField');
  const box = await page.locator('#kilnStick').boundingBox();
  assert(box, '이동 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [center]);
  let state;
  try {
    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (point ? distance<0.25 : state.near===site && distance<0.65) {
        await send('touchMove',[center]);
        return;
      }
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + site + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

async function crossPath(page,cdp){
  const x=Number(await page.locator('#kilnField').getAttribute('data-x'));
  if(x<-2.65)await walk(page,cdp,'천막 바깥길',[-3.7,2.2]);
  await walk(page,cdp,'camp');
  for(const point of [[1.2,1.71],[2.53,.76],[3.36,-.83]]){
    await walk(page,cdp,'좁은 길',point);
  }
}

async function useObservation(page, cdp, drag=false){
  const panel=page.locator('#kilnPanel');
  await panel.locator('.kiln-lens-frame').waitFor();
  const frame=await panel.locator('.kiln-lens-frame').boundingBox();
  const xy=(u,v)=>({x:frame.x+frame.width*u,y:frame.y+frame.height*v});
  const wrong=xy(.18,.21),ash=xy(.73,.83);
  await page.touchscreen.tap(wrong.x,wrong.y);
  assert(await panel.locator('.kiln-lens-frame').isVisible());
  assert.equal(await panel.locator('[data-kiln-photo]:visible').count(),0);
  if(!drag){await page.touchscreen.tap(ash.x,ash.y);return;}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[wrong]});
  try{
    for(let i=1;i<=14;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:wrong.x+(ash.x-wrong.x)*i/14,y:wrong.y+(ash.y-wrong.y)*i/14}]});
    }
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  // The drop itself must work on touch screens which suppress click after dragging.
  await panel.locator('[data-kiln-photo]').first().waitFor({timeout:3000});
}

async function dragBuckle(cdp,buckle,strap){
  const b=await buckle.boundingBox(),track=await strap.boundingBox();
  const from={x:b.x+b.width/2,y:b.y+b.height/2};
  const endX=track.x+track.width-b.width/2-1;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  try{
    for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
      x:from.x+(endX-from.x)*i/12,y:from.y}]});
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
}

async function verifyFilm(page){
  const v=page.locator('#kilnField video:visible');
  await v.waitFor();
  await page.waitForFunction(()=>document.querySelector('#kilnField video')?.readyState>=2);
  const info=await v.evaluate(async el=>{
    const bytes=await (await fetch(el.currentSrc)).arrayBuffer();
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return {sha:Array.from(digest,n=>n.toString(16).padStart(2,'0')).join(''),duration:el.duration,
      muted:el.muted,subtitles:el.textTracks.length};
  });
  // The original has only one H.264 video stream. Its binary digest also covers the encoded frames.
  assert.deepEqual(info,{sha:expectedFilm,duration:6,muted:true,subtitles:0});
}

async function play(browser,age,viewport){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,offline:true});
  const otherRequests=watchOfflineRequests(context),errors=[];
  context.on('weberror',e=>errors.push(e.error().message));
  const p=await openOfflineBundle(context,file),cdp=await context.newCDPSession(p);
  p.setDefaultTimeout(30000);
  const field=p.locator('#kilnField'),panel=p.locator('#kilnPanel');
  const tap=id=>p.locator('#'+id).tap(),next=()=>panel.locator('[data-kiln-next]').tap();
  const goal=s=>p.waitForFunction(v=>document.querySelector('#kilnField').dataset.step===v,s);
  const save=()=>p.evaluate(i=>JSON.parse(localStorage.getItem('onyou.kiln-lookout.v1.'+i)),age);
  const shot=name=>p.screenshot({path:path.join(output,name+'.jpg'),quality:88});
  const approach=async site=>{
    await walk(p,cdp,site);
    // Release the stick and let the next frame update the action for this position.
    await p.evaluate(() => new Promise(requestAnimationFrame));
    if (await field.getAttribute('data-near') !== site) await walk(p,cdp,site);
    await tap('kilnAct');
  };
  const restore=async step=>{await p.reload();await tap('kilnStart');await goal(step);};
  const oldKey='onyou.two-pastures.v1.'+age;
  const oldValue=JSON.stringify({step:'family',completed:true,started:true,bonus:age===2,photos:{}});
  const hiddenAnswer=async()=>{
    assert.doesNotMatch(await field.innerText(),/모세가 날린 것은 화덕의 재였어요|여호와께서 명령하신 대로 모세가|두 손에 채워 가지고/);
    assert.equal(await field.locator('[data-kiln-photo]:visible').count(),0);
  };
  try{
    await p.locator('[data-age="'+age+'"]').tap();
    await p.evaluate(([k,v])=>localStorage.setItem(k,v),[oldKey,oldValue]);
    await tap('kilnStart');await goal('intro');await hiddenAnswer();
    assert.match(await panel.innerText(),age===0?/경계 쪽 거점에서 애굽 작업장이 내려다보여요/ : /경계 쪽 거점에서 애굽 작업장 바깥을 살펴봐요/);
    await next();await goal('camp');
    await tap('kilnBag');await hiddenAnswer();await p.keyboard.press('Escape');
    await approach('camp');await next();await goal('lookout');
    assert((await save()).camp);
    if(age!==2){
      await walk(p,cdp,'천막 바깥길',[-3.7,2.2]);
      await approach('bench');
      if(age===0)await dragBuckle(cdp,panel.locator('.kiln-buckle'),panel.locator('.kiln-strap'));
      else await panel.locator('[data-kiln-tighten]').tap();
      assert.equal((await save()).strapped,true);
      await next();
    }
    if(age===0){
      await approach('high');await next();
      assert.equal((await save()).high,true);
      await restore('lookout');
      assert.equal((await save()).strapped,true);
      // Return around the camp's rock, which sits on the direct line from the high overlook.
      for(const point of [[-3.65,-1.45],[-3.58,.65]])await walk(p,cdp,'거점 샛길',point);
    }
    await hiddenAnswer();
    if(age===1)await p.setViewportSize({width:viewport.height,height:viewport.width});
    const observedNote=await p.locator('#kilnNote').evaluateHandle(el=>{
      const sample={wobbled:false};
      const observer=new MutationObserver(()=>{if(el.textContent.includes('가방이 흔들려요'))sample.wobbled=true;});
      observer.observe(el,{childList:true,subtree:true,characterData:true});
      return {sample,observer};
    });
    await crossPath(p,cdp);await approach('lookout');await goal('film');
    const wobbled=await observedNote.evaluate(({sample,observer})=>{observer.disconnect();return sample.wobbled;});
    assert.equal(wobbled,age===2,'바위 사이에서 고정띠를 매지 않은 탐험대만 가방 흔들림을 경험');
    await verifyFilm(p);
    if(age===1)await p.setViewportSize(viewport);
    // One full natural ending, others exercise the accessible skip control.
    if(age===0){
      await p.waitForFunction(()=>document.querySelector('#kilnField video')?.ended===true);
      assert.equal(await field.getAttribute('data-step'),'film','재생이 끝나도 직접 넘길 때까지 관찰을 계속한다');
      await shot('06-영상끝');
      await tap('kilnFilmRestart');
      await p.waitForFunction(()=>document.querySelector('#kilnField video')?.currentTime>.1);
      await tap('kilnFilmToggle');
      assert(await panel.locator('video').evaluate(v=>v.paused&&!v.ended));
    }
    await next();
    await goal('after');
    assert.doesNotMatch(await field.innerText(),/모세가 날린 것은 화덕의 재였어요/);
    if(age===2)await shot('01-작업장전망');
    await p.waitForFunction(()=>!document.querySelector('#kilnAct').disabled,null,{timeout:60000});
    await tap('kilnAct');
    await panel.locator('.kiln-lens-frame').waitFor();
    if(age===2)await shot('02-재더미관측틀');
    if(age===1){
      await panel.getByRole('button',{name:'바닥으로 조준'}).tap();
      assert.equal(await panel.locator('[data-kiln-photo]').count(),0);
      await panel.getByRole('button',{name:'이 자리 기록'}).tap();
    }else await useObservation(p,cdp,age===2);
    await goal('photos');
    const initialPrompt = await panel.innerText();
    assert(initialPrompt.includes(exactQuestion));
    assert.doesNotMatch(initialPrompt,/개구리는 둘째 재앙|지팡이는 첫째 재앙/);
    assert(!(await save()).answer, '관측틀에서 놓은 손이 사진을 고르면 안 됨');
    const cards=panel.locator('[data-kiln-photo]');
    assert.equal(await cards.count(),3);
    const originalOrder=await cards.evaluateAll(els=>els.map(b=>b.dataset.kilnPhoto));
    const choices=[...originalOrder].sort();
    assert.deepEqual(choices,['ash','frog','staff']);
    const seenPictures=[];
    for(const name of choices){
      const graphic=panel.locator('[data-kiln-photo="'+name+'"] img');
      seenPictures.push(await graphic.evaluate(async im=>{
        await im.decode();
        if(im.naturalWidth<64||im.naturalHeight<40)throw Error('그림 해상도가 부족합니다.');
        const c=document.createElement('canvas');c.width=16;c.height=10;
        const g=c.getContext('2d');g.drawImage(im,0,0,16,10);
        return Array.from(g.getImageData(0,0,16,10).data).join(',');
      }));
    }
    assert.equal(new Set(seenPictures).size,3);
    if (age === 0 || age === 2) {
      await shot('02-그림고르기-' + age);
      const compact = age === 0 ? {width:320,height:568} : {width:480,height:265};
      await p.setViewportSize(compact);
      const visibleControls = panel.locator('button:visible');
      for (const control of await visibleControls.all()) {
        const bounds = await control.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.y >= 0 &&
          bounds.x + bounds.width <= compact.width + 1 &&
          bounds.y + bounds.height <= compact.height + 1,
        '작은 화면에서도 세 사진과 단서·재생 단추가 모두 보여야 함');
      }
      await shot('03-작은화면-' + compact.width);
      await p.setViewportSize(viewport);
    }
    for(const [id,re] of [['frog',/개구리는 둘째 재앙 때 물에서 올라왔어요/],
      ['staff',/지팡이는 첫째 재앙 때 강을 칠 때 들었어요/]]){
      await panel.locator('[data-kiln-photo="'+id+'"]').tap();
      assert.match(await panel.innerText(),re);
      assert(!(await save()).answer);
    }
    await restore('photos');
    assert.deepEqual(await cards.evaluateAll(els=>els.map(b=>b.dataset.kilnPhoto)),originalOrder);
    await panel.locator('[data-kiln-photo="ash"]').tap();await goal('found');
    assert.match(await panel.innerText(),age===0?/모세가 날린 것은 화덕의 재였어요/ : /풀무의 재/);
    if(age===0)assert.match(await panel.innerText(),/사람과 짐승에게 아픈 종기가 생겼어요/);
    assert((await save()).answer);
    await restore('found');await next();await goal('worker');
    assert.doesNotMatch(await field.innerText(), /독종으로 인하여|술객들이 자기 술법으로/);
    assert.equal(await field.locator('video:visible').count(), 0);
    await p.locator('#kilnAct:enabled').tap();
    await goal('yard');
    await approach('yard');
    await goal('yardPhoto');
    const shutter = p.locator('#kilnShutter');
    assert(!(await save()).photo);
    if (await shutter.isEnabled()) await shutter.tap();
    assert.equal((await save()).step, 'yardPhoto', '구도가 빗나가면 사진이 남지 않아야 함');
    if (age === 0) await restore('yardPhoto');
    if (age === 1) await moveYardFrame(p, cdp);
    else await tap('kilnYardCenter');
    await p.locator('#kilnYardFrame[data-ready="true"]').waitFor();
    const viewfinder = await p.locator('#kilnYardFrame').screenshot();
    if (age === 2) await shot('04-뜰-촬영직전');
    await shutter.tap();
    await goal(['ending','link','match'][age]);
    const photo = (await save()).photo;
    await assertYardPhoto(p, photo, viewfinder);
    assert.equal((await save()).completed, false);

    if (age === 1) {
      await showsPhoto(panel, photo);
      await entireRecordFrame(panel);
      await connectRecord(panel, 'third', 'sixth');
      assert.match(await panel.innerText(), /이 말씀은 셋째 재앙 때 요술사들이 한 일이에요/);
      assert.equal((await save()).stamped, false);
      await restore('link');
      await dragToPhoto(panel, cdp, 'sixth');
      await goal('linked');
      assert((await panel.innerText()).includes(reason));
      await entireRecordFrame(panel);
      assert.equal((await save()).stamped, true);
      await next();
    }
    if (age === 2) {
      await showsPhoto(panel, photo);
      await entireRecordFrame(panel);
      assert.match(await panel.innerText(), /대표 관찰 그림/);
      assert.doesNotMatch(await panel.innerText(), /바로의 마음을 굳게 하신 분은/);
      await compareRecords(panel, 'match', save, restore, goal);
    }
    await goal('ending');
    assert((await panel.innerText()).includes(ending));
    await next();
    if (age === 2) {
      await compareRecords(panel, 'bonus', save, restore, goal);
      await goal('bonusResult');
      assert.match(await panel.innerText(), /여섯째 재앙 뒤에는 여호와께서 굳게 하셨다고/);
      await next();
    }
    await goal('reward');
    await showsPhoto(panel, photo);
    assert.match(await panel.innerText(), /부속 조각 1개 · 도감 기록 1개/);
    assert.equal((await save()).completed, true);
    assert.equal((await save()).bonus, age === 2);
    await restore('reward');
    assert.match(await panel.innerText(), /부속 조각 1개 · 도감 기록 1개/);
    await next();
    await goal('family');
    assert((await panel.innerText()).includes(familyQuestion));
    assert.match(await panel.innerText(),age === 0 ? /독종은 아프고 고약한 종기예요/ : /술객도 독종으로 인하여 모세 앞에 서지 못하니/);
    await showsPhoto(panel, photo);
    if (age === 1) {
      assert.match(await panel.locator('.kiln-record-seal').innerText(), /9:11/);
      await shot('05-9장11절-가족카드');
    }
    await next();
    await parentCard(p, age, photo);
    await tap('kilnStart');
    await goal('family');
    assert.equal((await save()).photo, photo);
    if (age === 1) {
      await panel.getByRole('button', {name:'뜰 사진 다시 찍기'}).tap();
      await goal('yardPhoto');
      await restore('yardPhoto');
      await tap('kilnYardCenter');
      await p.locator('#kilnYardFrame[data-ready="true"]').waitFor();
      await tap('kilnShutter');
      await goal('family');
      const replacement = await save();
      assert.equal(replacement.completed, true);
      assert.equal(replacement.stamped, true);
      await showsPhoto(panel, replacement.photo);
      await next();
      await parentCard(p, age, replacement.photo);
    }
    assert.equal((await save()).strapped,age!==2);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),oldKey),oldValue,'09 기록과 보상이 그대로여야 함');
    assert.deepEqual(errors,[]);assert.deepEqual(otherRequests,[]);
    console.log(ages[age],viewport.width+'×'+viewport.height,'거점·촬영·연령별 수첩·복원·보호자·가족 완료');
    return await save();
  }catch(e){await shot('실패-'+age).catch(()=>{});throw e;}finally{await context.close();}
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    const sizes = [{width:360,height:640},{width:390,height:844},{width:844,height:390}];
    let senior;
    for(const [age,viewport] of sizes.entries()) {
      const completed = await play(browser,age,viewport);
      if (age === 2) senior = completed;
    }
    await savedDustAndOptionalBonus(browser,senior);
    await legacyCheckpoints(browser);
    console.log('10 작업장 바깥 · 세 연령 완주 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
