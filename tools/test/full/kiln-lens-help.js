// 크리스마스 최종판 (12-17) · 여섯째 재앙 작업장 바깥: 화덕 곁 관측틀과 기록한 거점 (아이 흉내 9판에서 찾음), 좁은 길 화살표와 뜰 사진 (10판).
// 글을 읽지 않는 8~10세 흉내는 관측틀 창과 사진 고르기 창에서 첫 단추라 금빛이던 '샤론의 단서'만 거듭 눌렀고, 사진은 가운데만 짚어
// 관측틀을 바닥 더미로 옮기지 못했다 (같은 화면 10번). 거점을 기록한 뒤에도 커진 '거점 살피기'로 수첩만 다시 열었다.
// 이제 두 창의 단서 단추는 다른 단추와 같은 빛이고, 더미 밖을 8~10세 세 번 (11세 이상 다섯 번) 짚으면 관측틀이
// 더미로 미끄러져 가서 머문다. 머무는 동안 끌지 않고 짚으면 그 자리를 기록하고, 끌면 손가락을 따라간다.
// 기록한 거점에서는 '거점 살피기'가 커지지 않는다. 새 문구 없음.
// 1) 8~10세 390: 단서 단추 빛 → 가운데를 두 번 짚음 (손가락 한 번이 두 번 세지지 않음) → 세 번째에 1.5초 안에 더미와 안내 글
//    → 왼쪽 위를 짚어도 머문 자리를 기록 → 사진 고르기 (여기서도 단서 단추는 금빛이 아님) → 화덕의 재.
// 2) 11~13세 390: 네 번까지 그대로, 다섯 번째에 더미 → 끌어서 왼쪽 위로 옮기면 따라가고 기록되지 않음 → 더미를 짚어 기록.
// 3) 8~10세 320, 동작 줄이기: '이 자리 기록'을 두 번 눌러도 그대로, 세 번째에 바로 더미 (그 누름으로는 기록되지 않음)
//    → '이 자리 기록'으로 기록.
// 4) 8~10세 390 거점: 거점에 서면 '거점 살피기'가 커지고, 거점을 기록한 뒤 같은 자리에서는 이름만 남고 커지지 않는다.
// 5) 좁은 길 (아이 흉내 10판에서 찾음): 길목 곁 (0.7,2.1)·(2.0,1.1)에서 화살표 없이 '좁은 길'만 남아 화살표를 따르던 아이가 멈췄다.
//    이제 길목에 닿으면 다음 곳을 가리킨다. 8~10세는 거점·두 길목 곁에서, 11~13세는 거점에서 출발해 화살표가 바뀔 때마다
//    그 쪽으로만 밀고, 화살표가 사라진 곳이 작업장 바깥 전망 (관찰하기)인지 본다.
// 6) 작업장 뜰 사진 (10판에서 찾음): 금빛 '사진 찍기'만 거듭 누르고 관측틀은 끌지 않았다. 일시정지에서 돌아오면 맞춘 구도도 처음으로 돌아갔다.
//    이제 빗나간 사진이 8~10세 세 번 (11세 이상 다섯 번)이면 관측틀이 '두 대상 함께 담기' 자리로 미끄러져 가고 (그 누름으로는 찍히지 않음),
//    일시정지에서 돌아와도 구도가 남는다. 8~10세 390 · 11~13세 390 · 8~10세 320 동작 줄이기.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-lens-help');
const GOLD = 'rgb(255, 218, 147)';
const HELP = '화덕 곁 바닥이 관측틀 안에 보여요.', MISS = '바닥에 쌓인 자리로 조금 더 옮겨 보세요.';
const SHOT_MISS = '붕대 감은 팔과 짐승이 함께 보이게 관측틀을 옮겨요.', SHOT_READY = '붕대 감은 팔과 짐승이 함께 보여요.';

