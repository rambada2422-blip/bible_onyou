// Mission 09, second manuscript. Verify the two observations with real touch and the saved photographs.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy, watchOfflineRequests } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/quay-pastures');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const ages = ['8~10세','11~13세','14~19세'];
const ending = '바로가 보낸 사람들이 살펴보니, 이스라엘 백성의 가축은 한 마리도 죽지 않았어요. 그래도 바로의 마음은 굳은 그대로였고, 백성을 보내지 않았어요.';
const sites = {pulley:[-4.5,2],egypt:[-6.6,-1.55],israel:[6.1,-1.55],bench:[1.6,3.45],high:[0,-2.20],shepherd:[7.45,.15]};

async function walk(page, cdp, site) {
  const [x,z] = sites[site];
  const field = page.locator('#pastureField');
  const box = await page.locator('#pastureStick').boundingBox();
  assert(box, '이동 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const twoFrames=()=>page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  let state, pressed=false;
  try {
    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (state.near === site && distance < 0.65) {
        if(!pressed)return;
        // Check the settled position once the finger is lifted, before tapping the site action.
        await send('touchEnd',[]);
        pressed=false;
        await twoFrames();
        continue;
      }
      if(!pressed){
        await send('touchStart',[center]);
        pressed=true;
      }
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await twoFrames();
    }
    throw Error('이동 시간 초과: ' + site + ' ' + JSON.stringify(state));
  } finally {
    if(pressed)await send('touchEnd', []);
  }
}

async function moveMarker(cdp,token,destination) {
  const middle=async loc=>{
    const r=await loc.boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const a=await middle(token),b=await middle(destination);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
  try {
    for(let i=1;i<=10;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:a.x+(b.x-a.x)*i/10,y:a.y+(b.y-a.y)*i/10}]});
    }
  } finally {await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
}

async function checkFilm(panel) {
  const video = panel.locator('video');
  await video.waitFor();
  await panel.page().waitForFunction(() => document.querySelector('#pasturePanel video')?.readyState >= 2);
  const info = await video.evaluate(async v => {
    const bytes = await (await fetch(v.currentSrc)).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return {sha:Array.from(digest,n=>n.toString(16).padStart(2,'0')).join(''),
      src:v.dataset.filmFile, seconds:v.duration, muted:v.muted, captions:v.textTracks.length};
  });
  // This approved file has a single H.264 video stream. Palace/05 is prohibited even after completion.
  assert.deepEqual(info, {sha:'457cc32f484ebeeac43d5210e2b479eef3a8e54b7d69d864128998f61af4d53f',
    src:'videos/exodus-plagues/plague-05.mp4', seconds:6, muted:true, captions:0});
}

async function photoSignature(page,src) {
  return page.evaluate(async data => {
    const im = new Image(); im.src=data; await im.decode();
    const c=document.createElement('canvas'); c.width=28; c.height=16;
    const g=c.getContext('2d'); g.drawImage(im,0,0,c.width,c.height);
    const rgb=g.getImageData(0,0,c.width,c.height).data;
    return {w:im.naturalWidth,h:im.naturalHeight,
      colors:Array.from({length:c.width*c.height},(_,i)=>
        (rgb[4*i]>>4)*256+(rgb[4*i+1]>>4)*16+(rgb[4*i+2]>>4))};
  },src);
}

