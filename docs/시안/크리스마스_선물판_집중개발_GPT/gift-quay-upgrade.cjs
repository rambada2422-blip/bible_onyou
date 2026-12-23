// Run against an extracted gift ZIP served on loopback. The old release at argv[3]
// supplies the first quay page on the very same origin as its replacement.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { where, stick, walk, approach, photograph } = require('../../../tools/test/full/quay-jar-slide');

async function run() {
  const [origin, oldSite, output] = process.argv.slice(2);
  assert(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
  await fs.mkdir(output, {recursive: true});
  const url = new URL('/river-quay.html', origin).href;
  const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']});
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  const errors = [];
  ctx.on('weberror', e => errors.push(e.error().message));
  const page = await ctx.newPage();
  const tap = id => page.locator('#' + id).tap();
  const choose = name => page.locator('#panel').getByRole('button', {name, exact: true}).tap();
  const stage = value => page.waitForFunction(v => document.querySelector('#world').dataset.stage === v, value);
  const read = () => page.evaluate(() => localStorage.getItem('onyou.nile-quay.v1'));
  const photo = name => page.screenshot({path: path.join(output, name + '.jpg'), quality: 85});
  const sha = data => crypto.createHash('sha256').update(data).digest('hex');
  try {
    const old = JSON.parse(await fs.readFile(path.join(oldSite, 'manifest.json')));
    const release = await (await ctx.request.get(new URL('/manifest.json', origin).href)).json();
    const hashes = m => new Map(m.files.map(f => [f.file, f.sha256]));
    const previous = hashes(old), current = hashes(release);
    assert.deepEqual([...previous.keys()].sort(), [...current.keys()].sort());
    assert.deepEqual([...current.keys()].filter(f => current.get(f) !== previous.get(f)), ['river-quay.html']);
    const oldPage = await fs.readFile(path.join(oldSite, 'river-quay.html'));
    assert.equal(sha(oldPage), previous.get('river-quay.html'));
    await ctx.route(url, route => route.fulfill({contentType: 'text/html; charset=utf-8', body: oldPage}));
    await page.goto(url);
    const touch = await ctx.newCDPSession(page);
    // Leave real progress in the younger slot before creating the middle-age save.
    await tap('age0');
    await tap('enter');
    await choose('현장으로');
    await walk(page, touch, 'dock');
    await tap('act');
    await photograph(page);
    await tap('pause');
    await choose('첫 화면');
    await tap('age1');
    await tap('enter');
    await choose('현장으로');
    await walk(page, touch, 'dock');
    await tap('act');
    await photograph(page);
    await walk(page, touch, 'boatman');
    await tap('act');
    await choose('발자국 따라가기');
    await stage('bank');
    await approach(page, touch, {x:-3.4, z:1.55});
    await tap('pause');
    await choose('첫 화면');
    const before = await read(), saved = JSON.parse(before);
    assert(saved.age === 1 && saved.slots[0].dock && saved.slots[1].dock &&
      saved.slots[1].talk && saved.slots[1].checkpoint === 1 && !saved.slots[1].bank);
    await ctx.unroute(url);
    const updated = await page.reload();
    assert.equal(sha(await updated.body()), current.get('river-quay.html'));
    assert.equal(await read(), before, '세 연령의 기존 부두 저장 원문');
    assert.equal(await page.locator('#age1').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#enter').innerText(), '탐험 이어 하기');
    await tap('enter');
    await stage('bank');
    await page.waitForFunction(() => !!document.querySelector('#world').dataset.x);
    await tap('hide');
    assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'true');
    const from = await where(page);
    assert(Math.hypot(from.x - saved.slots[1].x, from.z - saved.slots[1].z) < 0.01);
    await photo('복구한-뱃사공-옆');
    const {center, reach} = await stick(page);
    const dx = 8 - from.x, dz = -2.4 - from.z, length = Math.hypot(dx, dz);
    const point = {x:center.x + reach * dx / length, y:center.y + reach * dz / length};
    // One touchMove at the start. No aiming adjustment or release until fully past the jar.
    await touch.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[center]});
    await touch.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[point]});
    let trace;
    try {
      trace = await page.evaluate(() => new Promise(resolve => {
        const world = document.querySelector('#world'), samples = [], start = performance.now();
        function sample(now) {
          const x = Number(world.dataset.x), z = Number(world.dataset.z);
          const caught = !document.querySelector('#knock').hidden;
          samples.push({ms: Math.round(now - start), x, z, caught});
          if (x > -0.28 || caught || now - start >= 6000) resolve(samples);
          else requestAnimationFrame(sample);
        }
        sample(start);
      }));
    } finally {
      await touch.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
    }
    const last = trace.at(-1);
    const closest = Math.min(...trace.map(p => Math.hypot(p.x + 1, p.z - 0.4)));
    await fs.writeFile(path.join(output, 'trajectory.json'), JSON.stringify({from, trace, closest}, null, 2));
    assert(!last.caught && last.x > -0.28 && last.ms <= 6000, JSON.stringify(last));
    // Published coordinates are rounded to 0.01 on both axes.
    assert(closest >= 0.72 - Math.SQRT2 * 0.005, '항아리 경계 침범');
    await photo('11~13세-연속입력-통과');
    await tap('pause');
    await choose('첫 화면');
    const after = JSON.parse(await read());
    assert.deepEqual(after.slots[0], saved.slots[0]);
    assert.deepEqual(after.slots[2], saved.slots[2]);
    assert(after.slots[1].x > -0.28 && after.slots[1].talk);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({age:saved.age, position:from, oldSaveRestored:true,
      preservedOtherSlots:[0,2], rightEdge:-0.28, last, closest, frames:trace.length, errors}));
  } catch (e) {
    await photo('failure').catch(() => {});
    throw e;
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
