// Follow both chapters using mobile touch. Read the HUD and the earned saves without writing to them.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy, watchOfflineRequests } = require('../game-server');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'dist/check/quay-frogs');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const first = { field: '#world', stick: '#stick' };
const second = { field: '#frogField', stick: '#frogStick' };

async function walk(page, cdp, controls, x, z, site) {
  const field = page.locator(controls.field);
  const box = await page.locator(controls.stick).boundingBox();
  assert(box, controls.stick + ' 조이스틱이 보여야 함');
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

async function tapAtSignal(page, button, matches) {
  const control = page.locator(button);
  await control.waitFor();
  const box = await control.boundingBox();
  await page.waitForFunction(matches, false, { timeout: 18000 });
  await page.waitForFunction(matches, true, { timeout: 18000 });
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function photoFrog(page) {
  const shutter = page.locator('#frogShutter');
  await shutter.waitFor();
  for (let tries = 0; tries < 3 && await shutter.isVisible(); tries++) {
    await tapAtSignal(page, '#frogShutter', open =>
      (document.querySelector('#frogShutter').dataset.window === 'open') === open);
  }
  assert(await shutter.isHidden(), '눈앞 장면을 찍으면 관측틀이 닫혀야 함');
}

// The first bowl picture must be the child's frame, not a placeholder or a black WebGL canvas.
async function checkPhoto(panel, source) {
  assert(source.startsWith('data:image/jpeg;base64,'));
  const pictures = await panel.locator('img').evaluateAll(async images => {
    const results = [];
    for (const img of images) {
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 24; canvas.height = 16;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 24, 16);
      const pixels = ctx.getImageData(0, 0, 24, 16).data, colors = new Set();
      for (let i = 0; i < pixels.length; i += 4) {
        colors.add([pixels[i] >> 4, pixels[i + 1] >> 4, pixels[i + 2] >> 4].join());
      }
      results.push({ source: img.currentSrc, colors: colors.size });
    }
    return results;
  });
  assert(pictures.some(p => p.source === source && p.colors >= 8), '직접 촬영한 반죽 그릇 사진');
}

async function assertTouchable(control) {
  // 안내 창이 닫히는 몇 프레임 동안은 창이 단추를 덮을 수 있다. 3초 안에 누를 수 있게 되면 된다 (총괄 2차 합치기에서 찾은 흔들림).
  const touchable = () => control.evaluate(el => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= innerWidth &&
      box.top >= 0 && box.bottom <= innerHeight && el.contains(top);
  });
  let result = await touchable();
  for (let i = 0; i < 15 && !result; i++) { await new Promise(r => setTimeout(r, 200)); result = await touchable(); }
  assert(result, '화면에서 직접 누를 수 있어야 함: ' + await control.getAttribute('id'));
}

async function firstFamily(page, cdp) {
  await page.locator('#enter').tap();
  await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
  const observe = async () => {
    await page.locator('#act').tap();
    for (let tries = 0; tries < 3 && await page.locator('#shutter').isVisible(); tries++) {
      await tapAtSignal(page, '#shutter', open => {
        const rgb = getComputedStyle(document.querySelector('.focus-target b')).borderColor.match(/[\d.]+/g);
        return (Number(rgb[1]) > Number(rgb[0])) === open;
      });
    }
    assert(await page.locator('#shutter').isHidden(), '첫째 재앙 관측이 기록되어야 함');
  };
  await walk(page, cdp, first, -8, -2.6, 'dock');
  await observe();
  for (const [x, z] of [[-4, 4.6], [6, 4.6], [6, -2.6]]) await walk(page, cdp, first, x, z);
  await walk(page, cdp, first, 8, -2.4, 'bank');
  await observe();
  await page.locator('[data-pin="dock"]').tap();
  await page.locator('[data-pin="bank"]').tap();
  await page.getByRole('button', { name: '1분 가족 카드', exact: true }).tap();
  await page.locator('#frogContinue').tap();
}

const ending = '모세가 여호와께 간구하자 여호와께서 그대로 해 주셔서, 집과 마당과 밭에 있던 개구리들이 다 죽었어요. 그러나 바로는 한숨 돌리게 되자 스스로 마음을 굳게 하고 모세와 아론의 말을 받아들이지 않았어요. 여호와께서 말씀하신 대로였어요.';
const fragments = {
  prayer: '모세가 여호와께 간구하매',
  response: '여호와께서 모세의 말대로 하시니',
  refusal: '그 마음을 완강케 하여 그들을 듣지 아니하였으니',
  magic: '술객들도 자기 술법대로 이와 같이 행하여'
};

