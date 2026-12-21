// 크리스마스 최종판 고침 101 (12-19) · 옛 사파리 (iOS·iPadOS 15)는 그림 틀에 맞춘 단위 cqw·cqh를 모른다.
// 고치기 전에는 그런 휴대폰에서 그림 위 동그라미(.hot)와 살펴볼 곳(.look-target)의 자리 계산이 통째로 무효가 되어
// 0×0으로 왼쪽 위에 몰렸다 (호렙의 양을 눌러도 아무 일이 없음). 크롬에서 옛 사파리를 흉내 낸다:
// CSS의 cq 단위를 크롬이 모르는 단위로 바꾸고 container-type을 지우며, CSS.supports가 cq 단위를 모른다고 답하게 한다.
// ① 시험 틀: 고친 CSS 17곳 (app.css 동그라미·살펴볼 곳, palace-watch.css 우박 확대경 사진, pillar-trail.css 확대 원,
//    expedition/field.css 원정 안내 그림 8곳)을 세 화면 크기에서 최신과 옛 흉내로 재어 0.5px 안에서 같아야 한다.
//    최신 브라우저에서는 새 스크립트 web/js/cq-fallback.js가 아무것도 적지 않는다.
//    새 스크립트를 막은 옛 흉내에서는 동그라미가 실제로 무너진다 (흉내가 옛 사파리를 제대로 따라 하는지 확인).
// ② 묶은 한 파일 dist/preview.html로 첫 화면부터 호렙 '양 떼 살펴보기'까지 가서, 옛 흉내에서도 살펴볼 곳 상자가
//    최신과 1px 안에서 같고 양을 각각 누를 수 있으며, 실제로 양을 눌러 양 떼를 찾는다.
// ③ 묶은 두 파일 (dist/preview.html, dist/expedition.html)에 새 스크립트가 한 번씩 들어 있다.
// node tools/build.js && node tools/test/full/old-safari-units.js [화면 사진 폴더]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { collectBrickPair } = require('../bondage-field');

const root = path.resolve(__dirname, '../../..');
const out = path.resolve(process.argv[2] || 'dist/check/old-safari-units');
fs.mkdirSync(out, { recursive: true });

// 사파리 15가 모르는 단위·속성을 크롬도 모르게 바꾼다.
function oldSafariCss(css) {
  return css.replace(/(\d)(cqw|cqh|cqi|cqb|cqmin|cqmax)\b/g, '$1zz$2').replace(/container-type\s*:/g, 'x-container-type:');
}
function noContainerSupport() {
  const supports = CSS.supports.bind(CSS);
  CSS.supports = function (a, b) {
    const text = String(a) + ' ' + String(b === undefined ? '' : b);
    if (/cq(w|h|i|b|min|max)\b|container-type|container\s*:/.test(text)) return false;
    return supports(a, b);
  };
}
async function contextFor(browser, mode, viewport, blockFallback) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  if (mode === 'old') {
    await context.addInitScript(noContainerSupport);
    await context.route(/\.css(\?.*)?$/, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: oldSafariCss(await response.text()),
        headers: { ...response.headers(), 'content-type': 'text/css; charset=utf-8' } });
    });
    // 묶은 한 파일은 CSS가 <style> 안에 있다. 그림·소리 자료는 건드리지 않는다.
    await context.route(/\/preview\.html(\?.*)?$/, async route => {
      const response = await route.fetch();
      const html = (await response.text()).replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, block => oldSafariCss(block));
      await route.fulfill({ response, body: html,
        headers: { ...response.headers(), 'content-type': 'text/html; charset=utf-8' } });
    });
  }
  if (blockFallback) await context.route(/cq-fallback\.js(\?.*)?$/, route => route.abort());
  return context;
}

