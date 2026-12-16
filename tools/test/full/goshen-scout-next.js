// 크리스마스 최종판 (12-17) · 넷째 재앙 고센 담길: 살핀 곳 앞에서 멈춘 아이 (아이 흉내 6판에서 찾음).
// 앞 재앙에서 넘어온 8~10세 아이는 집 앞에서 '집 살펴보기'를 누른 뒤에도 같은 단추가 계속 빛나,
// 다시 눌러도 '이미 수첩에 표시한 자리예요.'만 보았다 (봇이 1분 넘게 같은 단추를 누름).
// 이제 살피자마자 남은 곳(밭, 둘 다 봤으면 가방)에 주황 화살표가 잠깐 뜨고, 살핀 곳 곁의 단추는 '어디로?'로 돌아가
// 누르면 남은 곳을 가리킨다. 살핀 집을 화면에서 짚어도 남은 곳을 가리킨다.
// 끈 당기기: 8~10세가 세 번 빗나가면 바늘이 밝은 칸 가운데에 멈춰 다음 당김이 맞는다.
// 짐 옮기기 (아이 흉내 7판에서 찾음): 짐을 든 동안 어디서나 빛나는 '가방 살피기'·'다시 들기'만 번갈아 눌러 3분 넘게 밭으로 가지 않았다.
// 이제 짐을 들거나 다시 들면 밭에 주황 화살표가 잠깐 뜨고, 가방을 이미 살핀 쪽에서는 단추가 빛 없는 '어디로?'로 돌아가 누르면 밭을 가리킨다.
// 새 문구 없음.
// 입체(소프트웨어 WebGL, 앞 재앙에서 넘어온 주소)와 가벼운 그림 지도(WebGL 없음) 두 가지로 본다.
// 조작은 화면 터치와 이동 막대로 한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const {joystick, walkTo} = require('../mobile-stick');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-scout-next');
const bundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];

// 게임의 판단은 바꾸지 않고, 걸은 자리와 화살표가 가리킨 곳만 적는다.
function probe() {
  const seen = window.borderProbe = {frame:null, points:[], game:null, canvas:null};
  Object.defineProperty(window, 'GoshenWorld', {configurable:true, set(world) {
    const create = world.create;
    Object.defineProperty(window, 'GoshenWorld', {configurable:true, writable:true, value:{...world,
      create(canvas, options) {
        const original = options.onFrame;
        const game = create(canvas, {...options, onFrame(frame) { seen.frame = frame; return original(frame); }});
        const pointTo = game.pointTo;
        game.pointTo = function (target, ...args) { seen.points.push(target.label); return pointTo.call(this, target, ...args); };
        seen.game = game; seen.canvas = canvas;
        return game;
      }
    }});
  }});
}