// The approved six-second clip has one video stream and no audio or captions.
const silentFilm = '40744e6792a10cba7896b430d1f7897d909912251082be42d2bcb4c4c00d0f14';
async function checkFilm(page) {
  const film = page.locator('#frogPanel video');
  await film.waitFor();
  await page.waitForFunction(() => document.querySelector('#frogPanel video')?.readyState >= 1);
  const data = await film.evaluate(async video => {
    const buffer = await (await fetch(video.currentSrc)).arrayBuffer();
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    return {
      hash: Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join(''),
      duration: video.duration, captions: video.textTracks.length, muted: video.muted
    };
  });
  assert.equal(data.hash, silentFilm, '승인된 자막·음성 없는 출 8:5–6 영상');
  assert(data.duration >= 5.8 && data.duration <= 6.2);
  assert.equal(data.captions, 0);
  assert.equal(data.muted, true);
}

async function play(browser, age, viewport, preRead = false) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const remote = watchOfflineRequests(context);
  const page = await openOfflineBundle(context, file), cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(12000);
  const field = page.locator('#frogField'), panel = page.locator('#frogPanel');
  const tap = id => page.locator('#' + id).tap();
  const next = () => panel.locator('[data-frog-next]').tap();
  const text = () => field.innerText();
  const stage = goal => page.waitForFunction(s => document.querySelector('#frogField').dataset.stage === s, goal);
  const near = (x, z, site) => walk(page, cdp, second, x, z, site);
  const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 86 });
  const saved = () => page.evaluate(i => JSON.parse(localStorage.getItem('onyou.frog-court.v2.' + i)), age);
  async function noAnswer() {
    assert.doesNotMatch(await text(), /출\s*8:3\b|떡반죽 그릇에 들어갈찌며|그릇 안에 개구리가 있어요|개구리가 화덕과 반죽 그릇에까지/);
    assert.equal(await field.locator('video:visible').count(), 0);
  }
  try {
    await tap('age' + age);
    if (age === 0) await firstFamily(page, cdp);
    else await tap('frogsOpen');
    await noAnswer();
    assert.equal(await panel.getByRole('button',{name:'궁정 기록 수첩 열기'}).count(),0);
    assert.match(await panel.innerText(), /운하에서 빵 굽는 마당까지 개구리 소리가 이어져요/);
    await next();
    await stage('search');
    assert.equal(await field.getAttribute('data-renderer'), '3d');
    for (const id of ['frogStick', 'frogAct', 'frogHide', 'frogQuest', 'frogBag', 'frogPause']) {
      await assertTouchable(page.locator('#' + id));
    }
    await tap('frogQuest');
    await noAnswer();
    await page.keyboard.press('Escape');
    assert(!await panel.isVisible());
    await tap('frogBag');
    for (const hint of ['빵을 굽는 마당을 찾아봐요.', '화덕 옆에 놓인 낮은 그릇을 다시 봐요.', '그릇 가까이 가서 들여다보기를 눌러요.']) {
      assert((await text()).includes(hint));
      await noAnswer();
      await panel.getByRole('button', { name:'다음 단서', exact:true }).tap();
    }
    await page.keyboard.press('Escape');
    if (age === 0) {
      await near(-6.5, -1.8, 'canal');
      await tap('frogAct');
      await photoFrog(page);
      assert.match(await text(), /여기는 운하 쪽이에요/);
      assert.equal((await saved()).photos.bowl, undefined);
      await noAnswer();
      await next();
    }
    if (age === 2) {
      await near(6.8, 1.7, 'oven');
      await tap('frogAct');
      assert(!await panel.isVisible());
      assert.equal((await saved()).oven, false);
      await noAnswer();
    }
    await near(5.4, -1.5, 'bowl');
    await noAnswer();
    await tap('frogAct');
    await stage('photo');
    if (age === 2) await shot('01-반죽-그릇-촬영');
    await photoFrog(page);
    await stage('photoResult');
    const photo = (await saved()).photos.bowl;
    await checkPhoto(panel, photo);
    assert.match(await text(), /8:3/);
    await page.reload();
    await tap('frogsOpen');
    await stage('photoResult');
    assert.equal((await saved()).photos.bowl, photo);
    if (age === 2) {
      await panel.getByRole('button', { name:'마당 둘러보기', exact:true }).tap();
      await near(6.8, 1.7, 'oven');
      await tap('frogAct');
      assert.match(await text(), /화덕 곁까지 개구리가 올라온 모습/);
      await next();
      await tap('frogQuest');
      assert.equal((await saved()).oven, true);
    }
    // 2차-03: 8:1–4 말씀과 8:5–6 장면은 본 흐름 밖의 '다시 보기'로 본다. 다 보면 사진 카드로 돌아온다.
    await panel.getByRole('button', { name:'다시 보기', exact:true }).tap();
    assert.match(await text(), age === 0 ? /하나님은 개구리가 화덕과 반죽 그릇에까지/ : /떡반죽 그릇에 들어갈찌며/);
    await panel.getByRole('button', { name:'8:5–6 장면 보기', exact:true }).tap();
    await checkFilm(page);
    assert.equal(await field.getAttribute('data-stage'), 'photoResult', '다시 보기는 진행 단계를 바꾸지 않음');
    // Young explorers hear the reading after the silent film; older explorers can skip the clip.
    if (age === 0) {
      await page.waitForFunction(()=>document.querySelector('#frogPanel video')?.ended===true,null,{timeout:20000});
      await page.waitForTimeout(700);
      assert(await panel.locator('video').isVisible(),'6초 뒤에도 본문과 영상이 함께 남아야 함');
      assert.match(await text(),/8:5–6/);
      await panel.locator('[data-frog-next]').tap();
      await panel.locator('video').waitFor({ state:'detached', timeout:20000 });
      await page.locator('#frogTitle').filter({ hasText:'그릇 안을 사진으로 찍기' }).waitFor({ timeout:30000 });
    } else {
      await panel.locator('[data-frog-next]').tap();
      await page.locator('#frogTitle').filter({ hasText:'그릇 안을 사진으로 찍기' }).waitFor();
    }
    // 사진 뒤 넘김: 왕궁으로(1) → 마당으로(2). 11~13세는 그 사이에 눈금을 놓는다.
    await next();
    await stage('court8');
    assert.match(await text(), age === 1 ? /출 8:8–9/ : /출 8:8–10/);
    if (age === 1) assert.doesNotMatch(await text(), /내일이니라|내일이다|내일이었/);
    else assert.match(await text(), age === 0 ? /내일이다/ : /내일이니라/);
    await next();
    if (age === 1) {
      await stage('date');
      const days = panel.locator('[data-frog-day]');
      assert.equal(await days.count(), 8);
      assert.match(await text(), /이 칸이 오늘이래요/);
      assert.doesNotMatch(await text(), /내일이니라|내일이었|칠일이 지나니라/);
      const day = i => panel.locator('[data-frog-day="' + i + '"]');
      await day(0).tap();
      assert.match(await text(), /빵 굽는 사람이 짚은 오늘/);
      await day(7).tap();
      assert.match(await text(), /칠 일은 첫째 재앙 때/);
      const hint = panel.getByRole('button', { name: '샤론의 단서' });
      for (const line of ['모세가 바로에게 언제냐고 물었어요.', '온우의 두루마리에서 8장 10절을 다시 봐요.', '빵 굽는 사람이 짚은 오늘 칸에서']) {
        await hint.tap();
        assert((await text()).includes(line));
        assert.doesNotMatch(await text(), /내일이니라|내일이었/);
      }
      if (preRead) {
        const scroll = panel.locator('details[data-frog-scroll="date"]');
        await scroll.locator(':scope > summary').tap();
        await scroll.getByText(/그가 가로되 내일이니라/).waitFor();
        await stage('date');
        await scroll.locator(':scope > summary').tap();
      }
      // Keyboard activation of the same date as the touch control.
      if (preRead) {
        await day(1).focus();
        await page.keyboard.press('Enter');
      } else await day(1).tap();
    }
    if (age === 1) {
      await stage('court10');
      assert.match(await text(), /내일/);
      assert.equal((await saved()).dayMarked, true);
      assert.equal(await panel.locator('.marked').innerText().then(line => line.replace(/\s/g, '').indexOf('◆')), 1);
      await next();
    }
    await stage('quiet');
    assert(!await panel.isVisible(), '같은 그릇을 다시 찾아야 빈 그릇 문구가 열림');
    assert.doesNotMatch(await text(), /그릇 안이 비었어요|모세가 여호와께 간구하자/);
    await near(5.4, -1.5, 'bowl');
    if (age === 2) await shot('02-같은-마당-두번째-방문');
    await tap('frogAct'); await stage('empty');
    const empty = panel.getByRole('img', { name:'같은 그릇을 다시 들여다보기', exact:true });
    await empty.evaluate(img => img.decode());
    assert.notEqual(await empty.getAttribute('src'), photo);
    if (age === 2) await shot('04-빈-그릇-현장-기록');
    assert.match(await text(), /같은 그릇을 다시 들여다봐요. 그릇 안이 비었어요/);
    assert.equal((await saved()).photos.bowl, photo);
    // 처음 찍은 사진으로 바꾸면 빈 그릇 글과 출 8:13–14가 그 사진의 글과 출 8:3으로 함께 바뀌고, 되돌리면 돌아온다.
    const compared = panel.locator('img.frog-empty'), tag = page.locator('#frogTag');
    await panel.getByRole('button', { name:'처음 찍은 사진 보기', exact:true }).tap();
    assert.equal(await compared.getAttribute('src'), photo);
    assert.doesNotMatch(await text(), /그릇 안이 비었어요/, '처음 사진 아래에 빈 그릇 글이 남지 않는다');
    assert.match(await tag.innerText(), /출 8:3$/);
    assert.match(await text(), age === 0 ? /그릇 안에 개구리가 있어요/ : /빵 굽는 마당에서 찍은 탐험대 기록이에요/);
    await panel.getByRole('button', { name:'다시 찍은 사진 보기', exact:true }).tap();
    assert.notEqual(await compared.getAttribute('src'), photo);
    assert.match(await text(), /같은 그릇을 다시 들여다봐요. 그릇 안이 비었어요/);
    assert.doesNotMatch(await text(), /그릇 안에 개구리가 있어요|빵 굽는 마당에서 찍은 탐험대 기록이에요/);
    assert.match(await tag.innerText(), /출 8:13–14$/);
    await next();
    if (age === 2) {
      await stage('chain');
      const card = name => panel.locator('[data-frog-fragment="' + name + '"]');
      for (const [name, fragment] of Object.entries(fragments)) assert((await card(name).innerText()).includes(fragment));
      assert(!(await text()).includes(ending));
      await card('magic').tap();
      assert.match(await text(), /개구리가 올라올 때 술객들이 한 일/);
      await card('prayer').tap();
      await page.reload();
      await tap('frogsOpen');
      await stage('chain');
      assert.equal((await saved()).chain, 1);
      assert.equal(await card('prayer').isDisabled(), true);
      await card('refusal').tap();
      assert.match(await text(), /그 앞에 어떤 일이 있었는지 8장 13절/);
      await card('response').tap();
      await card('refusal').tap();
      await stage('bonus');
      await panel.locator('[data-frog-bonus="8"]').tap();
      assert.match(await text(), /이것은 바로가 모세와 아론에게 한 약속/);
      await panel.locator('[data-frog-bonus="10"]').tap();
    }
    await stage('ending');
    assert((await text()).includes(ending));
    await next(); await stage('reward');
    const complete = await saved();
    assert.equal(complete.completed, true);
    assert.equal(complete.bonus, age === 2);
    await next(); await stage('family');
    assert.match(await text(), /모세의 간구에 누가 응답하셨나요/);
    assert.match(await text(), age === 0 ? /간구는 간절히 구하는 기도예요/ : /모세가 여호와께 간구하매/);
    await checkPhoto(panel, photo);
    if (age === 0) await shot('03-가족-카드');
    assert.equal(await panel.locator('.fc').count(),0);
    const awardBefore=await saved();
    await panel.getByRole('button',{name:'궁정 기록 수첩 열기'}).tap();
    const pairs=age===0?[['8:8','plea']]:age===1?[['8:8','plea'],['8:12','prayer']]:
      [['8:7','imitate'],['8:8','plea'],['8:12','prayer'],['8:15','refusal']];
    for (const [ref,slot] of pairs) {
      await panel.locator('[data-verse="'+ref+'"]').tap();
      await panel.locator('[data-witness="'+slot+'"]').tap();
    }
    await panel.getByRole('button',{name:'수첩 닫기'}).tap();
    assert((await text()).includes('모세의 간구에 누가 응답하셨나요'));
    assert.deepEqual(await saved(),awardBefore,'수첩은 본편 보상과 저장을 바꾸지 않음');
    await next();
    await page.reload();
    await tap('frogsOpen');
    await stage('family');
    await checkPhoto(panel, photo);
    await panel.getByRole('button',{name:'궁정 기록 수첩 열기'}).tap();
    assert.equal(await panel.locator('[data-witness][data-filled="true"]').count(),pairs.length);
    await panel.getByRole('button',{name:'수첩 닫기'}).tap();
    await next();
    await tap('adult');
    const dashboard = page.locator('#panel');
    assert.match(await dashboard.innerText(), /둘째 재앙 완료 · 부속 1\/1 · 도감 1\/1/);
    assert.match(await dashboard.innerText(), /미리 경고하셨고, 개구리 떼가 올라와 애굽 땅을 덮었습니다/);
    const other = (age + 1) % 3;
    await dashboard.getByRole('button', { name: ['8~10세','11~13세','14~19세'][other], exact: true }).tap();
    assert.match(await dashboard.innerText(), /둘째 재앙 시작 전 · 부속 0\/1 · 도감 0\/1/);
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
    console.log(['8~10세','11~13세','14~19세'][age], preRead ? '두루마리를 먼저 읽음' : '일반 경로', '3판 완주');
  } catch (e) {
    await shot('실패-' + age + (preRead ? '-먼저읽기' : '')).catch(() => {});
    throw e;
  } finally { await context.close(); }
}

