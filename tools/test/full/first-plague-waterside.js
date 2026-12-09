// 첫째 재앙 물가 (동시10-01). 두 입구 × 세 나이를 터치로 조작한다.
//  - 붉은 강물 쪽으로 계속 밀어도 세 아이 모두 물가 끝에서 멈춘다 (위치 값).
//  - 물가에 닿으면 행동 단추가 켜지고, 관찰경에서 손으로 하는 일이 두 가지(물고기 짚기, 물빛 견본 대 보기) 있다.
//  - 11~13세는 낱말 잇기, 14~19세는 장절 찾아 넣기까지 한다. 기록과 장절이 수첩에 남고, 새로고침 뒤에도 남는다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, openOfflineBundle, proxy } = require('../game-server');
const { joystick, walkTo } = require('../mobile-stick');

const out = path.resolve(process.argv[2] || 'dist/check/first-plague-waterside');
const quayFile = path.resolve(process.argv[3] || 'dist/river-quay.html');
const tiers = ['young', 'middle', 'older'];
const labels = ['8~10세', '11~13세', '14~19세'];
const shots = [];

function inside(polygon, x, y) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i], [bx, by] = polygon[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
const centre = poly => poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
// 견본을 댈 물: 물 외곽 안, 물고기와 부두·돌단 밖, 사진 안쪽.
function waterPoint(photo) {
  const far = (x, y) => photo.fish.every(f => { const [cx, cy] = centre(f); return Math.hypot(x - cx, y - cy) > .14; });
  for (const y of [.2, .3, .15, .4, .5]) for (const x of [.5, .35, .65, .25, .75, .15, .85]) {
    if (inside(photo.water, x, y) && far(x, y) && !(photo.block || []).some(b => inside(b, x, y))) return [x, y];
  }
  throw Error('견본을 댈 물을 사진에서 찾지 못함');
}
function land(photo) {
  for (const y of [.97, .93, .9]) for (const x of [.1, .5, .9, .3, .7]) if (!inside(photo.water, x, y)) return [x, y];
  return null;
}

// 사진 위 좌표를 화면 좌표로 바꿔 손가락으로 누른다.
async function tapPhoto(page, x, y) {
  const box = await page.locator('.fw-photo img').boundingBox();
  await page.touchscreen.tap(box.x + box.width * x, box.y + box.height * y);
}
// 견본을 손가락으로 끌어 사진 위 좌표에 놓는다.
async function dragChip(page, chip, x, y) {
  const client = await page.context().newCDPSession(page);
  const from = await page.locator('.fw-chips [data-chip="' + chip + '"]').boundingBox();
  const to = await page.locator('.fw-photo img').boundingBox();
  const a = { x: from.x + from.width / 2, y: from.y + from.height / 2 }, b = { x: to.x + to.width * x, y: to.y + to.height * y };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  for (let i = 1; i <= 8; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }] });
    await page.waitForTimeout(30);
  }
  // 사람처럼 견본을 물 위에 잠깐 멈췄다가 손을 뗀다. 빠르게 튕기며 떼면 브라우저가 바로 뒤의 누름을
  // 튕김을 멈추는 손짓으로 보고 버린다 (2026-12-09 11~13세에서 한 번 낱말 단추 누름이 사라짐).
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] });
  await page.waitForTimeout(150);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
  await page.waitForTimeout(250);
}
const status = page => page.locator('.fw-status').innerText();