async function play(browser,age,viewport) {
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,offline:true});
  const hash=age===0?'#dust8':'#pasture9';
  const suffix='?tier='+['young','middle','older'][age]+'&sound=off'+hash;
  const errors=[],external=watchOfflineRequests(context);
  context.on('weberror',e=>errors.push(e.error().message));
  const p=await openOfflineBundle(context,file,suffix),cdp=await context.newCDPSession(p);
  p.setDefaultTimeout(30000);
  const field=p.locator('#pastureField'), panel=p.locator('#pasturePanel');
  const text=()=>field.innerText();
  const tap=id=>p.locator('#'+id).tap();
  const next=()=>panel.locator('[data-pasture-next]').tap();
  const stage=name=>p.waitForFunction(v=>document.querySelector('#pastureField').dataset.stage===v,name);
  const save=()=>p.evaluate(i=>JSON.parse(localStorage.getItem('onyou.two-pastures.v1.'+i)),age);
  const approach=async site=>{await walk(p,cdp,site);await tap('pastureAct');};
  const shot=name=>p.screenshot({path:path.join(output,name+'.jpg'),quality:88});
  const noAnswer=async()=>{
    assert.doesNotMatch(await text(),/이스라엘 자손이 기르던 가축은 한 마리도|여호와가 이스라엘의 생축과|바로가 보내어 본즉|그래도 바로의 마음은 굳은 그대로였고|출 9:6([^0-9]|$)/);
    assert.equal(await field.locator('video:visible').count(),0);
  };
  // 손질-06: 부하가 클 때 다시 불러온 직후의 첫 누름이 문을 열지 못한 적이 있다 (부두 첫 화면 그대로, 30초 시간 초과).
  // 현장이 열리지 않았을 때만 다시 누른다 (최대 3번). 열렸는데 단계가 다르면 그대로 떨어진다.
  const reopened=async step=>{
    await p.reload();
    for(let i=0;;i++){
      await tap('pastureOpen');
      try{await field.waitFor({state:'visible',timeout:10000});break;}
      catch(e){if(i>=2)throw e;console.log('reopen: 현장이 열리지 않아 다시 누름 '+(i+1));}
    }
    await stage(step);
  };
  try {
    assert.equal(new URL(p.url()).hash,hash);
    assert.equal(await p.locator('#age'+age).getAttribute('aria-pressed'),'true');
    if(age===0){
      // Historical chapter only. All M9 movement, observations and records below come from this playthrough.
      await p.evaluate(()=>localStorage.setItem('onyou.dust-yard.v1.0',JSON.stringify({
        started:true,completed:true,step:'family',wick:true,lamp:true})));
      await tap('dustOpen');
      // 셋째 재앙의 가족 카드는 넷째 재앙(고센 담길)으로 이어진다. 다섯째 재앙은 부두 첫 화면에서 연다.
      assert.equal((await p.locator('#goshenContinue').innerText()).trim(),'넷째 재앙 · 고센 담길로');
      assert.equal(await p.locator('#pastureContinue').count(),0,'셋째 재앙에서 넷째를 건너뛰는 단추가 없어야 함');
      await p.locator('#dustPanel [data-dust-next]').tap();await tap('pastureOpen');
    } else await tap('pastureOpen');
    await stage('intro');await noAnswer();
    assert.match(await text(),/두 목장이 보이는 언덕이에요/);
    await next();await stage('pulley');
    assert.equal(await field.getAttribute('data-renderer'),'3d');
    await tap('pastureQuest');await noAnswer();await p.keyboard.press('Escape');
    await tap('pastureBag');
    for(const clue of ['두 목장을 차례로 바라봐요','우리 안에 가축이 있는지 다시 봐요','빈 우리와 가축이 있는 우리를 견주어 봐요']){
      assert((await text()).includes(clue));await noAnswer();
      await panel.getByRole('button',{name:'다음 단서',exact:true}).tap();
    }
    if(age===0){
      await panel.getByRole('button',{name:'등불로 수첩 읽기'}).tap();
      assert.match(await text(),/밤에 읽는 수첩/);await noAnswer();await next();
    }else{
      assert.equal(await panel.getByRole('button',{name:'등불로 수첩 읽기'}).count(),0);
      await p.keyboard.press('Escape');
    }
    if(age===0){
      await approach('bench');assert.match(await text(),/물병 입구를 끈으로 단단히 묶었어요/);
      assert.equal((await save()).bottle,true);await next();
      await approach('high');await stage('high');await tap('pastureShutter');assert.match(await text(),/두 목장이 한눈에 보이는 높은 자리/);
      assert.equal((await save()).overlook,true);await next();
    }
    await approach('pulley');await stage('hoist');
    const hoist=panel.locator('[data-pasture-hoist]');
    // 손질-06: 부하가 큰 전체 점검에서는 '밝은 칸'이 한두 화면만 머물러, 손가락(CDP 터치)이 닿기 전에 지나가 40번 모두 빗나갔다
    // (12-11 총괄 전체 점검, 183줄). 시험 쪽에서 화면 넘김(requestAnimationFrame)을 잠깐 붙들어, 원하는 상태가 된 바로 그 화면에서
    // 진짜 터치가 닿게 한다. 게임 판정(손가락이 처음 닿은 화면의 상태)과 통과 조건은 그대로다. 손을 뗀 뒤 붙든 화면을 풀어 준다.
    const telemetry=await hoist.evaluateHandle(el=>{
      const sample={ready:null,want:null,hold:false,held:[]};
      const raf=window.requestAnimationFrame.bind(window);
      sample.raf=raf;
      window.requestAnimationFrame=cb=>raf(t=>{if(sample.hold)sample.held.push(cb);else cb(t);});
      sample.release=()=>{sample.want=null;sample.hold=false;for(const cb of sample.held.splice(0))window.requestAnimationFrame(cb);};
      new MutationObserver(()=>{if(sample.want!==null&&el.dataset.ready===sample.want)sample.hold=true;})
        .observe(el,{attributes:true,attributeFilter:['data-ready']});
      el.addEventListener('pointerdown',()=>{sample.ready=el.dataset.ready;},true);
      return sample;
    });
    const placeCrate=async ready=>{
      const want=String(ready);
      try{
        for(let i=0;i<40;i++){
          await hoist.scrollIntoViewIfNeeded();
          const rect=await hoist.boundingBox();
          const contact={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
          // 다음에 그 상태로 바뀌는 화면에서 붙든다. 이미 그 상태면 지금 화면에서 바로 붙든다.
          await telemetry.evaluate((sample,v)=>{sample.ready=null;sample.want=v;
            if(document.querySelector('[data-pasture-hoist]')?.dataset.ready===v)sample.hold=true;},want);
          await p.waitForFunction(s=>s.hold,telemetry,{polling:16});
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[contact]});
          const whenPressed=await telemetry.evaluate(sample=>sample.ready);
          if(whenPressed!==want){
            // 그래도 어긋나면 (붙들기 전에 화면이 넘어간 경우) 상자를 싣지 않고 손을 거둔 뒤 다시 한다.
            await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
            await telemetry.evaluate(sample=>sample.release());
            continue;
          }
          await telemetry.evaluate(sample=>sample.release());
          if(ready){
            // Release outside the bright window; judgement belongs to the frame where the finger first touched.
            await p.waitForFunction(()=>document.querySelector('[data-pasture-hoist]')?.dataset.ready!=='true');
          }
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          return;
        }
        throw Error('도르래 터치 첫 프레임을 기록하지 못했습니다.');
      }finally{await telemetry.evaluate(sample=>sample.release()).catch(()=>{});}
    };
    await placeCrate(false);await stage('hoist');
    assert.match(await panel.getByRole('status').innerText(),/다시 싣기/);
    await placeCrate(true);await stage('egypt');
    await telemetry.evaluate(sample=>{window.requestAnimationFrame=sample.raf;});
    if(age===2) await shot('01-언덕');
    const photographs={};
    const framed=p.locator('#pastureLens .pasture-frame');
    for(const site of ['egypt','israel']){
      if(site==='israel')await stage('israel');
      await approach(site);
      await stage(site==='egypt'?'lensEgypt':'lensIsrael');
      await noAnswer();
      assert.equal(await panel.locator('[data-pasture-pin]:visible').count(),0);
      if(age===1 && site==='egypt')await p.setViewportSize({width:viewport.height,height:viewport.width});
      if(age===2)await shot(site==='egypt'?'02-빈우리':'03-살아있는가축');
      const crop=await framed.boundingBox();
      assert(crop&&crop.width>100&&crop.height>70);
      const screen=await p.screenshot({clip:crop});
      const visible=await photoSignature(p,'data:image/png;base64,'+screen.toString('base64'));
      await tap('pastureShutter');
      photographs[site]=(await save()).photos[site];
      assert.match(photographs[site],/^data:image\/jpeg;base64,/);
      const sig=await photoSignature(p,photographs[site]);
      // Compare the saved JPEG to the real viewfinder crop, permitting the frame edges and moving animals.
      const delta=sig.colors.reduce((sum,n,i)=>{
        const v=visible.colors[i];
        return sum+Math.abs((n>>8)-(v>>8))+Math.abs((n>>4&15)-(v>>4&15))+Math.abs((n&15)-(v&15));
      },0)/(sig.colors.length*3);
      assert(delta<2,'촬영 직전 관측틀의 장면을 기록해야 함 ('+site+', '+delta.toFixed(2)+')');
      assert.deepEqual([sig.w,sig.h],[360,210]);assert(new Set(sig.colors).size>9);
      if(site==='egypt'){
        assert(!(await save()).marker && !(await save()).photos.israel);
        if(age===1){await reopened('israel');await p.setViewportSize(viewport);}
      }
    }
    const a=(await photoSignature(p,photographs.egypt)).colors,b=(await photoSignature(p,photographs.israel)).colors;
    assert(a.filter((n,i)=>n!==b[i]).length>a.length*.25,'두 현장을 같은 그림으로 저장하지 않아야 함');
    await stage('map');
    assert.equal((await save()).waterTrips,age===0?0:1);
    const pin=id=>panel.locator('[data-pasture-pin="'+id+'"]');
    if(age===2){
      // 2차-03: 14~19세는 사진 설명 없이 출 9:4를 읽고 이스라엘 자손의 목장을 고른다.
      assert.match(await text(),/여호와가 이스라엘의 생축과 애굽의 생축을 구별하리니/);
      assert.match(await text(),/이스라엘 자손의 목장에 표식을/);
      assert.doesNotMatch(await text(),/가축이 한 마리도 죽지 않은 목장|빈 여물통|풀을 뜯는|이스라엘 자손이 기르던 가축은 한 마리도|바로가 보내어 본즉|출 9:6([^0-9]|$)/);
      assert.equal(await field.locator('video:visible').count(),0);
    }else await noAnswer();
    for(const id of ['egypt','israel']){
      assert(await panel.locator('img').evaluateAll((ims,url)=>ims.some(im=>im.currentSrc===url||im.src===url),photographs[id]),'지도에 찍은 사진 '+id);
    }
    const mapSave=await save();
    const order=()=>panel.locator('[data-pasture-pin]').evaluateAll(pins=>pins
      .sort((a,b)=>a.getBoundingClientRect().x-b.getBoundingClientRect().x).map(n=>n.dataset.pasturePin));
    const firstOrder=await order();
    assert.equal(firstOrder[0],mapSave.leftPhoto);
    assert.deepEqual(new Set(firstOrder),new Set(['egypt','israel']));
    const mark=id=>age===1?moveMarker(cdp,panel.locator('.pasture-token'),pin(id)):pin(id).tap();
    await mark('egypt');
    assert.match(await text(),age===2?/9장 4절을 다시 읽어 봐요/:/우리[는가] 비어 있어요|이 목장의 우리는 비어 있어요/);
    assert(!(await save()).marker);
    if(age===1){
      await panel.getByRole('button',{name:'둘째 전망 다시 찍기'}).tap();
      await stage('israel');await approach('israel');await stage('lensIsrael');await tap('pastureShutter');await stage('map');
      assert.equal((await save()).photos.egypt,photographs.egypt);
      photographs.israel=(await save()).photos.israel;
      await photoSignature(p,photographs.israel);
      assert.deepEqual(await order(),firstOrder);
    }
    if(age===2)await shot('04-사진지도');
    await mark('israel');await stage('found');
    assert(await panel.locator('.pasture-sheep-mark').isVisible());
    if(age===0)assert.match(await text(),/이스라엘 자손이 기르던 가축은 한 마리도 죽지 않았어요/);
    await reopened('found');assert.deepEqual((await save()).photos,photographs);
    assert((await save()).marker);
    // 2차-03: 표식 카드에서 곧바로 현장으로 간다. 9:1–5 말씀과 9:6 장면은 '다시 보기'로 따로 본다.
    assert.doesNotMatch(await text(),/바로가 보내어 본즉|그래도 바로의 마음/);
    if(age>0)assert.match(await text(),/애굽의 모든 생축은 죽었으나/);
    await panel.getByRole('button',{name:'다시 보기',exact:true}).tap();
    assert.equal(await field.getAttribute('data-stage'),'found','다시 보기는 진행 단계를 바꾸지 않음');
    assert.doesNotMatch(await text(),/바로가 보내어 본즉|그래도 바로의 마음/);
    assert.match(await text(),age===0?/가축을 구별하겠다고 미리/ : /이스라엘 자손에 속한 것은 하나도 죽지 아니하리라/);
    await panel.getByRole('button',{name:'9:6 장면 보기',exact:true}).tap();await checkFilm(panel);
    if(age===0)assert.match(await text(),/들에 있던 애굽 사람들의 가축은 병으로 죽었어요/);
    await panel.locator('[data-frog-next]').tap();
    await p.locator('#pastureTitle').filter({hasText:'두 목장의 기록'}).waitFor();
    // 사진 뒤 넘김: 현장으로(1) → 계속(2).
    await next();await stage('witness');
    assert.doesNotMatch(await text(),/바로가 보내어 본즉|이스라엘 백성의 가축은|바로의 마음은 굳은/);
    assert(await p.locator('#pastureAct').isDisabled());
    await p.waitForFunction(()=>!document.querySelector('#pastureAct').disabled,null,{timeout:90000});
    if(age===2)await shot('05-사람이살피는목장');
    await tap('pastureAct');
    const card=id=>panel.locator('[data-pasture-fragment="'+id+'"]');
    if(age===1){
      await stage('shepherd');await approach('shepherd');assert.match(await text(),/목자가 자기 목장을 가리켜요/);
      assert.doesNotMatch(await text(),/바로가 보낸 사람들이 살펴보니/);await next();await stage('fact');
      assert.match(await text(),/목자가 가리킨 목장 사진/);
      const scroll=panel.locator('[data-pasture-scroll=fact]');
      assert.equal(await scroll.getAttribute('open'),null);
      await scroll.locator('summary').focus();await p.keyboard.press('Enter');
      await scroll.locator('blockquote').first().waitFor();
      assert.match(await scroll.innerText(),/바로가 보내어 본즉 이스라엘의 생축은/);
      await p.keyboard.press('Enter');
      await panel.getByRole('button',{name:'샤론의 단서'}).tap();
      assert.match(await text(),/목자가 가리킨 목장을 다시 봐요/);
      await card('frogs').tap();assert.match(await text(),/둘째 재앙 뒤 바로가 본 일/);
      await card('flies').tap();assert.match(await text(),/넷째 재앙 때 고센 땅의 일/);
      await card('fact').tap();await stage('checked');assert.match(await text(),/바로가 보낸 사람들이 살펴보니/);await next();
    }
    if(age===2){
      await stage('divide');assert(!(await text()).includes(ending));
      await panel.getByRole('button',{name:'샤론의 단서'}).tap();
      assert.match(await text(),/9장 7절을 다시 읽어 봐요/);
      await card('previous').tap();assert.match(await text(),/넷째 재앙 때의 일/);
      await card('decision').tap();assert.match(await text(),/두 조각의 자리가 바뀌었어요/);
      await card('fact').tap();await reopened('divide');assert(await card('fact').isDisabled());
      await card('decision').tap();
    }
    await stage('ending');assert((await text()).includes(ending));await next();
    if(age===2){
      await stage('bonus');await panel.locator('[data-pasture-bonus="5"]').tap();
      assert.match(await text(),/언제 일어날지를 정하신 말씀/);await panel.locator('[data-pasture-bonus="4"]').tap();
    }
    await stage('reward');assert.equal((await save()).completed,true);assert.equal((await save()).bonus,age===2);
    await next();await stage('family');
    assert(await panel.locator('.pasture-sheep-mark').isVisible());
    assert.match(await text(),/어느 백성의 가축이 한 마리도 죽지 않았나요/);
    assert(await panel.locator('img').evaluateAll((ims,u)=>ims.some(im=>im.src===u),photographs.israel));
    assert.match(await text(),age===0?/이스라엘 자손이 기르던 가축은 한 마리도 죽지 않았어요/ : /이스라엘 자손의 생축은 하나도 죽지 아니한지라/);
    if(age===0)await shot('06-가족카드');
    assert.equal(await panel.getByRole('button',{name:/결말 뒤 다시 보기/}).count(),0);
    if(age===2){
      await panel.getByRole('button',{name:'빈 우리 영상 다시 보기'}).tap();
      await checkFilm(panel);
      await panel.getByRole('button',{name:'장면 건너뛰기'}).tap();
    }
    assert.equal(await p.evaluate(()=>window.BO.plagueEvidenceFilm.replay(9,{completed:true})),null);
    await next();await field.waitFor({state:'hidden'});await reopened('family');await next();
    await tap('adult');const adult=p.locator('#panel');
    assert.match(await adult.innerText(),/들에 있던 애굽 사람들의 가축은 병으로 죽었습니다/);
    assert.match(await adult.innerText(),/다섯째 재앙 완료 · 부속 1\/1 · 도감 1\/1/);
    await adult.getByRole('button',{name:ages[(age+1)%3],exact:true}).tap();
    assert.match(await adult.innerText(),/다섯째 재앙 시작 전 · 부속 0\/1 · 도감 0\/1/);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log(ages[age],viewport.width+'×'+viewport.height,'두 목장 현장·사진·지도·수첩·가족 완료');
    return mapSave;
  }catch(error){await shot('실패-'+age).catch(()=>{});throw error;}finally{await context.close();}
}

