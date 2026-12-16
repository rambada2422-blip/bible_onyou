/* 수첩 모형(고센 수레 퍼즐)의 빈 수레와 실은 수레 (GPT 최종 품질 검증 P2-2, 12-17).
 * 배포한 한 파일(dist/expedition.html#road-goshen)을 연다. 마을에서 모형을 편 기록이라 2D 수레 지도부터 열린다.
 * 지도 캔버스의 data-cart(수레 앞 벽돌 윗면 자리의 화소 좌표, 실음, 고리)를 읽고 그 자리의 실제 화소를 잰다.
 *   1. 8~10세 · 390×844 · 소리 끔 · 움직임 허용: 작업대에서 흙을 다져 실으면 수레를 두르는 금빛 고리가 한 번 켜졌다 꺼진다 (0.18초).
 *      실은 벽돌 윗면이 빈 수레의 같은 자리보다 밝기 40 이상 밝다 (한 장으로 구별). 이름표가 그 자리를 덮지 않는다.
 *      도움을 눌러도, 되돌려 빈 수레가 되어도 고리가 다시 켜지지 않고, 다시 실으면 그때 한 번 더 켜진다.
 *   2. 14~19세 · 320×568 · 동작 줄이기: 고리 없이 정지 화면만으로 같은 밝기 차이.
 * 휴대폰 실기기가 아닌 Chromium 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-cart-load'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy });
  const results = [];
  try {
    async function open({ size, tier, reducedMotion }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 2, offline: true, reducedMotion });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((tier) => {
        localStorage.clear();
        localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier, sound: false, slots: {} }));
        localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({ v: 1, step: 'puzzle', pos: { x: -7, z: -0.2 }, seen: ['yard'], at: 1 }));
      }, tier);
      await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
      await p.locator('#road').waitFor();
      await p.waitForFunction(() => document.getElementById('rd-world').dataset.cart);
      assert(await p.locator('#village-shell').isHidden(), '모형을 편 기록은 수레 지도부터');
      // 고리가 켜진 횟수와 켜져 있던 시간
      await p.evaluate(() => {
        const c = document.getElementById('rd-world');
        window.cartLog = { glows: 0, on: false, since: 0, lengths: [] };
        new MutationObserver(() => {
          const m = JSON.parse(c.dataset.cart || 'null'), on = !!(m && m.glow);
          if (on && !cartLog.on) { cartLog.glows++; cartLog.since = performance.now(); }
          if (!on && cartLog.on) cartLog.lengths.push(Math.round(performance.now() - cartLog.since));
          cartLog.on = on;
        }).observe(c, { attributes: true, attributeFilter: ['data-cart'] });
      });
      return { context, p, errors };
    }
    // 수레 앞 벽돌 윗면 자리의 3×3 화소 평균 밝기. 그 자리를 이름표가 덮지 않는지도 본다.
    const sample = (p) => p.evaluate(() => {
      const c = document.getElementById('rd-world'), m = JSON.parse(c.dataset.cart), tags = JSON.parse(c.dataset.tags || 'null') || {};
      const d = c.getContext('2d').getImageData(m.x - 1, m.y - 1, 3, 3).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4, ratio = c.width / c.getBoundingClientRect().width, x = m.x / ratio, y = m.y / ratio;
      const covered = Object.values(tags).filter(Boolean).some((t) => x >= t.l && x <= t.r && y >= t.t && y <= t.b);
      return { loaded: m.loaded, glow: m.glow, lum: Math.round((0.299 * r + 0.587 * g + 0.114 * b) / n), rgb: [r, g, b].map((v) => Math.round(v / n)), covered };
    });
    const button = (p, name) => p.getByRole('button', { name, exact: true });
    async function load(p) {
      await p.locator('#rd-act').click();
      await button(p, '손으로 고르게 누르기').click();
      for (let j = 0; j < 3; j++) await button(p, '흙을 한 겹 누르기').click();
      await p.waitForFunction(() => JSON.parse(document.getElementById('rd-world').dataset.cart).loaded);
    }
    const log = (p) => p.evaluate(() => ({ ...cartLog }));
    async function toBench(p) {
      await p.keyboard.press('ArrowRight');
      await p.waitForFunction(() => { const r = JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || 'null'); return r && r.s.turn === 1; });
      await p.waitForTimeout(300);
    }

    /* 1. 8~10세 · 390×844 · 움직임 허용 */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, tier: 0, reducedMotion: 'no-preference' });
      await toBench(p);
      const empty = await sample(p);
      assert.equal(empty.loaded, false);
      assert(!empty.covered, '빈 수레 자리를 이름표가 덮지 않는다');
      await p.screenshot({ path: path.join(out, '01-빈수레-390.png') });
      await load(p);
      await p.waitForFunction(() => cartLog.glows === 1 && !cartLog.on, null, { timeout: 5000 });
      let l = await log(p);
      assert(l.lengths[0] >= 60 && l.lengths[0] <= 700, '실은 순간의 고리는 잠깐 (0.18초 · 잰 값 ' + l.lengths[0] + 'ms)');
      const full = await sample(p);
      assert.equal(full.loaded, true);
      assert(!full.covered, '실은 수레 자리를 이름표가 덮지 않는다');
      assert(full.lum - empty.lum >= 40, '실은 벽돌 윗면이 빈 수레보다 밝기 40 이상 밝다 ' + JSON.stringify({ empty, full }));
      await p.screenshot({ path: path.join(out, '02-실은수레-390.png') });
      await p.waitForTimeout(900);
      assert.equal((await log(p)).glows, 1, '고리는 되풀이되지 않는다');
      await p.locator('#rd-hint').click();
      await p.waitForTimeout(600);
      assert.equal((await log(p)).glows, 1, '도움을 눌러도 고리가 다시 켜지지 않는다');
      await p.locator('#rd-undo').click();
      await p.waitForFunction(() => !JSON.parse(document.getElementById('rd-world').dataset.cart).loaded);
      await p.waitForTimeout(600);
      assert.equal((await log(p)).glows, 1, '되돌려 빈 수레가 되어도 고리가 켜지지 않는다');
      const back = await sample(p);
      assert(Math.abs(back.lum - empty.lum) <= 6, '되돌리면 빈 수레 모양으로 돌아온다 ' + JSON.stringify({ empty, back }));
      await load(p);
      await p.waitForFunction(() => cartLog.glows === 2 && !cartLog.on, null, { timeout: 5000 });
      l = await log(p);
      assert(l.lengths[1] <= 700, '다시 실을 때도 한 번만 잠깐');
      assert.deepEqual(errors, []);
      results.push('390 8~10세: 빈 수레 밝기 ' + empty.lum + ' → 실은 벽돌 ' + full.lum + ' · 고리 ' + l.lengths.join('·') + 'ms 한 번씩 (실음 2번) · 도움·되돌리기에서 다시 안 켜짐');
      await context.close();
    }

    /* 2. 14~19세 · 320×568 · 동작 줄이기 */
    {
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, tier: 2, reducedMotion: 'reduce' });
      await toBench(p);
      const empty = await sample(p);
      assert(!empty.covered);
      await load(p);
      await p.waitForTimeout(600);
      const full = await sample(p);
      assert(!full.covered);
      assert(full.lum - empty.lum >= 40, '정지 화면만으로 구별된다 ' + JSON.stringify({ empty, full }));
      assert.equal((await log(p)).glows, 0, '동작 줄이기에서는 고리를 켜지 않는다');
      await p.screenshot({ path: path.join(out, '03-실은수레-320-동작줄이기.png') });
      assert.deepEqual(errors, []);
      results.push('320 14~19세 동작 줄이기: 빈 수레 ' + empty.lum + ' → 실은 벽돌 ' + full.lum + ' · 고리 없음');
      await context.close();
    }
    console.log(results.join('\n'));
    console.log('고센 수레 퍼즐 빈 수레와 실은 수레 · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error('FAIL', error && error.stack ? error.stack : error);
  process.exit(1);
});