async function open(browser, home, {age, width, height, save, reduce = false}) {
  const p = await browser.newPage({viewport:{width, height}, hasTouch:true, isMobile:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduce ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(30000);
  await p.goto(home);
  await p.locator('[data-age="' + age + '"]').tap();
  if (await p.locator('#kilnSound').getAttribute('aria-pressed') === 'true') await p.locator('#kilnSound').tap();
  await p.evaluate(([a, value]) => localStorage.setItem('onyou.kiln-lookout.v1.' + a, JSON.stringify(value)), [age, save]);
  await p.locator('#kilnStart').tap();
  return {p, errors, panel:p.locator('#kilnPanel')};
}

async function openLens(browser, home, cfg) {
  const page = await open(browser, home, {...cfg, save:{camp:true, started:true, observed:true, x:3.9, z:-1.9, step:'after'}});
  await page.p.locator('#kilnAct').tap();
  await page.panel.locator('.kiln-lens-frame').waitFor();
  const frame = page.panel.locator('.kiln-lens-frame');
  page.at = async (u, v) => { const b = await frame.boundingBox(); return {x:b.x + b.width * u, y:b.y + b.height * v}; };
  page.tapAt = async (u, v) => { const q = await page.at(u, v); await page.p.touchscreen.tap(q.x, q.y); };
  page.lens = () => page.p.evaluate(() => {
    const g = document.querySelector('.kiln-lens-glass');
    return g ? [parseFloat(g.style.left), parseFloat(g.style.top)] : null;
  });
  page.status = () => page.panel.locator('.kiln-lens-controls [role=status]').innerText();
  page.near = async (u, v, what) => {
    const at = await page.lens();
    assert(at, what + ': 관측틀 창이 닫힘 (기록됨)');
    const [x, y] = at;
    assert(Math.abs(x - u * 100) < 1.5 && Math.abs(y - v * 100) < 1.5, what + ': 관측틀 ' + x.toFixed(1) + ',' + y.toFixed(1));
  };
  page.parks = async (what, ms = 1500) => {
    const t0 = Date.now();
    await page.p.waitForFunction(() => {
      const g = document.querySelector('.kiln-lens-glass');
      return !!g && Math.abs(parseFloat(g.style.left) - 73) < .6 && Math.abs(parseFloat(g.style.top) - 83) < .6;
    }, null, {timeout:ms}).catch(async () => {
      const at = await page.lens();
      throw new Error(what + (at ? ': 더미로 옮겨 가지 않음 (관측틀 ' + at[0].toFixed(1) + ',' + at[1].toFixed(1) + ')' : ': 관측틀 창이 닫힘 (기록됨)'));
    });
    await page.p.waitForFunction(text => document.querySelector('.kiln-lens-controls [role=status]')?.textContent === text, HELP, {timeout:1500});
    return Date.now() - t0;
  };
  page.recorded = async (what) => {
    await page.panel.locator('[data-kiln-photo]').first().waitFor({timeout:4000}).catch(() => { throw new Error(what + ': 기록되지 않음'); });
    assert.equal(await page.panel.locator('[data-kiln-photo]').count(), 3, what);
    const step = await page.p.evaluate(a => JSON.parse(localStorage['onyou.kiln-lookout.v1.' + a]).step, cfg.age);
    assert.equal(step, 'photos', what + ': 저장 단계');
  };
  page.notRecorded = async (what) => {
    await page.p.waitForTimeout(500);
    assert.equal(await page.panel.locator('[data-kiln-photo]').count(), 0, what + ': 기록되면 안 됨');
    assert(await page.panel.locator('.kiln-lens-frame').isVisible(), what + ': 관측틀 창이 남아 있어야 함');
  };
  return page;
}

const KEYS = {'→':['ArrowRight'], '↘':['ArrowRight', 'ArrowDown'], '↓':['ArrowDown'], '↙':['ArrowLeft', 'ArrowDown'],
  '←':['ArrowLeft'], '↖':['ArrowLeft', 'ArrowUp'], '↑':['ArrowUp'], '↗':['ArrowRight', 'ArrowUp']};

async function arrows(browser, home, age, [x, z]) {
  const what = (age === 0 ? '8~10세' : '11~13세') + ' (' + x + ',' + z + ')에서';
  const {p, errors, panel} = await open(browser, home, {age, width:390, height:844, save:{started:true, camp:true, x, z, step:'lookout'}});
  await p.waitForFunction(() => !document.querySelector('#kilnPanel').open && document.querySelector('#kilnField')?.dataset.x !== undefined);
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const hint = () => p.evaluate(() => { const h = document.querySelector('#kilnHint'); return h.hidden ? '' : h.textContent; });
  const where = () => p.evaluate(() => { const d = document.querySelector('#kilnField').dataset; return d.near + ' ' + d.x + ',' + d.z; });
  let label = await hint(), changes = 0, held = [];
  assert.match(label, /^[→↘↓↙←↖↑↗]　/, what + ': 처음부터 화살표가 없음 \'' + label + '\' (' + await where() + ')');
  const t0 = Date.now(), route = [label[0]];
  // 아이는 화살표 쪽으로 밀고, 화살표가 바뀌면 그 쪽으로 바꿔 밀고, 화살표가 사라지면 손을 뗀다.
  while (KEYS[label[0]]) {
    assert(++changes <= 300 && Date.now() - t0 < 30000, what + ': 화살표를 따라 30초 밀어도 닿지 않음 (' + await where() + ')');
    const keys = KEYS[label[0]];
    for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k);
    for (const k of keys) if (!held.includes(k)) await p.keyboard.down(k);
    held = keys;
    const changed = await p.waitForFunction(prev => {
      const h = document.querySelector('#kilnHint');
      return (h.hidden ? '' : h.textContent) !== prev;
    }, label, {timeout:4000, polling:'raf'}).then(() => true, () => false);
    if (!changed) for (const k of held) await p.keyboard.up(k);
    assert(changed, what + ': \'' + label + '\' 쪽으로 4초 밀어도 화살표가 그대로 (' + await where() + ')');
    label = await hint();
    if (KEYS[label[0]] && route[route.length - 1] !== label[0]) route.push(label[0]);
  }
  for (const k of held) await p.keyboard.up(k);
  await p.waitForTimeout(200);
  label = await hint();
  const at = await where();
  assert(at.startsWith('lookout '), what + ': 화살표가 사라진 곳이 전망이 아님 \'' + label + '\' (' + at + ')');
  assert.equal(label, '작업장 바깥 전망', what + ': 닿은 곳 이름');
  assert.equal((await p.locator('#kilnAct').innerText()).trim(), '관찰하기', what + ': 닿은 곳 단추');
  assert.equal(await panel.evaluate(d => d.open), false);
  if (age === 0 && x === 2) await p.screenshot({path:path.join(out, '5-좁은길-전망에닿음.jpg'), quality:86});
  assert.deepEqual(errors, []);
  await p.close();
  return '(' + x + ',' + z + ') ' + (age === 0 ? '8~10세' : '11~13세') + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + '초 ' + route.length + '번 꺾음';
}

async function yardShot(browser, home, {age, width, height, reduce = false}) {
  const what = (age === 0 ? '8~10세' : '11~13세') + ' ' + width + (reduce ? ' 동작 줄이기' : '') + ' 뜰 사진';
  const {p, errors} = await open(browser, home, {age, width, height, reduce,
    save:{started:true, camp:true, observed:true, answer:true, x:-.15, z:-3.12, step:'yardPhoto'}});
  const frame = p.locator('#kilnYardFrame'), shutter = p.locator('#kilnShutter'), status = p.locator('#kilnYardFeedback');
  const saved = () => p.evaluate(a => JSON.parse(localStorage['onyou.kiln-lookout.v1.' + a]), age);
  await frame.waitFor();
  await p.waitForFunction(() => document.querySelector('#kilnYardFrame')?.dataset.ready === 'false');
  const need = age === 0 ? 3 : 5;
  for (let i = 1; i < need; i++) {
    await shutter.tap(); await p.waitForTimeout(i === need - 1 ? 1200 : 300);
    assert.equal(await frame.getAttribute('data-ready'), 'false', what + ': ' + i + '번째 빗나간 사진 뒤 관측틀이 움직임');
    assert.equal((await saved()).step, 'yardPhoto', what + ': ' + i + '번째');
    assert.equal(await status.innerText(), SHOT_MISS, what + ': ' + i + '번째 안내');
  }
  if (age === 0 && !reduce) await p.screenshot({path:path.join(out, '6-뜰-두번-빗나감.jpg'), quality:86});
  await shutter.tap();
  const t0 = Date.now();
  await p.waitForFunction(() => document.querySelector('#kilnYardFrame')?.dataset.ready === 'true', null, {timeout:reduce ? 400 : 1500})
    .catch(() => { throw new Error(what + ': ' + need + '번째 빗나간 사진 뒤 관측틀이 두 대상 쪽으로 가지 않음'); });
  const ms = Date.now() - t0;
  await p.waitForFunction(t => document.querySelector('#kilnYardFeedback')?.textContent === t, SHOT_READY, {timeout:1500});
  await p.waitForTimeout(reduce ? 150 : 900);
  const at = await saved();
  assert.equal(at.step, 'yardPhoto', what + ': 도움을 부른 누름으로 찍힘');
  assert.equal(at.photo ?? null, null, what + ': 도움을 부른 누름으로 사진이 남음');
  if (age === 0 && !reduce) {
    await p.screenshot({path:path.join(out, '6-뜰-세번째-두대상으로.jpg'), quality:86});
    await p.locator('#kilnPause').tap();
    await p.locator('#kilnPanel').getByRole('button', {name:'계속 탐험', exact:true}).tap();
    await p.waitForFunction(() => !document.querySelector('#kilnPanel').open);
    await p.waitForTimeout(300);
    assert.equal(await frame.getAttribute('data-ready'), 'true', what + ': 일시정지에서 돌아오니 맞춘 구도가 처음으로 돌아감');
  }
  await shutter.tap();
  const dest = ['ending', 'link', 'match'][age];
  await p.waitForFunction(([a, d]) => JSON.parse(localStorage['onyou.kiln-lookout.v1.' + a]).step === d, [age, dest], {timeout:5000})
    .catch(() => { throw new Error(what + ': 두 대상이 담긴 뒤 사진 찍기가 되지 않음'); });
  assert.match((await saved()).photo || '', /^data:image\/jpeg;base64,\/9j\//, what + ': 사진');
  assert.deepEqual(errors, []);
  await p.close();
  return what + ' ' + need + '번째에 ' + ms + 'ms';
}

async function young(browser, home) {
  const {p, errors, panel} = await open(browser, home, {age:0, width:390, height:844, save:{started:true, x:-1, z:2.2, step:'camp'}});
  const act = p.locator('#kilnAct');
  await p.waitForFunction(() => document.querySelector('#kilnField')?.dataset.near === 'camp');
  await p.waitForFunction(() => document.querySelector('#kilnAct').classList.contains('young'), null, {timeout:3000})
    .catch(() => { throw new Error('기록 전 거점: 단추가 커지지 않음'); });
  assert.equal((await act.innerText()).trim(), '거점 살피기');
  await p.screenshot({path:path.join(out, '4-거점-기록전.jpg'), quality:86});
  await act.tap();
  await panel.locator('[data-kiln-next]').tap();
  await p.waitForFunction(() => !document.querySelector('#kilnPanel').open);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.querySelector('#kilnField').dataset.near), 'camp', '기록한 뒤에도 거점에 서 있음');
  assert.equal(await p.evaluate(() => document.querySelector('#kilnField').dataset.step), 'lookout');
  assert.equal(await act.evaluate(b => b.classList.contains('young')), false, '기록한 거점: 단추가 커짐');
  assert.equal((await act.innerText()).trim(), '거점 살피기', '기록한 거점: 이름은 남음');
  assert(await p.locator('#kilnHint').isVisible(), '기록한 거점: 다음 곳 화살표');
  const hint = (await p.locator('#kilnHint').innerText()).trim();
  assert.match(hint, /^[→↘↓↙←↖↑↗]　좁은 길$/, '다음 곳 화살표: ' + hint);
  await p.screenshot({path:path.join(out, '4-거점-기록뒤.jpg'), quality:86});
  assert.deepEqual(errors, []);
  await p.close();
  return hint;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy, args:['--disable-webgl']});
  const result = {};
  try {
    const home = await gameOrigin(browser) + '/web/kiln-lookout.html';

    // 1) 8~10세 390
    {
      const L = await openLens(browser, home, {age:0, width:390, height:844});
      const clue = L.panel.getByRole('button', {name:'샤론의 단서', exact:true}), back = L.panel.getByRole('button', {name:'전망으로', exact:true});
      const [c, b] = [await clue.evaluate(e => getComputedStyle(e).backgroundColor), await back.evaluate(e => getComputedStyle(e).backgroundColor)];
      assert.notEqual(c, GOLD, '단서 단추가 금빛');
      assert.equal(c, b, '단서 단추와 전망으로 단추의 빛이 같아야 함');
      await L.tapAt(.5, .5); await L.p.waitForTimeout(300);
      await L.near(.5, .5, '1번째 짚기'); assert.equal(await L.status(), MISS);
      await L.tapAt(.5, .5); await L.p.waitForTimeout(1200);
      await L.near(.5, .5, '2번째 짚기 뒤 1.2초');
      await L.p.screenshot({path:path.join(out, '1-두번-짚은뒤.jpg'), quality:86});
      await L.tapAt(.5, .5);
      const ms = await L.parks('3번째 짚기');
      await L.p.screenshot({path:path.join(out, '1-세번째-더미로.jpg'), quality:86});
      await L.tapAt(.18, .21);
      await L.recorded('머문 뒤 왼쪽 위를 짚음');
      await L.p.screenshot({path:path.join(out, '1-기록.jpg'), quality:86});
      const clue2 = L.panel.getByRole('button', {name:'샤론의 단서', exact:true}), replay = L.panel.getByRole('button', {name:'말 없는 장면 다시 보기', exact:true});
      const [c2, r2] = [await clue2.evaluate(e => getComputedStyle(e).backgroundColor), await replay.evaluate(e => getComputedStyle(e).backgroundColor)];
      assert.notEqual(c2, GOLD, '사진 고르기: 단서 단추가 금빛');
      assert.equal(c2, r2, '사진 고르기: 단서 단추와 다시 보기 단추의 빛이 같아야 함');
      await L.panel.locator('[data-kiln-photo="ash"]').tap();
      await L.p.waitForFunction(() => document.querySelector('#kilnTitle')?.textContent === '모세가 날린 것');
      assert.deepEqual(L.errors, []);
      result.young = ms; await L.p.close();
    }

    // 2) 11~13세 390
    {
      const L = await openLens(browser, home, {age:1, width:390, height:844});
      for (const [u, v] of [[.5, .5], [.2, .3], [.4, .2], [.15, .6]]) { await L.tapAt(u, v); await L.p.waitForTimeout(300); }
      await L.p.waitForTimeout(900);
      await L.near(.15, .6, '네 번 짚은 뒤');
      await L.tapAt(.5, .5);
      result.older = await L.parks('11~13세 5번째 짚기');
      const cdp = await L.p.context().newCDPSession(L.p);
      const from = await L.at(.73, .83), to = await L.at(.18, .21);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[from]});
      try {
        for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:from.x + (to.x - from.x) * i / 12, y:from.y + (to.y - from.y) * i / 12}]});
      } finally { await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]}); }
      await L.p.waitForTimeout(300);
      await L.near(.18, .21, '머문 뒤 끈 곳');
      assert.equal(await L.status(), MISS);
      await L.notRecorded('더미 밖으로 끈 뒤');
      await L.tapAt(.73, .83);
      await L.recorded('11~13세 더미를 짚음');
      assert.deepEqual(L.errors, []);
      await L.p.close();
    }

    // 3) 8~10세 320, 동작 줄이기, '이 자리 기록'
    {
      const L = await openLens(browser, home, {age:0, width:320, height:568, reduce:true});
      const record = L.panel.getByRole('button', {name:'이 자리 기록', exact:true});
      await record.tap(); await L.p.waitForTimeout(300);
      await record.tap(); await L.p.waitForTimeout(1000);
      await L.near(.3, .47, "'이 자리 기록' 두 번 뒤");
      await record.tap();
      result.reduced = await L.parks("'이 자리 기록' 세 번째 (동작 줄이기)", 400);
      await L.notRecorded('도움을 부른 누름');
      await L.p.screenshot({path:path.join(out, '3-320-더미로.jpg'), quality:86});
      await record.tap();
      await L.recorded("머문 뒤 '이 자리 기록'");
      assert.deepEqual(L.errors, []);
      await L.p.close();
    }

    // 4) 기록한 거점
    result.camp = await young(browser, home);

    // 5) 좁은 길 화살표
    result.path = [];
    for (const [age, from] of [[0, [-1, 2.2]], [0, [.7, 2.1]], [0, [2, 1.1]], [1, [-1, 2.2]]]) result.path.push(await arrows(browser, home, age, from));

    // 6) 작업장 뜰 사진
    result.yard = [];
    for (const cfg of [{age:0, width:390, height:844}, {age:1, width:390, height:844}, {age:0, width:320, height:568, reduce:true}])
      result.yard.push(await yardShot(browser, home, cfg));
  } finally {
    await browser.close();
  }
  console.log('관측틀 더미로: 8~10세 ' + result.young + 'ms · 11~13세 ' + result.older + 'ms · 동작 줄이기 ' + result.reduced + 'ms · 기록한 거점 화살표 "' + result.camp + '"');
  console.log('좁은 길 화살표만 따라 전망까지: ' + result.path.join(' · '));
  console.log('뜰 사진 관측틀이 두 대상으로: ' + result.yard.join(' · '));
  console.log('여섯째 재앙 화덕 곁 관측틀 도움과 기록한 거점, 좁은 길 화살표, 뜰 사진 도움 · 6건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
