// Card 08, second manuscript. Move, inspect, take the photo, and solve with real touch input.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy, watchOfflineRequests } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/quay-dust');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const ending = '요술사들은 이번에는 이를 만들어 내지 못했어요. 그리고 바로에게 이 일은 하나님의 권능이라고 말했어요. 그래도 바로는 마음이 굳어진 채 그들의 말을 받아들이지 않았어요. 여호와께서 말씀하신 대로였어요.';
const ages = ['8~10세', '11~13세', '14~19세'];

async function walk(page, cdp, x, z, site) {
  const field = page.locator('#dustField');
  const box = await page.locator('#dustStick').boundingBox();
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
      if (site ? state.near === site && distance < 0.8 : distance < 0.4) return;
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + (site || [x, z]) + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

async function dragLoupe(page, cdp) {
  const canvas = page.locator('#dustLoupe');
  await canvas.waitFor();
  const rect = await canvas.boundingBox();
  const at = (fx, fy) => ({ x: rect.x + rect.width * fx, y: rect.y + rect.height * fy });
  const from = at(0.33, 0.55), to = at(0.58, 0.47);
  await cdp.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[from] });
  try {
    for (let i = 1; i <= 9; i++) {
      const k = i / 9, point = { x: from.x + k * (to.x - from.x), y: from.y + k * (to.y - from.y) };
      await cdp.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[point] });
    }
  } finally { await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] }); }
  return {
    miss: at(0.21, 0.24),
    target: () => canvas.evaluate(el => ({x:Number(el.dataset.targetX), y:Number(el.dataset.targetY)}))
  };
}

async function verifyFilm(panel, replay = false) {
  const video = panel.locator('video');
  await video.waitFor();
  await video.evaluate(async v => {
    if (v.readyState < 2) await new Promise((res, rej) => {
      v.addEventListener('loadeddata', res, { once:true });
      v.addEventListener('error', () => rej(Error(v.error?.message)), { once:true });
    });
  });
  const info = await video.evaluate(async v => {
    const bytes = await (await fetch(v.currentSrc)).arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return { sha:Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join(''),
      source:v.dataset.filmFile, seconds:v.duration, muted:v.muted, captions:v.textTracks.length };
  });
  // The accepted 03 has one H.264 video stream, with neither embedded captions nor an audio track.
  if (replay) {
    assert.equal(info.source, 'videos/exodus-palace/03.mp4');
    assert.equal(info.sha, 'f1551800aadb7d2eb7e9c7bcf7decd8e4099f1ee2ebb69a448501860138f9dd4');
    return;
  }
  assert.equal(info.source, 'videos/exodus-plagues/plague-03.mp4');
  assert.equal(info.sha, '116b2a7dc648352c9ef6b34313d7105b003b60cd95eb18820d765a2c15740c5a');
  assert.equal(info.seconds, 6);
  assert(info.muted && info.captions === 0);
}

async function assertRealPhoto(panel, source) {
  assert(source.startsWith('data:image/jpeg;base64,'), '관찰한 순간의 JPEG');
  const actual = await panel.locator('img').evaluateAll(async (images, saved) => {
    const image = images.find(el => el.currentSrc === saved || el.src === saved);
    if (!image) return false;
    await image.decode();
    const thumb = document.createElement('canvas');
    thumb.width=30; thumb.height=20;
    const ctx = thumb.getContext('2d');
    ctx.drawImage(image, 0, 0, 30, 20);
    const rgb = ctx.getImageData(0,0,30,20).data, tones = new Set();
    for (let i=0; i<rgb.length; i+=4) tones.add([rgb[i] >> 4, rgb[i+1] >> 4, rgb[i+2] >> 4].join());
    return image.naturalWidth === 260 && image.naturalHeight === 150 && tones.size >= 6;
  }, source);
  assert(actual, '자기가 찍은 현장 사진이 복원되어야 함');
}

