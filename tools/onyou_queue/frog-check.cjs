// Assertions live on the queue branch, outside either provider's editable checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function court(page, root, script) {
  const manuscript = await fs.readFile(path.join(root, 'docs/출애굽기/원고/07_개구리가_들어온_집.md'), 'utf8');
  const verses = Object.fromEntries([...manuscript.matchAll(/^\| (8:\d+)(?: \*\*\(지금 파일과 다름\)\*\*)? \| ([^|\r\n]+) \|\r?$/gm)]
    .map(row => [row[1], row[2]]));
  assert.equal(Object.keys(verses).length, 15, '원고 3판의 15개 절을 확인해야 함');
  assert.equal(verses['8:7'], '술객들도 자기 술법대로 이와 같이 행하여 개구리로 애굽 땅에 올라오게 하였더라');
  const allowed = {endingSeen:true, familySeen:true, userOptIn:true};
  const pairs = [['8:7', 'imitate'], ['8:8', 'plea'], ['8:12', 'prayer'], ['8:15', 'refusal']];
  async function mount(tier, saved = null, flags = allowed) {
    await page.goto('about:blank');
    await page.setContent('<html lang="ko"><meta name="viewport" content="width=device-width"><main id="court"></main></html>');
    await page.addScriptTag({path: script});
    await page.evaluate(({tier, saved, verses, flags}) => {
      window.progress = null;
      window.completions = 0;
      window.FrogCourt.open(document.querySelector('#court'), {
        tier, verses, saved, ...flags,
        onChange: state => { window.progress = JSON.parse(JSON.stringify(state)); },
        onComplete: () => { window.completions++; }
      });
    }, {tier, saved, verses, flags});
  }
  async function place(verse, witness) {
    await page.locator('[data-verse="' + verse + '"]').tap();
    await page.locator('[data-witness="' + witness + '"]').tap();
  }
  const count = () => page.evaluate(() => window.completions);
  const closedStates = [{}, ...Object.keys(allowed).map(key => ({...allowed, [key]:false}))];
  for (const flags of closedStates) {
    await mount(2, {restored: true}, flags);
    assert.equal((await page.locator('#court').innerText()).trim(), '', '가족 카드 이전 또는 선택 없이 수첩 내용 노출');
    assert.equal(await page.locator('#court [data-verse]:visible, #court [data-witness]:visible').count(), 0);
    assert.equal(await page.evaluate(() => window.progress), null);
    assert.equal(await count(), 0, '잠긴 수첩이 기록됨');
  }
  for (const [tier, route] of [[0, pairs.slice(1, 2)], [1, pairs.slice(1, 3)], [2, pairs]]) {
    await mount(tier);
    if (tier > 0) {
      for (const [verse] of route) {
        await page.locator(`[data-verse="${verse}"]`).tap();
        assert.ok((await page.locator('#court').innerText()).includes(verses[verse]), '확정 본문 전문 누락 '+verse);
      }
      await place(route[0][0], route[1][1]);
      assert.equal(await count(), 0, '잘못 놓은 증거로 완료됨');
    }
    for (let i = 0; i < route.length; i++) {
      await place(...route[i]);
      if (i < route.length-1) {
        assert.equal(await count(), 0, '아직 모든 목격 위치에 연결하지 않음');
        if (i === 0) {
          const snapshot = await page.evaluate(() => window.progress);
          assert.ok(snapshot, '처음 맞은 위치가 저장되지 않음');
          await mount(tier, snapshot);
        }
      }
    }
    assert.equal(await count(), 1, '연령별 올바른 연결 또는 복원 실패');
    const [verse, witness] = route[route.length-1];
    const last = page.locator('[data-verse="'+verse+'"]');
    const spot = page.locator('[data-witness="'+witness+'"]');
    if (await last.isVisible() && await last.isEnabled() && await spot.isVisible() && await spot.isEnabled()) {
      await place(verse, witness);
    }
    assert.equal(await count(), 1, '완료 결과 중복');
  }
  return '가족 카드 뒤 선택 잠금·원고 3판·세 연령의 증거 배치·오답 교정·복원·중복 방지 통과';
}