// 관찰경 안의 놀이. 두 입구가 같은 순서로 한다.
async function playLens(page, tier, readRecord) {
  const photo = (await readRecord()).photo;
  assert(photo && photo.fish.length === 3, '관찰경 사진에 물고기 셋이 기록되어야 함');
  assert.match(await page.locator('.fw-tasks').innerText(), /물고기 짚기 0\/3/);
  // 8~10세는 지금 할 일을 들을 수 있다 (읽어 주기). 다른 나이에는 없다.
  assert.equal(await page.locator('.fw-listen').count(), tier === 'young' ? 1 : 0);
  // 빈 물을 누르면 기록하지 않고 다시 찾게 한다.
  const empty = waterPoint(photo);
  await tapPhoto(page, ...empty);
  assert.match(await status(page), /물결이에요/);
  assert.equal((await readRecord()).fish.length, 0);
  for (const [i, fish] of photo.fish.entries()) {
    await tapPhoto(page, ...centre(fish));
    await page.waitForFunction(n => document.querySelectorAll('.fw-photo .fw-ring').length === n, i + 1);
  }
  let record = await readRecord();
  assert.equal(record.fishDone, true);
  assert.match(await status(page), /출 7:21/);
  if (tier === 'middle') {
    const link = page.locator('.fw-link');
    assert.match(await link.innerText(), /출 7:21의 구절/);
    await link.getByRole('button', { name: '하숫가를 두루 파서', exact: true }).tap();
    assert.match(await status(page), /다른 장면/);
    assert.equal((await readRecord()).fishLink, null);
    await link.getByRole('button', { name: '하수의 고기가 죽고', exact: true }).tap();
  } else if (tier === 'older') {
    const link = page.locator('.fw-link');
    await link.getByRole('button', { name: '출 7:24', exact: true }).tap();
    await link.getByRole('button', { name: '이 절을 기록에 넣기' }).tap();
    assert.match(await status(page), /물고기 이야기가 없어요/);
    await link.getByRole('button', { name: '출 7:21', exact: true }).tap();
    assert.match(await link.innerText(), /하수의 고기가 죽고 그 물에서는 악취가 나니/);
    await link.getByRole('button', { name: '이 절을 기록에 넣기' }).tap();
  }
  if (tier !== 'young') assert.equal((await readRecord()).fishLink, '7:21');
  // 물빛 견본: 다른 색을 대면 기록하지 않는다. 붉은 물 견본을 물 위로 끌어 놓는다.
  const water = waterPoint(photo);
  await dragChip(page, 'clear', ...water);
  assert.match(await status(page), /물빛과 달라요/);
  assert.equal((await readRecord()).color, false);
  const sand = land(photo);
  if (sand) {
    await dragChip(page, 'red', ...sand);
    assert.match(await status(page), /물 위에/);
    assert.equal((await readRecord()).color, false);
  }
  await dragChip(page, 'red', ...water);
  await page.waitForFunction(() => document.querySelector('.fw-photo .fw-swatch'));
  assert.match(await status(page), /출 7:20/);
  if (tier === 'middle') {
    const link = page.locator('.fw-link');
    assert.match(await link.innerText(), /출 7:20의 구절/);
    await link.getByRole('button', { name: '그 물이 다 피로 변하고', exact: true }).tap();
  } else if (tier === 'older') {
    const link = page.locator('.fw-link');
    await link.getByRole('button', { name: '출 7:20', exact: true }).tap();
    assert.match(await link.innerText(), /그 물이 다 피로 변하고/);
    await link.getByRole('button', { name: '이 절을 기록에 넣기' }).tap();
  }
  record = await readRecord();
  assert.equal(record.color, true);
  if (tier !== 'young') assert.equal(record.colorLink, '7:20');
  await page.waitForFunction(() => /물가 기록 끝/.test(document.querySelector('.fw-status').textContent));
  const cells = await page.locator('.fw-cells li').evaluateAll(list => list.map(li => li.dataset.cell + ':' + li.dataset.done + ':' + li.innerText.replace(/\s+/g, ' ')));
  assert.deepEqual(cells.map(c => c.split(':').slice(0, 2).join(':')), ['smell:true', 'fish:true', 'color:true']);
  assert.match(cells.join(' '), /출 7:21.*출 7:21.*출 7:20/);
  return record;
}