// Use the production renderer and crop at fixed instants. The historic scene and
// frog are identical: only the new post-discovery material is allowed to differ.
async function materialPhotos(browser, map) {
  const context=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:440,height:740}});
  try {
    const page=await openOfflineBundle(context,file);
    const result=await page.evaluate(map=>{
      let oldRings;
      if(map)window.THREE=null;
      else {
        const create=window.FrogCourtyardArt.create;
        window.FrogCourtyardArt.create=scene=>{
          const result=create(scene);
          oldRings=scene.children.find(node=>node.isInstancedMesh && node.geometry.getAttribute('alpha'));
          return result;
        };
      }
      const canvas=document.createElement('canvas');
      canvas.style.cssText='position:fixed;inset:0;width:440px;height:740px';
      document.body.append(canvas);
      const stage=window.FrogStage.create(canvas);
      const opened={t:(.72-.54)*2.8,x:5.6,z:-2.14,focusIndex:1,quiet:false,bowlSeen:true};
      function frame(changes) {
        stage.render({...opened,...changes},0);
        return stage.capture();
      }
      const bare=frame({bowlSeen:false});
      const genericBowlAlpha=map?null:oldRings.geometry.getAttribute('alpha').getX(1);
      const seen=frame({}),old=frame({bowlSeen:undefined});
      const after=frame({quiet:true}),afterOld=frame({quiet:true,bowlSeen:false});
      return {mode:stage.mode,genericBowlAlpha,shown:bare!==seen,oldHidden:old===bare,empty:after===afterOld,changed:after!==seen};
    },map);
    assert.deepEqual(result,{mode:map?'map':'3d',genericBowlAlpha:map?null:0,shown:true,oldHidden:true,empty:true,changed:true});
  } finally {await context.close();}
}