// 고친 CSS가 닿는 요소를 게임과 같은 틀(.hot-layer·.hail-loupe·원정 .stage) 안에 둔다.
const FIXTURE = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/app.css"><link rel="stylesheet" href="/css/palace-watch.css">
<link rel="stylesheet" href="/css/pillar-trail.css"><link rel="stylesheet" href="/expedition/field.css">
<script src="/js/cq-fallback.js"></script>
<style>body{margin:0;overflow:auto;height:auto} .probe{position:relative;margin:6px;display:block}</style></head><body>
<div class="probe" style="width:340px;height:300px"><div class="hot-layer">
 <button class="hot" id="hot-a" style="--dx:-120;--dy:80"></button>
 <button class="hot" id="hot-b" style="--dx:200;--dy:-250"></button>
 <button class="look-target" id="look-a" style="--dx:-100;--dy:60;--w:300;--h:200"></button>
 <button class="look-target" id="look-b" style="--dx:300;--dy:-300;--w:120;--h:90"></button>
 <div class="pr-zoom" id="zoom"><div></div><span>확대</span></div>
</div></div>
<div class="probe palace-picture" data-hail-view="field" style="width:320px;height:240px"><div class="hail-loupe">
 <span class="hail-glass" style="left:40%;top:50%;--sample-x:-40%;--sample-y:-50%"><img id="hail" alt=""
  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='60'/%3E"></span>
</div></div>
<div class="guided"><section class="stage ridge-review" id="field" style="width:330px;height:320px">
 <div class="guide-pile" id="pile"></div>
 <div class="guide-silhouette" id="sil" style="position:absolute;left:10%;top:20%"></div>
 <div class="guide-load" style="position:absolute;left:30%;top:60%;width:40px;height:20px"><svg id="load" viewBox="0 0 10 6"></svg></div>
 <div class="guide-bed" style="position:absolute;left:60%;top:60%;width:40px;height:20px"><svg id="bed" viewBox="0 0 10 6"></svg></div>
 <div style="position:absolute;left:20%;top:85%;width:30px;height:10px"><div class="guide-fresh" id="fresh"></div></div>
 <div class="guide-lens" style="position:absolute;left:70%;top:85%;width:30px;height:30px"><div class="guide-plate" id="plate"></div></div>
 <p class="place-tag" id="tag">시내산 아래</p>
 <p class="meter" id="meter">기록 1/3</p>
 <div class="ridge-badge" style="position:absolute;left:40%;top:30%"><span class="ridge-mark" id="mark"></span></div>