// (가) 원정 본편 · 첫째 재앙 강기슭
async function riverbank(browser, origin, index) {
  const tier = tiers[index];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(22000);
  await page.addInitScript(() => {
    window.borderProbe = {};
    Object.defineProperty(window, 'GoshenWorld', { configurable: true, set(api) {
      Object.defineProperty(window, 'GoshenWorld', { value: { ...api, create(canvas, options) {
        const world = api.create(canvas, { ...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); } });
        borderProbe.world = world;
        return world;
      } } });
    } });
  });
  const readRecord = () => page.evaluate(() => JSON.parse(localStorage.getItem('bo_riverbank_v1')).water);
  let stick;
  try {
    await page.goto(origin + '/goshen.html?mission=riverbank');
    if (index === 0) await page.getByRole('button', { name: '소리 끄기', exact: true }).tap();
    await page.getByRole('button', { name: labels[index], exact: true }).tap();
    await page.waitForFunction(() => window.borderProbe.frame);
    stick = await joystick(page);
    // 물가에 닿기 전에는 행동 단추가 꺼져 있다.
    const before = await page.evaluate(() => ({ near: borderProbe.frame.near, disabled: document.querySelector('#gs-action').disabled }));
    assert.equal(before.near, null);
    assert.equal(before.disabled, true);
    const checkParty = async where => {
      const info = await page.evaluate(() => ({ party: borderProbe.world.partyPositions(), edges: borderProbe.world.partyPositions().map(p => RiverScenery.edge(p.x)) }));
      info.party.forEach((p, i) => assert(p.z >= info.edges[i] - 1e-3, where + ' · ' + ['휴', '최온', '온우'][i] + '가 강물 안으로 들어감 ' + JSON.stringify(p)));
      return info;
    };
    // 강물 쪽(화면 위)으로 3초 넘게 계속 민다. 왼쪽 위, 오른쪽 위로도 민다.
    const said = new Set();
    async function push(dx, dy, ms) {
      const until = Date.now() + ms;
      let pushed = false;
      while (Date.now() < until) {
        await stick.steer(dx, dy);
        await page.waitForTimeout(110);
        await checkParty('미는 중');
        pushed ||= (await page.evaluate(() => borderProbe.frame.pushingEdge));
        said.add(await page.locator('#gs-feedback').innerText());
      }
      return pushed;
    }
    await walkTo(page, stick, -4.3, -.9, .45);
    const stopped = await push(0, -1, 3200);
    assert(stopped, '물가 끝에서 막힌 것을 알아야 함');
    if (index === 2) {
      const pushing = path.join(out, 'river-push-' + tier + '.png');
      await page.screenshot({ path: pushing });
      shots.push(pushing);
    }
    await push(-.7, -1, 1500);
    await push(.7, -1, 1500);
    await stick.release();
    await page.waitForTimeout(300);
    const frame = await page.evaluate(() => borderProbe.frame);
    assert.equal(frame.near, 'water');
    assert(frame.edge < .62, '물가 끝 가까이에 서 있어야 함 ' + frame.edge);
    await checkParty('멈춘 뒤');
    const hud = await page.evaluate(() => ({ label: document.querySelector('#gs-action').innerText.trim(), disabled: document.querySelector('#gs-action').disabled }));
    assert.equal(hud.label, '물가 관찰경');
    assert.equal(hud.disabled, false);
    // 소리를 꺼도 글로 알린다.
    assert([...said].some(text => /최온이 코를 막았어요.*출 7:21/.test(text)), '냄새 기록 글 ' + JSON.stringify([...said]));
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.bo_riverbank_v1).water.smell)), true);
    if (index === 2) {
      const edge = path.join(out, 'river-edge-' + tier + '.png');
      await page.screenshot({ path: edge });
      shots.push(edge);
    }
    await page.locator('#gs-action').tap();
    await page.getByRole('heading', { name: '붉은 물가' }).waitFor();
    if (index === 2) {
      const lens = path.join(out, 'river-lens-' + tier + '.png');
      await page.screenshot({ path: lens });
      shots.push(lens);
    }
    const record = await playLens(page, tier, readRecord);
    if (index === 1) {
      const done = path.join(out, 'river-lens-done-' + tier + '.png');
      await page.screenshot({ path: done });
      shots.push(done);
    }
    await page.getByRole('button', { name: '다시 걷기', exact: true }).tap();
    // 새로고침 뒤에도 수첩과 관찰경에 기록과 장절이 남는다.
    await page.reload();
    await page.waitForFunction(() => window.borderProbe.frame);
    assert.deepEqual(await readRecord(), record);
    await page.locator('#gs-notes').tap();
    const notes = await page.locator('.gs-sheet-content').innerText();
    assert.match(notes, /냄새 · 강물에서 나쁜 냄새가 나요 · 출 7:21/);
    assert.match(notes, /관찰경 사진 속 물고기 3마리 · 출 7:21/);
    assert.match(notes, /물빛 견본 · 붉은빛 · 출 7:20/);
    if (tier !== 'young') assert.match(notes, /"그 물에서는 악취가 나니"[\s\S]*"하수의 고기가 죽고"[\s\S]*"그 물이 다 피로 변하고"/);
    await page.getByRole('button', { name: '물가 관찰경 기록', exact: true }).tap();
    assert.equal(await page.locator('.fw-photo .fw-ring').count(), 3);
    assert.equal(await page.locator('.fw-cells li[data-done="true"]').count(), 3);
    await page.getByRole('button', { name: '수첩으로', exact: true }).tap();
    await page.getByRole('button', { name: '탐사 계속', exact: true }).tap();
    // 기존 길은 그대로: 갈림길에서 강물 바라보기가 열린다.
    await walkTo(page, stick, -4, .5, .4, 'river');
    await page.getByRole('button', { name: '강물 바라보기', exact: true }).tap();
    assert.equal(await page.locator('#gs-title').innerText(), '피로 변한 나일강');
    assert.deepEqual(errors, []);
    console.log('(가) 강기슭', labels[index], '· 세 인물 물가 끝 멈춤 · 관찰경 두 가지 · 기록', JSON.stringify({ fish: record.fish.length, color: record.color, fishLink: record.fishLink, colorLink: record.colorLink }));
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'fail-river-' + tier + '.png') }).catch(() => {});
    console.error('마지막 화면', await page.locator('body').innerText().catch(() => ''), errors);
    throw error;
  } finally {
    if (stick) await stick.dispose();
    await page.close();
  }
}

