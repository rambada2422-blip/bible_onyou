// 크리스마스 최종판 (12-17) · 넷째 재앙 휴의 두 장 사진첩: 맞지 않는 사진에 도장을 짚는 아이 (아이 흉내 7판에서 찾음).
// 도장을 고르면 짚기 판이 사진을 덮어 손가락으로 문지를 수 없다. '반대쪽 보기'로 고센 사진만 보이는 채 날갯짓을 고른
// 8~10세는 '사진을 다시 문질러 봐요'를 보고도 문지를 수 없어 같은 사진만 계속 짚었다 (봇이 1분 넘게 되풀이).
// 이제 맞지 않는 사진을 짚으면 처음에는 두 장이 반씩 보이게, 두 번째부터는 고른 도장의 모습이 보이는 사진이 다 보이게
// 사진을 대신 밀어 준다. 도장은 여전히 아이가 짚어야 찍힌다. 새 문구 없음.
// 1) 고센 사진만 보이는 채 날갯짓: 가운데를 두 번 짚으면 반씩 → 애굽 사진 다 보임 → 세 번째에 애굽 사진에 날갯짓.
// 2) 애굽 사진만 보이는 채 고요: 애굽 쪽을 두 번 짚으면 반씩 → 고센 사진 다 보임 → 고센 사진에 고요.
// 3) 처음 짚은 곳이 맞으면 사진을 밀지 않는다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-stamp-help');
const bundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const root = path.join(__dirname, '../../..');
const key = 'bo_goshen_v1';

function seed(album) {
  const run = {phase:'album', pos:{x:4.4, z:0}, checkpoint:{x:-3.9, z:1.45}, seen:{house:true, field:true}, elapsedMs:60000,
    timeMs:{explore:60000, puzzle:0, reading:0, other:0}, events:[{key:'start', atMs:0}], visited:[], misses:0,
    translated:true, album};
  return {v:1, tier:'young', run, gear:{}, reward:null};
}

async function check(browser, origin, name, pictures, {split, mark, taps, expect}) {
  const photos = [{place:'egypt', id:'bowl', x:.27, y:.75, url:pictures.egypt}, {place:'goshen', id:'bowl', x:.27, y:.75, url:pictures.goshen}];
  const album = {v:1, place:'goshen', focus:null, photos, split, compared:true, mark:null, inking:false, stamp:null, wrong:0, replay:false};
  const context = await browser.newContext({viewport:{width:390, height:844}, hasTouch:true, isMobile:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  context.on('weberror', e => errors.push(e.error().message));
  // 처음 열 때만 심는다. 저장소를 쓸 수 없는 빈 틀(about:blank 등)에서는 건너뛴다.
  await context.addInitScript(([k, value]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(value)); } catch (_) {} }, [key, seed(album)]);
  await context.route(/\/goshen\.html(\?|$)/, r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  try {
    const p = await context.newPage();
    p.setDefaultTimeout(18000);
    p.setDefaultNavigationTimeout(60000);
    await p.goto(origin + '/goshen.html?sound=off', {waitUntil:'domcontentloaded'});
    const saved = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).run.album, key);
    const shot = file => p.screenshot({path:path.join(out, name + '-' + file + '.jpg'), quality:88});
    await p.locator('.ga-photos').waitFor();
    await p.locator('.ga-stickers button[data-mark="' + mark + '"]').tap();
    const layer = p.locator('.ga-ink');
    await layer.waitFor();
    const seen = [];
    for (const [i, x] of taps.entries()) {
      const r = await layer.boundingBox();
      await layer.tap({position:{x:r.width * x, y:r.height * .45}});
      await p.waitForTimeout(250);
      const now = await saved();
      seen.push({x, split:now.split, stamp:now.stamp ? now.stamp.kind + '@' + now.stamp.place : null});
      const want = expect[i];
      assert.equal(now.split, want.split, name + ' ' + (i + 1) + '번째 짚은 뒤 사진 위치 ' + JSON.stringify(seen));
      assert.equal(seen.at(-1).stamp, want.stamp, name + ' ' + (i + 1) + '번째 짚은 뒤 도장 ' + JSON.stringify(seen));
      // 화면의 나눔선도 저장과 같은 자리에 있어야 한다.
      const shown = await p.evaluate(() => document.querySelector('.ga-photos').style.getPropertyValue('--split'));
      assert.equal(shown, want.split + '%', name + ' 화면 나눔선');
      if (!want.stamp) {
        assert.match(await p.locator('.ga-feedback').textContent(), /보였나요|고요했나요/, name + ' 맞지 않는 사진 안내');
        await shot((i + 1) + '-빗나감');
      }
    }
    await p.getByRole('button', {name:'수첩에 끼우기', exact:true}).waitFor();
    await shot('끝-도장');
    assert.deepEqual(errors, []);
    return seen;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const pictures = {};
  for (const place of ['egypt', 'goshen'])
    pictures[place] = 'data:image/jpeg;base64,' + (await fs.readFile(path.join(root, 'web/assets/goshen-album/' + place + '.jpg'))).toString('base64');
  const browser = await chromium.launch({proxy});
  const results = {};
  try {
    const origin = await gameOrigin(browser);
    results.wing = await check(browser, origin, '1-날갯짓', pictures, {split:0, mark:'wing', taps:[.5, .5, .5],
      expect:[{split:50, stamp:null}, {split:100, stamp:null}, {split:100, stamp:'wing@egypt'}]});
    results.still = await check(browser, origin, '2-고요', pictures, {split:100, mark:'still', taps:[.5, .25, .5],
      expect:[{split:50, stamp:null}, {split:0, stamp:null}, {split:0, stamp:'still@goshen'}]});
    results.right = await check(browser, origin, '3-처음에맞음', pictures, {split:50, mark:'wing', taps:[.2],
      expect:[{split:50, stamp:'wing@egypt'}]});
  } finally { await browser.close(); }
  await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
  const line = r => r.map(t => t.split + (t.stamp ? '·' + t.stamp : '')).join('→');
  console.log('날갯짓(고센만 보임) ' + line(results.wing) + ' · 고요(애굽만 보임) ' + line(results.still) + ' · 처음에 맞음 ' + line(results.right));
  console.log('휴의 두 장 사진첩 맞지 않는 사진 도장 도움 · 3건 · no errors');
})().catch(e => { console.error('FAIL', e); process.exitCode = 1; });