</section></div>
</body></html>`;

function measureFixture() {
  const box = id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
  const px = text => (String(text).match(/-?\d+(?:\.\d+)?px/g) || []).map(parseFloat);
  const style = (id, prop, pseudo) => getComputedStyle(document.getElementById(id), pseudo || null)[prop];
  const frames = [...document.querySelectorAll('.hot-layer, .hail-loupe, .stage')];
  return {
    values: {
      '동그라미 가 (.hot)': box('hot-a'), '동그라미 나 (.hot)': box('hot-b'),
      '살펴볼 곳 가 (.look-target)': box('look-a'), '살펴볼 곳 나 (.look-target)': box('look-b'),
      '불 기둥 확대 원 (.pr-zoom)': box('zoom'), '우박 확대경 사진 (.hail-glass img)': box('hail'),
      '벽돌 더미 그림자 (.guide-pile)': px(style('pile', 'boxShadow')), '벽돌 더미 윗단 (.guide-pile:after)': px(style('pile', 'bottom', '::after')),
      '사람 그림자 (.guide-silhouette)': px(style('sil', 'boxShadow')),
      '짐 그림 (.guide-load svg)': box('load'), '자리 그림 (.guide-bed svg)': box('bed'),
      '새 단서 그림 (.guide-fresh)': box('fresh'), '렌즈 판 (.guide-plate)': box('plate'),
      '장소 이름표 글자 (.place-tag)': px(style('tag', 'fontSize')), '기록 칸 글자 (.meter)': px(style('meter', 'fontSize')),
      '고갯마루 표 (.ridge-mark)': box('mark')
    },
    written: frames.filter(frame => frame.style.getPropertyValue('--cqw')).length,
    frames: frames.length
  };
}
function differences(a, b, tolerance) {
  const bad = [];
  for (const [name, list] of Object.entries(a)) {
    const other = b[name];
    if (!other || other.length !== list.length || list.some((v, i) => !(Math.abs(v - other[i]) <= tolerance))) {
      const show = values => JSON.stringify((values || []).map(v => Math.round(v * 10) / 10));
      bad.push({ name, text: `${name}: 최신 ${show(list)} · 옛 흉내 ${show(other)}` });
    }
  }
  return bad;
}

async function fixture(browser, origin, mode, viewport, blockFallback) {
  const context = await contextFor(browser, mode, viewport, blockFallback);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(origin + '/cq-probe.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: FIXTURE }));
  await page.goto(origin + '/cq-probe.html');
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const result = await page.evaluate(measureFixture);
  await context.close();
  assert.deepEqual(errors, [], `${mode} 시험 틀 실행 오류`);
  return result;
}

async function horeb(browser, origin, mode) {
  const context = await contextFor(browser, mode, { width: 390, height: 844 }, false);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  const errors = [], logged = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') logged.push(m.text()); });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const next = page.locator('.sheet-foot .btn.onpaper');
  async function advanceTo(selector) {
    for (let step = 0; step < 20; step++) {
      if (await page.locator(selector).count()) return;
      await collectBrickPair(page);
      await next.click();
    }
    throw new Error('지정한 화면에 도착하지 못함 ' + selector);
  }
  try {
    await page.goto(origin + '/preview.html');
    await click('탐험 시작');
    await page.locator('.tier').first().click();
    await click('출발 준비 완료');
    await page.locator('.node.play').first().click();
    await page.getByRole('button', { name: '짓고 있는 성 살펴보기' }).waitFor();
    const wall = await page.locator('.by-pin[data-spot="wall"]').boundingBox();
    await page.touchscreen.tap(wall.x + wall.width / 2, wall.y + wall.height / 2);
    await advanceTo('.q-prompt');
    const correct = await page.evaluate(() => BO.content.scenes['EX-00'].gates.t1[0].options.find(c => c.ok).label);
    await click(correct);
    await click('관문 통과');
    await click('다음');
    await click('다음 목적지 정하기');
    await click('모세');
    const target = page.getByRole('button', { name: '양 떼 살펴보기', exact: true });
    await target.waitFor();
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const layer = await page.locator('.hot-layer').first().evaluate(el => ({
      width: el.getBoundingClientRect().width, cqw: el.style.getPropertyValue('--cqw'), cqh: el.style.getPropertyValue('--cqh')
    }));
    const boxes = await page.locator('.look-target').evaluateAll(list => list.map(b => {
      const r = b.getBoundingClientRect();
      return { name: b.getAttribute('aria-label'), box: [r.x, r.y, r.width, r.height] };
    }));
    const sheep = await page.locator('#ex01-sheep > g').evaluateAll(groups => groups.map(g => {
      const r = g.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      return { x, y, canTap: !!document.elementFromPoint(x, y)?.classList.contains('look-target') };
    }));
    await page.screenshot({ path: path.join(out, `${mode}-1-horeb.png`) });
    const animal = sheep[sheep.length - 1];
    await page.touchscreen.tap(animal.x, animal.y);
    const narr = await page.locator('.sheet .narr').innerText();
    const left = await target.count();
    await page.screenshot({ path: path.join(out, `${mode}-2-flock.png`) });
    return { layer, boxes, sheep, narr, left, errors, logged };
  } finally {
    await context.close();
  }
}

(async () => {
  // ③ 묶은 파일에 새 스크립트가 한 번씩 들어 있다.
  const marker = "css.supports('width', '1cqw')";
  for (const file of ['dist/preview.html', 'dist/expedition.html']) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(text.split(marker).length - 1, 1, `${file}에 옛 사파리 단위 보충 스크립트가 한 번 들어 있어야 한다`);
  }
  const browser = await chromium.launch({ proxy });
  const origin = await gameOrigin(browser);
  try {
    // ① 시험 틀: 세 화면 크기 (세로, 가로, 낮은 세로의 확대 원 규칙).
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 360, height: 520 }]) {
      const size = viewport.width + '×' + viewport.height;
      const modern = await fixture(browser, origin, 'native', viewport, false);
      const old = await fixture(browser, origin, 'old', viewport, false);
      assert.equal(modern.written, 0, `${size} 최신 브라우저에서는 보충 스크립트가 틀 크기를 적지 않는다`);
      assert.equal(old.written, old.frames, `${size} 옛 흉내에서는 틀 ${old.frames}개에 모두 크기를 적는다`);
      const bad = differences(modern.values, old.values, 0.5).map(item => item.text);
      assert.deepEqual(bad, [], `${size} 옛 흉내에서도 최신과 같은 자리·크기여야 한다`);
      console.log(`${size} · 고친 CSS 17곳을 지닌 요소 ${Object.keys(modern.values).length}개가 옛 흉내에서도 최신과 0.5px 안에서 같음 (틀 ${old.frames}개)`);
    }
    // 흉내가 옛 사파리처럼 실제로 무너지는지: 보충 스크립트를 막으면 동그라미와 살펴볼 곳이 최신과 달라야 한다.
    {
      const viewport = { width: 390, height: 844 };
      const modern = await fixture(browser, origin, 'native', viewport, false);
      const broken = await fixture(browser, origin, 'old', viewport, true);
      const collapsed = differences(modern.values, broken.values, 5).map(item => item.name);
      for (const name of ['동그라미 가 (.hot)', '동그라미 나 (.hot)', '살펴볼 곳 가 (.look-target)', '살펴볼 곳 나 (.look-target)', '우박 확대경 사진 (.hail-glass img)']) {
        assert(collapsed.includes(name), `보충 스크립트 없이 옛 흉내에서는 ${name}이(가) 무너져야 흉내가 맞다`);
      }
      console.log(`보충 스크립트를 막은 옛 흉내 · ${collapsed.length}곳이 최신과 5px 넘게 다름 (흉내가 옛 사파리처럼 무너짐)`);
    }
    // ② 묶은 한 파일로 호렙 양 떼까지.
    const modern = await horeb(browser, origin, 'native');
    const old = await horeb(browser, origin, 'old');
    assert.deepEqual(modern.errors, [], '최신 실행 오류');
    assert.deepEqual(old.errors, [], '옛 흉내 실행 오류');
    assert.deepEqual(old.logged.filter(text => !modern.logged.includes(text)), [], '옛 흉내에서 새로 생긴 오류 기록이 없다');
    assert.equal(modern.layer.cqw, '', '최신 브라우저에서는 그림 틀에 크기를 적지 않는다');
    assert.equal(old.layer.cqw, old.layer.width / 100 + 'px', '옛 흉내에서는 그림 틀 폭의 1%를 적는다');
    assert(modern.boxes.length > 0 && old.boxes.length === modern.boxes.length, '살펴볼 곳 개수가 같다');
    for (const [i, item] of modern.boxes.entries()) {
      const other = old.boxes[i];
      assert.equal(other.name, item.name);
      assert(item.box[2] >= 44 && item.box[3] >= 44, `${item.name} 누르는 영역 ${item.box[2]}×${item.box[3]}`);
      assert(item.box.every((v, k) => Math.abs(v - other.box[k]) <= 1), `${item.name} 옛 흉내 ${other.box.map(Math.round)} · 최신 ${item.box.map(Math.round)}`);
    }
    for (const run of [modern, old]) {
      assert(run.sheep.length > 1 && run.sheep.every(animal => animal.canTap), '그림에 보이는 양을 각각 누를 수 있어야 한다');
      assert.match(run.narr, /양 떼/, '양을 누르면 양 떼를 찾는다');
      assert.equal(run.left, 0, '찾은 뒤 살펴볼 곳이 닫힌다');
    }
    const look = old.boxes.map(b => `${b.name} ${b.box.map(Math.round).join(',')}`).join(' / ');
    console.log(`묶은 한 파일 호렙 · 옛 흉내 살펴볼 곳 ${look} (최신과 1px 안), 양 ${old.sheep.length}마리 모두 누를 수 있고 눌러서 양 떼를 찾음`);
    console.log('옛 사파리 컨테이너 단위 보충 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error('옛 사파리 컨테이너 단위 시험 실패 · ' + error.message);
  process.exitCode = 1;
});