// (나) 나일강 부두 잠입 탐험
async function quay(browser, index) {
  const tier = tiers[index];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, quayFile);
  page.setDefaultTimeout(22000);
  const touch = await context.newCDPSession(page);
  const readRecord = () => page.evaluate(i => JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).slots[i].water, index);
  const where = () => page.locator('#world').evaluate(el => ({ ...el.dataset }));
  const stickBox = async () => {
    const r = await page.locator('#stick').boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, reach: Math.min(r.width, r.height) * .4 };
  };
  function partyOk(d, label) {
    const people = [[Number(d.x), Number(d.z)], ...d.party.split(' ').map(p => p.split(',').map(Number))];
    // 부두 앞 땅은 z −3.5 까지다 (그 너머가 강물). 셋 모두 그 앞에 선다.
    people.forEach(([x, z], i) => assert(z > -3.5, label + ' · ' + ['휴', '최온', '온우'][i] + '가 강물 안으로 들어감 ' + JSON.stringify([x, z])));
  }
  const said = new Set();
  async function push(dx, dz, ms) {
    const c = await stickBox();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [c] });
    const until = Date.now() + ms;
    while (Date.now() < until) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + dx * c.reach, y: c.y + dz * c.reach }] });
      await page.waitForTimeout(110);
      partyOk(await where(), '미는 중');
      said.add(await page.locator('#message').innerText());
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  try {
    await page.locator('#age' + index).tap();
    await page.locator('#enter').tap();
    await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
    if (index === 0) {
      // 소리를 끈다. 냄새와 멈춤은 글과 몸짓으로 알린다.
      await page.locator('#pause').tap();
      await page.locator('#panel').getByRole('button', { name: '소리 끄기', exact: true }).tap();
      await page.locator('#panel').getByRole('button', { name: '계속 탐험', exact: true }).tap();
    }
    assert.notEqual(await page.locator('#act').innerText(), '관찰경');
    // 부두와 궁문 사이 물가로 걷고, 강물 쪽으로 계속 민다.
    await push(.55, -1, 3400);
    await push(0, -1, 1500);
    await push(.6, -1, 1400);
    await page.waitForTimeout(250);
    const at = await where();
    partyOk(at, '멈춘 뒤');
    assert.equal(at.z, '-3.10');
    assert.equal(at.near, 'water', '물가에서 관찰경 자리여야 함 ' + JSON.stringify(at));
    assert.equal(await page.locator('#act').innerText(), '관찰경');
    assert([...said].some(text => /최온이 코를 막았다.*출 7:21/.test(text)), '냄새 기록 글 ' + JSON.stringify([...said]));
    assert.equal((await readRecord()).smell, true);
    if (index === 2) {
      const edge = path.join(out, 'quay-edge-' + tier + '.png');
      await page.screenshot({ path: edge });
      shots.push(edge);
    }
    await page.locator('#act').tap();
    assert.equal(await page.locator('#panel-name').innerText(), '붉은 물가');
    const record = await playLens(page, tier, readRecord);
    if (index === 2) {
      const done = path.join(out, 'quay-lens-done-' + tier + '.png');
      await page.screenshot({ path: done });
      shots.push(done);
    }
    await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
    // 새로고침 뒤: 일시정지와 퀘스트 수첩에서 기록을 다시 본다.
    await page.reload();
    assert.deepEqual(await readRecord(), record);
    await page.locator('#enter').tap();
    await page.locator('#quest').tap();
    const notes = await page.locator('#content').innerText();
    assert.match(notes, /냄새 · 강물에서 나쁜 냄새가 나요 · 출 7:21/);
    assert.match(notes, /관찰경 사진 속 물고기 3마리 · 출 7:21/);
    assert.match(notes, /물빛 견본 · 붉은빛 · 출 7:20/);
    await page.locator('#panel').getByRole('button', { name: '물가 관찰경 기록', exact: true }).tap();
    assert.equal(await page.locator('.fw-photo .fw-ring').count(), 3);
    assert.equal(await page.locator('.fw-cells li[data-done="true"]').count(), 3);
    await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
    await page.locator('#adult').tap().catch(() => {});
    assert.deepEqual(errors, []);
    console.log('(나) 부두', labels[index], '· 세 인물 물가 끝 멈춤 · 관찰경 두 가지 · 기록', JSON.stringify({ fish: record.fish.length, color: record.color, fishLink: record.fishLink, colorLink: record.colorLink }));
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'fail-quay-' + tier + '.png') }).catch(() => {});
    console.error('마지막 화면', await page.locator('body').innerText().catch(() => ''), errors);
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    for (const index of [0, 1, 2]) await riverbank(browser, origin, index);
    for (const index of [0, 1, 2]) await quay(browser, index);
    console.log('사진', shots.map(s => path.relative(process.cwd(), s)).join(', '));
    console.log('첫째 재앙 물가 · 두 입구 × 세 나이 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