async function savedMaps(browser,checkpoint){
  // The photos were captured normally; only the supported left/right arrangement varies in these restore fixtures.
  for(const leftPhoto of ['israel','egypt']){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true});
    try{
      const page=await openOfflineBundle(context,file,'?tier=young&sound=off#pasture9');
      await page.evaluate(record=>localStorage.setItem('onyou.two-pastures.v1.0',JSON.stringify(record)),{...checkpoint,leftPhoto});
      await page.locator('#pastureOpen').tap();
      const panel=page.locator('#pasturePanel'),cdp=await context.newCDPSession(page);
      const pin=id=>panel.locator('[data-pasture-pin="'+id+'"]');
      const first=()=>panel.locator('[data-pasture-pin]').evaluateAll(els=>els.sort((a,b)=>a.getBoundingClientRect().x-b.getBoundingClientRect().x)[0].dataset.pasturePin);
      assert.equal(await first(),leftPhoto);
      await pin('egypt').tap();assert.match(await panel.innerText(),/우리는 비어 있어요/);
      assert.equal(await first(),leftPhoto);
      await page.reload();await page.locator('#pastureOpen').tap();assert.equal(await first(),leftPhoto);
      if(leftPhoto==='israel')await moveMarker(cdp,panel.locator('.pasture-token'),pin('israel'));
      else await pin('israel').tap();
      await panel.locator('.pasture-sheep-mark').waitFor();
      assert(await panel.locator('img').evaluateAll((imgs,url)=>imgs.some(img=>img.src===url),checkpoint.photos.israel));
    }finally{await context.close();}
  }
}

async function earlierSave(browser) {
  const context=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,offline:true});
  try {
    const page=await openOfflineBundle(context,file,'?tier=young&sound=off#pasture9');
    await page.evaluate(()=>localStorage.setItem('onyou.two-pastures.v1.0',JSON.stringify({started:true,completed:true,step:'family'})));
    await page.locator('#pastureOpen').tap();
    const panel=page.locator('#pasturePanel');
    assert.match(await panel.innerText(),/대표 관찰 그림/);
    await panel.getByRole('img',{name:'대표 관찰 그림'}).evaluate(img=>img.decode());
    assert.equal(await panel.locator('video').count(),0);
  }finally{await context.close();}
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    const sizes=[{width:360,height:640},{width:390,height:844},{width:844,height:390}];
    let checkpoint;
    for(const [age,viewport] of sizes.entries()){
      const record=await play(browser,age,viewport);
      if(age===0)checkpoint=record;
    }
    await savedMaps(browser,checkpoint);
    await earlierSave(browser);
    console.log('09 두 목장의 기록 · 세 연령 터치 완주 · 옛 사진 복구 검사 통과 · no errors');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