async function play(browser, age, viewport) {
  const context = await browser.newContext({ viewport, isMobile:true, hasTouch:true, offline:true });
  const hash = age === 0 ? '#frogs' : '#dust8';
  const suffix = '?tier=' + ['young','middle','older'][age] + '&sound=off' + hash;
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const online = watchOfflineRequests(context);
  const p = await openOfflineBundle(context, file, suffix), cdp = await context.newCDPSession(p);
  p.setDefaultTimeout(16000);
  const tap = id => p.locator('#'+id).tap(), field=p.locator('#dustField'), panel=p.locator('#dustPanel');
  const read = () => field.innerText();
  const stage = s => p.waitForFunction(v => document.querySelector('#dustField').dataset.stage === v, s);
  const next = () => panel.locator('[data-dust-next]').tap();
  const save = () => p.evaluate(i => JSON.parse(localStorage.getItem('onyou.dust-yard.v1.'+i)), age);
  const picture = name => p.screenshot({ path:path.join(output, name+'.jpg'), quality:88 });
  const noClue = async () => {
    assert.doesNotMatch(await read(), /아주 작은 벌레인 이|티끌이 다 이가 되어|하나님의 권능이니이다|출\s*8:17\b/);
    assert.equal(await field.locator('video:visible').count(), 0);
  };
  try {
    assert.equal(new URL(p.url()).hash, hash);
    assert.equal(await p.locator('#age'+age).getAttribute('aria-pressed'), 'true');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).sound), false);
    if (age === 0) {
      // Seed the historical M7 slot once, after origin initialization. M8 starts with a fresh slot.
      await p.evaluate(() => localStorage.setItem('onyou.frog-court.v2.0',
        JSON.stringify({started:true,completed:true,step:'family',photos:{}})));
      await tap('frogsOpen');
      assert.equal(await p.locator('#dustContinue').innerText(), '셋째 재앙으로');
      await tap('dustContinue');
    } else {
      assert.equal(await p.locator('#dustOpen').innerText(), '흙마당으로');
      await tap('dustOpen');
    }
    await noClue();
    assert.match(await read(), /우리 곁의 목자와 염소가 자꾸 몸을 긁어요/);
    await next(); await stage('search');
    assert.equal(await field.getAttribute('data-renderer'), '3d');
    await tap('dustQuest'); await noClue(); await p.keyboard.press('Escape');
    await tap('dustBag');
    for (let i = 0; i < 3; i++) {
      await noClue();
      await panel.getByRole('button',{name:'다음 단서',exact:true}).tap();
    }
    await p.keyboard.press('Escape');
    if (age === 0) {
      await walk(p,cdp,-3,2.5,'bench'); await tap('dustAct');
      assert.equal((await save()).wick, true);
      await next(); await tap('dustAct');
      assert.equal((await save()).lamp, true);
      await panel.getByRole('button',{name:'등불로 수첩 읽기'}).tap();
      assert.match(await read(), /밤에 읽는 수첩/);
      await noClue(); await next();
    }
    await walk(p,cdp,0,-0.8,'soil');
    await noClue();
    if (age === 0 || age === 2) await picture('01-흙마당-'+age);
    await tap('dustAct'); await stage('lens');
    if (age === 1) await p.setViewportSize({width:viewport.height, height:viewport.width});
    const loupe = await dragLoupe(p,cdp);
    await p.touchscreen.tap(loupe.miss.x,loupe.miss.y);
    assert.match(await read(), /더 가까이 들여다봐요. 아주 작은 것이 움직여요/);
    assert.equal(Boolean((await save()).photo), false);
    // 2차-03: 기기가 바쁘면 자리를 읽고 짚는 사이에 이가 기어간다. 아이처럼 짚힐 때까지 다시 짚는다.
    for (let i = 0; i < 6 && await p.locator('#dustLoupe').getAttribute('data-locked') !== 'true'; i++) {
      assert(!await p.locator('#dustShutter').isEnabled(), '움직인 개체를 찾은 뒤에만 촬영');
      await p.waitForFunction(() => document.querySelector('#dustLoupe').dataset.targetVisible === 'true');
      const target = await loupe.target();
      assert(Number.isFinite(target.x) && Number.isFinite(target.y));
      await p.touchscreen.tap(target.x,target.y);
    }
    assert(await p.locator('#dustShutter').isEnabled(), '움직인 개체를 찾은 뒤에만 촬영');
    if (age === 2) await picture('02-확대경-촬영');
    await tap('dustShutter'); await stage('found');
    const photo = (await save()).photo;
    await assertRealPhoto(panel, photo);
    if (age === 0) assert.match(await read(), /흙 위에서 아주 작은 벌레인 이가 움직여요/);
    await p.reload(); await tap('dustOpen');
    await stage('found');
    assert.equal((await save()).photo, photo);
    if (age === 1) await p.setViewportSize(viewport);
    // 2차-03: 8:16–17 장면과 말씀은 본 흐름 밖의 '다시 보기'로 본다. 다 보면 사진 카드로 돌아온다.
    await panel.getByRole('button',{name:'다시 보기',exact:true}).tap();
    await verifyFilm(panel);
    assert.equal(await field.getAttribute('data-stage'), 'found', '다시 보기는 진행 단계를 바꾸지 않음');
    await panel.locator('[data-frog-next]').tap();
    await p.locator('#dustTitle').filter({hasText:'땅의 티끌'}).waitFor();
    assert.match(await read(), age===0 ? /여호와께서 명령하신 대로 아론이 지팡이로/ : /그들이 그대로 행할쌔/);
    assert.doesNotMatch(await read(), /이는 하나님의 권능이니이다|술객들이 자기 술법으로 이같이/);
    await panel.getByRole('button',{name:'돌아가기',exact:true}).tap();
    await p.locator('#dustTitle').filter({hasText:'확대경으로 찾은 것'}).waitFor();
    // 사진 뒤 넘김: 수첩 앞 장 열기(1) → 현장으로(2).
    await next(); await stage('compare');
    assert.match(await read(), /앞의 두 재앙은 강과 물에서 시작했어요/);
    await next(); await stage('worker');
    await walk(p,cdp,2.8,1.5,'worker'); await tap('dustAct');
    await stage('stairs');
    assert.match(await read(), /일꾼이 왕궁 뜰 쪽의 높은 돌계단을 가리켜요/); await next();
    await walk(p,cdp,5.2,-1.4,'stairs'); await tap('dustAct'); await stage('witness');
    assert.doesNotMatch(await read(), /하나님의 권능|이를 만들어 내지 못했어요/);
    assert(await p.locator('#dustStick').isHidden());
    assert(await p.locator('#dustHide').isHidden());
    await p.waitForFunction(() => !document.querySelector('#dustAct').disabled);
    if (age === 2) await picture('03-돌계단-관찰');
    await tap('dustAct');
    const card = id => panel.locator('[data-dust-fragment="'+id+'"]');
    if (age === 1 || age === 2) {
      await stage(age === 1 ? 'link' : 'divide');
      if (age === 1) await picture('04-두루마리');
      const order = age === 1 ? ['tried','said'] : ['power','refusal'];
      if (age === 1) {
        const scroll = panel.locator('[data-dust-scroll=link]');
        assert.equal(await scroll.getAttribute('open'),null);
        await scroll.locator('summary').focus();
        await p.keyboard.press('Enter');
        await scroll.locator('blockquote').first().waitFor();
        assert.match(await scroll.innerText(),/술객들이 자기 술법으로 이같이/);
        await p.keyboard.press('Enter');
      }
      assert(!(await read()).includes(ending));
      await card(age === 1 ? 'frogs' : 'previous').tap();
      assert.match(await read(), age === 1 ? /둘째 재앙 때의 일이에요/ : /둘째 재앙 뒤의 일이에요/);
      await card(order[1]).tap();
      assert.match(await read(), age === 1 ? /두 말씀의 자리가 바뀌었어요/ : /두 조각의 자리가 바뀌었어요/);
      await card(order[0]).tap();
      await p.reload(); await tap('dustOpen'); await stage(age === 1 ? 'link' : 'divide');
      assert(await card(order[0]).isDisabled());
      await card(order[1]).tap();
      if (age === 1) { await stage('linked'); await next(); }
    }
    await stage('ending');
    assert((await read()).includes(ending));
    await next();
    if (age === 2) {
      await stage('bonus');
      await panel.locator('[data-dust-bonus="7"]').tap();
      assert.match(await read(), /둘째 재앙 때 요술사들이 해낸 일/);
      await panel.locator('[data-dust-bonus="18"]').tap();
    }
    await stage('reward');
    assert.equal((await save()).completed, true);
    assert.equal((await save()).bonus, age === 2);
    await next(); await stage('family');
    assert.match(await read(), /술객들은 이 일이 누구의 권능이라고 말했나요/);
    assert.match(await read(), age === 0 ? /권능은 큰 힘이에요/ : /바로의 마음이 강퍅케 되어 그들을 듣지 아니하였으니/);
    await assertRealPhoto(panel, photo);
    if (age === 0) await picture('05-가족카드');
    if (age === 2) {
      await panel.getByRole('button',{name:'결말 뒤 다시 보기'}).tap();
      await verifyFilm(panel, true);
      await panel.getByRole('button',{name:'가족 카드로'}).tap();
    }
    await next();
    await field.waitFor({state:'hidden'});
    assert.equal((await save()).step,'family');
    await p.reload();
    assert.equal(await p.locator('#age'+age).getAttribute('aria-pressed'),'true');
    await tap('dustOpen'); await stage('family');
    if (age === 0) {
      assert.equal((await save()).lamp, true);
      await panel.getByRole('button',{name:'시대를 떠나기'}).tap();
      assert.match(await read(), /등잔과 실을 작업대에 돌려놓았어요/);
      assert.equal((await save()).lamp, false);
    }
    await next();
    await tap('adult');
    const family = p.locator('#panel');
    assert.match(await family.innerText(), /셋째 재앙 완료 · 부속 1\/1 · 도감 1\/1/);
    await family.getByRole('button',{name:ages[(age+1)%3],exact:true}).tap();
    assert.match(await family.innerText(), /셋째 재앙 시작 전 · 부속 0\/1 · 도감 0\/1/);
    assert.deepEqual(errors, []); assert.deepEqual(online, []);
    console.log(ages[age], viewport.width+'×'+viewport.height, '확대 관찰·필름·수첩·복원 통과');
  } catch (error) {
    await picture('실패-'+age).catch(()=>{});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try {
    const sizes=[{width:360,height:640},{width:390,height:844},{width:844,height:390}];
    for (const [age,viewport] of sizes.entries()) await play(browser,age,viewport);
    console.log('08 티끌과 술객의 증언 · 세 연령 터치 완주 · no errors');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