async function landing(page, root, script) {
  await page.setContent('<canvas width="240" height="160"></canvas>');
  await page.addScriptTag({path: script});
  const samples = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const ctx = canvas.getContext('2d'), api = window.FrogLanding;
    function frame(surface, progress, reducedMotion = false, flags = {bowlSeen:true, aftermath:false}) {
      ctx.clearRect(0, 0, 240, 160);
      ctx.save();
      ctx.translate(4, 3);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#9f2242';
      ctx.lineWidth = 1.5;
      api.draw(ctx, {surface, progress, x: 116, y: 77, radius: 24, reducedMotion, ...flags});
      const transform = ctx.getTransform();
      const same = ctx.globalAlpha === 0.9 && ctx.globalCompositeOperation === 'source-over' &&
        ctx.lineWidth === 1.5 && ctx.strokeStyle === '#9f2242' && transform.e === 4 && transform.f === 3;
      ctx.restore();
      if (!same) throw Error('호출한 화면의 그리기 상태가 달라짐');
      const rgba = ctx.getImageData(0, 0, 240, 160).data;
      let hash = 2166136261, count = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        // Ignore hue: outlines of the two materials must be different.
        hash = Math.imul(hash ^ rgba[i+3], 16777619);
        if (rgba[i+3]) count++;
      }
      return {hash, count};
    }
    const result = {};
    for (const s of ['water', 'dough']) result[s] = [
      frame(s, 0.2), frame(s, 0.7), frame(s, 0.2), frame(s, 0.2, true),
      frame(s, 0.7, true), frame(s, 1), frame(s, 1, true)
    ];
    result.beforeWater = frame('water', 0.2, false, {});
    result.hiddenBowl = [];
    for (const flags of [{}, {bowlSeen:true}, {bowlSeen:false, aftermath:false}, {bowlSeen:true, aftermath:true}]) {
      for (const reduced of [true, false]) {
        for (const t of [0.2, 0.7]) result.hiddenBowl.push(frame('dough', t, reduced, flags));
      }
    }
    result.unsupported = frame('unknown', 0.3);
    return result;
  });
  for (const s of ['water', 'dough']) {
    const [early, late, repeated, reduced, reducedLater, end, reducedEnd] = samples[s];
    assert.ok(early.count && late.count && reduced.count, '착지 흔적 누락');
    assert.notEqual(early.hash, late.hash, '정상 움직임 없음');
    assert.deepEqual(early, repeated, '같은 프레임이 다름');
    assert.deepEqual(reduced, reducedLater, '축소 모션의 고정 윤곽이 변함');
    assert.equal(end.count + reducedEnd.count, 0, '종료 뒤 흔적이 남음');
  }
  assert.ok(samples.beforeWater.count, '그릇 발견 전 수로의 물결이 없음');
  assert.ok(samples.hiddenBowl.every(sample => sample.count === 0), '그릇 정답 선공개 또는 빈 그릇에 흔적');
  assert.notEqual(samples.water[0].hash, samples.dough[0].hash, '재질별 윤곽이 같음');
  assert.notEqual(samples.water[3].hash, samples.dough[3].hash, '축소 모션 재질 구분 없음');
  assert.equal(samples.unsupported.count, 0, '지원하지 않는 재질');
  return '발견 전·간구 후 그릇 비우기·두 재질·시간 변화·축소 모션·그리기 상태와 끝 프레임 통과';
}

async function main() {
  const [module, root] = process.argv.slice(2);
  const checks = {'frog-court':court, 'frog-landing':landing};
  assert.ok(Object.prototype.hasOwnProperty.call(checks,module));
  const browser = await chromium.launch();
  try {
    const errors = [];
    const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:true});
    page.on('pageerror', e => errors.push(e.message));
    const dir = path.join(root,'web/expedition');
    await page.goto(pathToFileURL(path.join(dir, module+'-preview.html')).href);
    assert.ok(await page.locator('body').innerText(), '빈 미리보기');
    assert.ok(await page.evaluate(name => name === 'frog-court'
      ? typeof window.FrogCourt?.open === 'function' : typeof window.FrogLanding?.draw === 'function', module),
      '미리보기에서 실제 모듈을 불러오지 않음');
    for (const viewport of [{width:360,height:640}, {width:844,height:390}]) {
      await page.setViewportSize(viewport);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), '가로 넘침');
    }
    await page.goto('about:blank');
    const result = await checks[module](page, root, path.join(dir,module+'.js'));
    assert.deepEqual(errors, []);
    console.log(result);
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error.message); process.exitCode=1; });