// A completed v1 save could have no photo. It must keep the award when migrated.
async function legacyFamily(browser) {
  const context = await browser.newContext({ viewport:{width:360,height:640}, isMobile:true, hasTouch:true, offline:true });
  try {
    const page = await openOfflineBundle(context, file);
    await page.evaluate(() => {
      localStorage.setItem('onyou.frog-court.v1.0', JSON.stringify({ started:true, completed:true, photos:{} }));
    });
    await page.locator('#age0').tap();
    for (let visit = 0; visit < 2; visit++) {
      await page.locator('#frogsOpen').tap();
      const panel = page.locator('#frogPanel');
      assert.match(await panel.innerText(), /모세의 간구에 누가 응답하셨나요/);
      const img = panel.getByRole('img', { name:'대표 관찰 그림' });
      await img.evaluate(image => image.decode());
      assert((await img.evaluate(image => image.naturalWidth)) > 0);
      await panel.locator('[data-frog-next]').tap();
      await page.reload();
      assert.equal(await page.locator('#age0').getAttribute('aria-pressed'),'true');
    }
    await page.locator('#adult').tap();
    assert.match(await page.locator('#panel').innerText(), /둘째 재앙 완료 · 부속 1\/1 · 도감 1\/1/);
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    for(const map of [false,true])await materialPhotos(browser,map);
    const sizes = [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
    for (const [i, size] of sizes.entries()) await play(browser, i, size);
    await play(browser, 1, sizes[1], true);
    await legacyFamily(browser);
    console.log('둘째 재앙 3판 · 세 연령 완주, 증거·무음 영상·다시 방문·보상 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