async function pass(browser, origin, mode) {
  const context = await browser.newContext({viewport:{width:390, height:844}, hasTouch:true, isMobile:true, deviceScaleFactor:1, locale:'ko-KR'});
  await context.addInitScript(probe);
  await context.route(/\/goshen\.html(\?|$)/, r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  const errors = [];
  context.on('weberror', e => errors.push(e.error().message));
  const p = await context.newPage();
  p.setDefaultTimeout(18000);
  p.setDefaultNavigationTimeout(60000);
  const act = p.locator('#gs-action');
  const tap = name => p.getByRole('button', {name, exact:typeof name === 'string'}).tap();
  const run = () => p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run);
  const points = () => p.evaluate(() => window.borderProbe.points.slice());
  const shot = name => p.screenshot({path:path.join(out, mode + '-' + name + '.jpg'), quality:88});
  // 화살표가 새로 하나 더 떠서 그곳을 가리킬 때까지 기다린다.
  async function pointed(before, label, why) {
    await p.waitForFunction(n => window.borderProbe.points.length > n, before, {timeout:5000})
      .catch(async () => { await shot('실패-' + why); throw new Error(why + ': 화살표가 뜨지 않음 · ' + JSON.stringify(await points())); });
    assert.equal((await points()).at(-1), label, why);
  }
  async function quietButton(why) {
    await p.waitForFunction(() => document.getElementById('gs-action').textContent.trim() === '어디로?', null, {timeout:5000})
      .catch(async () => { await shot('실패-' + why); throw new Error(why + ': 단추가 ' + JSON.stringify(await act.textContent())); });
    assert.equal(await act.getAttribute('data-near'), 'false', why + ': 단추가 빛나면 안 됨');
  }
  const feedback = () => p.locator('#gs-feedback').textContent().then(t => t.trim());
  // 안내 글은 다음 화면을 그릴 때 바뀐다.
  async function told(text, why) {
    await p.waitForFunction(t => document.getElementById('gs-feedback').textContent.trim() === t, text, {timeout:3000})
      .catch(async () => { await shot('실패-' + why); throw new Error(why + ': 안내 글 ' + JSON.stringify(await feedback())); });
  }
  const result = {mode};
  try {
    if (mode === 'arrival') {
      // 셋째 재앙 끝의 '넷째 재앙 · 고센 담길로'가 여는 주소와 같다.
      await p.goto(origin + '/goshen.html?tier=young&sound=off', {waitUntil:'domcontentloaded'});
    } else {
      await p.goto(origin + '/goshen.html', {waitUntil:'domcontentloaded'});
      await tap('소리 끄기'); await tap('가벼운 그림 지도'); await tap(/8.*10세/);
      await p.locator('.gs-paper').waitFor();
    }
    await p.waitForFunction(() => window.borderProbe.frame);
    const stick = await joystick(p);
    try {
      // 1. 집 앞: 살피기 전에는 빛나는 '집 살펴보기'
      await walkTo(p, stick, -4.8, 0);
      await act.filter({hasText:'집 살펴보기'}).waitFor();
      assert.equal(await act.getAttribute('data-near'), 'true', '살피기 전 집 앞 단추는 빛남');
      let before = (await points()).length;
      await act.tap();
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.seen.house);
      // 2. 살피자마자 밭에 화살표가 뜬다
      await pointed(before, '밭', '집을 살핀 뒤 밭을 가리킴');
      // 3. 그 자리에 서 있어도 단추는 '어디로?'로 돌아간다
      await quietButton('살핀 집 곁');
      assert.equal(await p.evaluate(() => window.borderProbe.frame.near), 'house', '아직 집 곁에 서 있음');
      await p.waitForTimeout(250);
      await shot('1-집-살핀-뒤');
      // 4. 눌러도 '이미 수첩에 표시한 자리'가 아니라 밭을 가리킨다
      before = (await points()).length;
      await act.tap();
      await pointed(before, '밭', '살핀 집 곁에서 어디로?');
      await told('밭 쪽으로 걸어가서 다시 눌러요.', '살핀 집 곁에서 어디로?');
      if (mode === 'arrival') {
        // 5. 살핀 집을 화면에서 짚어도 밭을 가리킨다
        const spot = await p.evaluate(() => {
          const v = window.borderProbe.game.project(-4.7, -1.51, 2.2), r = window.borderProbe.canvas.getBoundingClientRect();
          return {x:r.left + v.x * r.width, y:r.top + v.y * r.height};
        });
        before = (await points()).length;
        await p.touchscreen.tap(spot.x, spot.y);
        await pointed(before, '밭', '살핀 집을 짚음');
        await p.waitForTimeout(200);
        assert(!(await feedback()).includes('이미 수첩에 표시한 자리'), '살핀 집을 짚어도 막히지 않음');
      }
      // 6. 밭: 살피기 전에는 빛나는 '밭 살펴보기', 살피면 두 곳이 끝나 가방을 가리킨다
      const start = Date.now();
      await walkTo(p, stick, 4.5, 0);
      result.toField = Date.now() - start;
      await act.filter({hasText:'밭 살펴보기'}).waitFor();
      assert.equal(await act.getAttribute('data-near'), 'true', '살피기 전 밭 곁 단추는 빛남');
      before = (await points()).length;
      await act.tap();
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.phase === 'load');
      await pointed(before, '가방', '두 곳을 살핀 뒤 가방을 가리킴');
      await quietButton('살핀 밭 곁');
      await p.waitForTimeout(250);
      await shot('2-밭-살핀-뒤');
      before = (await points()).length;
      await act.tap();
      await pointed(before, '가방', '살핀 밭 곁에서 어디로?');
      await told('가방 쪽으로 걸어가서 다시 눌러요.', '살핀 밭 곁에서 어디로?');
      // 7. 가방으로 가면 다음 일(짐 들어 올리기)이 그대로 이어진다
      await walkTo(p, stick, 0, 1.4);
      await act.filter({hasText:'짐 들어 올리기'}).waitFor();
      const saved = await run();
      assert.deepEqual(saved.seen, {house:true, field:true});
      assert.equal(saved.phase, 'load');
      // 8. 끈 당기기: 바늘이 밝은 칸 밖일 때 세 번 당기면(8~10세) 바늘이 밝은 칸 가운데에 멈추고, 다음 당김이 맞는다.
      //    (빗나가면 바늘이 처음부터 다시 움직여, 아주 빨리 연타하거나 일정한 박자로 누르는 아이는 늘 밖에서 눌렀다.)
      await act.tap();
      await p.locator('#gs-timing').waitFor({state:'visible'});
      for (let miss = 1; miss <= 3; miss++) {
        const before = (await run()).misses || 0;
        // 바늘이 밝은 칸 밖에 보이는 바로 그 화면에서 누른다 (게임은 마지막으로 보인 눈금으로 판정한다).
        await p.evaluate(() => new Promise((done, fail) => {
          const until = performance.now() + 10000;
          (function look() {
            const needle = document.querySelector('.gs-needle').getBoundingClientRect(), target = document.querySelector('.gs-target').getBoundingClientRect();
            const x = needle.x + needle.width / 2;
            if (x < target.x - 8 || x > target.x + target.width + 8) { document.getElementById('gs-action').click(); return done(); }
            if (performance.now() > until) return fail(new Error('바늘이 밝은 칸 밖으로 나가지 않음'));
            requestAnimationFrame(look);
          })();
        }));
        await p.waitForFunction(n => (JSON.parse(localStorage.getItem('bo_goshen_v1')).run.misses || 0) > n, before, {timeout:5000});
        assert.equal((await run()).phase, 'load', miss + '번째 빗나감 뒤에도 아직 싣는 중');
      }
      // 1.5초 동안 매 화면 바늘이 밝은 칸 가운데(3px 안)에 있어야 한다.
      const rest = await p.evaluate(() => new Promise(done => {
        const until = performance.now() + 1500; let frames = 0, off = 0, worst = 0;
        (function look() {
          const needle = document.querySelector('.gs-needle').getBoundingClientRect(), target = document.querySelector('.gs-target').getBoundingClientRect();
          const d = Math.abs(needle.x + needle.width / 2 - (target.x + target.width / 2));
          frames++; worst = Math.max(worst, d); if (d > 3) off++;
          if (performance.now() > until) return done({frames, off, worst});
          requestAnimationFrame(look);
        })();
      }));
      if (rest.off) { await shot('실패-바늘이-멈추지-않음'); }
      assert.equal(rest.off, 0, '세 번 빗나간 뒤 바늘이 밝은 칸 가운데에 멈춤 ' + JSON.stringify(rest));
      await shot('3-세번-빗나간-뒤-바늘');
      before = (await points()).length;
      await act.filter({hasText:'끈 당기기'}).tap();
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.phase === 'carry', null, {timeout:5000});
      result.strap = {misses:(await run()).misses, frames:rest.frames, worst:+rest.worst.toFixed(1)};
      // 9. 짐을 들자마자 밭에 화살표가 뜬다.
      await pointed(before, '밭', '짐을 든 뒤 밭을 가리킴');
      // 10. 짐을 든 자리에서는 아직 그쪽 가방을 살피지 않아 '가방 살피기'가 빛난다. 살피면 '다시 들기'.
      const side = await p.evaluate(() => window.borderProbe.frame.region === 'egypt' ? 'packEgypt' : 'packGoshen');
      await act.filter({hasText:'가방 살피기'}).waitFor();
      assert.equal(await act.getAttribute('data-near'), 'true', '짐을 든 자리의 가방 살피기는 빛남');
      await act.tap();
      await p.waitForFunction(k => JSON.parse(localStorage.getItem('bo_goshen_v1')).run[k] === true, side, {timeout:5000});
      await act.filter({hasText:'다시 들기'}).waitFor();
      // 11. 다시 들면 밭에 화살표가 뜨고, 이미 가방을 살핀 쪽이라 단추는 빛 없는 '어디로?'로 돌아간다.
      before = (await points()).length;
      await act.tap();
      await pointed(before, '밭', '다시 든 뒤 밭을 가리킴');
      await quietButton('가방을 살핀 쪽에서 짐을 든 채');
      await p.waitForTimeout(250);
      await shot('4-가방-살핀-뒤');
      // 12. 눌러도 가방 살피기를 되풀이하지 않고 밭을 가리킨다.
      before = (await points()).length;
      await act.tap();
      await pointed(before, '밭', '짐을 든 채 어디로?');
      await told('밭 쪽으로 걸어가서 다시 눌러요.', '짐을 든 채 어디로?');
      assert.equal((await run()).phase, 'carry', '어디로?는 짐을 내려놓지 않음');
      // 13. 밭으로 가면 짐을 내려놓고 휴의 카메라가 열린다.
      const carried = Date.now();
      await walkTo(p, stick, 4.5, 0);
      await act.filter({hasText:'짐 내려놓기'}).waitFor();
      result.carry = {side, toField:Date.now() - carried};
      await act.tap();
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.phase === 'album', null, {timeout:5000});
      await p.locator('.ga-scene canvas').waitFor();
    } finally { await stick.dispose(); }
    assert.deepEqual(errors, []);
    result.points = await points();
    return result;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const results = [];
  for (const [mode, args] of [['arrival', GL], ['paper', ['--disable-webgl']]]) {
    const browser = await chromium.launch({proxy, args});
    try {
      const origin = await gameOrigin(browser);
      const result = await pass(browser, origin, mode);
      results.push(result);
      console.log(mode === 'arrival' ? '입체 (앞 재앙에서 넘어옴)' : '가벼운 그림 지도', '· 집 살핀 뒤 단추 어디로?·밭 화살표 · 밭 살핀 뒤 가방 화살표 · 밭까지 ' + (result.toField / 1000).toFixed(1) + '초 · 화살표 ' + result.points.join('→') + ' · 끈 ' + result.strap.misses + '번 빗나간 뒤 바늘 멈춤(' + result.strap.frames + '화면, 최대 ' + result.strap.worst + 'px) → 짐 듦 · 밭 화살표 → 가방 살핀(' + result.carry.side + ') 뒤 어디로?·밭 화살표 → 밭까지 ' + (result.carry.toField / 1000).toFixed(1) + '초 → 짐 내려놓기·카메라');
    } finally { await browser.close(); }
  }
  await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
  console.log('고센 담길 살핀 곳 다음 안내 · ' + results.length + '건 · no errors');
})().catch(e => { console.error('FAIL', e); process.exitCode = 1; });
