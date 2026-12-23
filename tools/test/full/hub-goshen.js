/* 시간표 첫 화면의 고센 마을 입구 (GPT 최종 품질 검증 P1-3, 12-17).
 * '출애굽기 원정' 단추는 지도 맨 아래(390×844에서 y=1800)에 있고 표지가 물벽 장면이라, 3D 고센을 찾던 아이가 다른 장으로 들어갔다.
 * 새 단추 '3D 고센 마을 걸어 보기'(#hub-goshen)는 본편 단추(금빛) 바로 아래 청록색이다. 원정 지도의 '#road-goshen' 입구를 그대로 쓴다.
 *   1. 새 게임 8~10세 · 390×844와 320×568: 첫 화면(스크롤 없이)에 본편 단추와 고센 단추가 함께 보이고 겹치지 않음.
 *      고센 단추 → 원정 지도 '#road-goshen' → 3D 마을 창이 열림.
 *   2. 수레를 밀던 원정: 단추 글이 '고센 마을 이어 하기'로 바뀌고, 마을을 저절로 열지 않고 원래 수레 자리의 지도로 (원정 기록 그대로).
 *   3. 고센을 마치고 다음 현장으로 간 원정: 단추 글이 '일곱 현장 이어 하기 · 둘째 현장'으로 바뀌고 그 현장에서 이어 간다.
 *   6. 일곱 현장을 마친 원정: '일곱 현장 · 길 끝의 기록 보기'가 원정의 '길 끝의 기록'을 연다.
 *   (2·3·6의 글은 12-17 문구 별도 검증의 고치면 좋음 반영: 2D 수레가 열리는데 '3D … 걸어 보기'라고 하지 않고, 금빛 '열 재앙 원정 이어 하기'와 겹치지 않게.)
 *   4. 본편을 시작한 기록: 금빛 단추는 예전처럼 '열 재앙 원정 이어 하기 · …'로 본편 원정 화면을 열고, 고센 단추는 그대로 있다.
 *   5. 지도의 '애굽 일터' 핀은 예전처럼 2D 장 '애굽의 종살이와 부르짖음'을 연다.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/hub-goshen');
const ROAD = 'onyou.exodus.road.v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  try {
    const origin = await gameOrigin(browser);
    const button = (p, name) => p.getByRole('button', { name, exact: true });
    const box = (p, sel) => p.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }; });
    const road = (p) => p.evaluate((k) => localStorage.getItem(k), ROAD);
    // 단추 글 (3D 표시는 따로 된 알약이라 innerText에서는 줄이 바뀐다. 읽기 도구가 읽는 이름으로 본다)
    const label = (p) => p.locator('#hub-goshen').evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
    async function newGame(size) {
      const context = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      const p = await context.newPage();
      await p.goto(origin + '/index.html');
      await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();
      await p.locator('.char').first().tap();
      await button(p, '출발 준비 완료').tap();
      await p.locator('.hub').waitFor();
      await p.evaluate(() => document.fonts.ready);
      return { context, p, errors };
    }
    // 같은 기기에서 처음 화면을 다시 열고 시간표로 (이어서 탐험하기, 또는 '다른 탐험'의 '출애굽기 시간표').
    async function backToHub(p) {
      await p.goto(origin + '/index.html');
      const main = p.locator('#title-main');
      if (await main.count() && /이어서 탐험하기/.test(await main.innerText())) await main.tap();
      else {
        await p.locator('#title-more > summary').tap();
        await button(p, '출애굽기 시간표').tap();
      }
      await p.locator('.hub').waitFor();
    }
    async function firstScreen(p, size, label) {
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(150);
      const gold = await box(p, '.hub-first'), goshen = await box(p, '#hub-goshen');
      for (const [k, b] of [['본편', gold], ['고센', goshen]]) {
        assert(b.t >= 0 && b.b <= size.height && b.l >= 0 && b.r <= size.width, `${label}: ${k} 단추가 첫 화면 안 ${JSON.stringify(b)}`);
        assert(b.h >= 44, `${label}: ${k} 단추 높이 ${b.h}`);
      }
      assert(goshen.t >= gold.b, `${label}: 두 단추가 겹치지 않음`);
      return { gold, goshen };
    }

    /* 1. 새 게임: 첫 화면에 두 단추, 고센 단추로 3D 마을 */
    const summary = [];
    for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      const t = await newGame(size);
      const at = await firstScreen(t.p, size, `${size.width} 새 게임`);
      assert.equal(await label(t.p), '3D 고센 마을 걸어 보기');
      assert.equal(await t.p.getByRole('button', { name: '3D 고센 마을 걸어 보기', exact: true }).count(), 1, '읽기 도구 이름');
      assert.match(await t.p.locator('.hub-first').innerText(), /열 재앙 원정 · 첫째 재앙부터/);
      await t.p.screenshot({ path: path.join(out, `${size.width}-시간표.png`) });
      summary.push(`${size.width}: 고센 단추 ${Math.round(at.goshen.t)}~${Math.round(at.goshen.b)}px`);
      if (size.width === 390) {
        assert.equal(await road(t.p), null, '아직 원정 기록 없음');
        await t.p.locator('#hub-goshen').tap();
        await t.p.waitForURL(/expedition\.html#road-goshen$/);
        await t.p.locator('#village-shell[open]').waitFor({ timeout: 30000 });
        // 12-17: 주소로 바로 들어온 마을 창이 빈 화면에 머물지 않고 3D 마을이 실제로 그려지는지까지 본다
        // (한 파일 판의 빈 마을 화면 고침 뒤, 이 길은 지도에서 누를 때와 같은 묶은 마을 사본을 쓴다).
        await t.p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 60000 });
        const field = await (await t.p.locator('#village-frame').elementHandle()).contentFrame();
        await field.locator('#gs-field:not([hidden])').waitFor({ timeout: 20000 });
        await t.p.screenshot({ path: path.join(out, '390-마을.png') });
      }
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }

    /* 2~5. 이어 하기 상태 */
    {
      const size = { width: 390, height: 844 };
      const t = await newGame(size);
      const p = t.p;
      // 2. 수레를 한 번 민 원정 (goshen-village 5-가와 같은 저장)
      const pushed = JSON.stringify({ v: 1, i: 0, gear: null, entries: [], finished: false, undo: [], sound: false,
        s: { x: 3, y: 4, turn: 1, cart: { x: 4, y: 4 }, loaded: false, delivered: false, water: 3, heat: 0, flags: {}, used: {}, notes: [], shots: [], sequence: [], steps: 1, pushes: 1, trail: [[3, 4]] } });
      await p.evaluate(([k, v]) => localStorage.setItem(k, v), [ROAD, pushed]);
      await backToHub(p);
      assert.equal(await label(p), '고센 마을 이어 하기', '2D 수레가 열리므로 3D라고 하지 않는다');
      assert.equal(await p.getByRole('button', { name: '고센 마을 이어 하기', exact: true }).count(), 1, '읽기 도구 이름');
      await p.locator('#hub-goshen').tap();
      await p.waitForURL(/expedition\.html#road-goshen$/);
      await p.getByRole('heading', { name: '해 질 무렵의 일터' }).waitFor();
      await p.waitForTimeout(1200);
      assert.equal(await p.locator('#village-shell[open]').count(), 0, '수레를 밀던 원정은 마을을 저절로 열지 않음');
      assert(await p.locator('#rd-village').isVisible(), "지도에서 '3D 마을 보기'로 다시 열 수 있음");
      const kept = JSON.parse(await road(p));
      assert.deepEqual([kept.i, kept.s.x, kept.s.y, kept.s.turn, JSON.stringify(kept.s.cart)], [0, 3, 4, 1, '{"x":4,"y":4}'], '원래 수레 자리 그대로');

      // 3. 같은 수레로 고센을 마치고 장비를 골라 다음 현장으로
      const walk = async (str) => { for (const d of str) { await p.keyboard.press(keyDir[d]); await p.waitForTimeout(40); } };
      await p.locator('#rd-act').click();
      await button(p, '손으로 고르게 누르기').click();
      for (let j = 0; j < 3; j++) await button(p, '흙을 한 겹 누르기').click();
      await walk('esenwnee');
      assert(JSON.parse(await road(p)).s.delivered, '수레가 말림터에 닿음');
      // 고센 마을에서 온 원정은 배달 뒤 마을 기록으로 돌아간다. 마을 창을 거쳐 장비를 고른다.
      await p.locator('#rd-act').click();
      const shell = p.locator('#village-shell[open]');
      if (await shell.count()) {
        const frame = p.frameLocator('#village-shell iframe');
        await frame.getByRole('button', { name: '다음 현장 준비하기', exact: true }).click({ timeout: 30000 });
        await shell.waitFor({ state: 'detached' }).catch(() => {});
        await p.locator('#village-shell').waitFor({ state: 'hidden' });
      }
      await p.locator('#rd-dialog[open]').waitFor();
      // 마을 창이 닫힌 뒤 0.25초 동안은 남은 손가락을 지도에 넘기지 않는다 (village-shell.js swallow). 사람처럼 잠깐 뒤에 누른다.
      await p.waitForTimeout(400);
      await button(p, '관찰 렌즈').click();
      assert.equal(await p.locator('#rd-dialog .rd-opts button').first().innerText(), '출애굽 이야기 계속하기');
      await button(p, '다음 현장으로').click();
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).i === 1);
      const second = (await p.locator('#rd-title').innerText()).trim();
      assert.notEqual(second, '해 질 무렵의 일터');
      const nextRoad = await road(p);
      await backToHub(p);
      assert.equal(await label(p), '일곱 현장 이어 하기 · 둘째 현장');
      await firstScreen(p, size, '다음 현장');
      await p.locator('#hub-goshen').tap();
      await p.waitForURL(/expedition\.html#road-goshen$/);
      await p.getByRole('heading', { name: second }).waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('#village-shell[open]').count(), 0);
      assert.equal(JSON.parse(await road(p)).i, 1, '다음 현장에서 이어 감');
      assert.equal(JSON.parse(await road(p)).gear, JSON.parse(nextRoad).gear, '고른 장비 그대로');
      await p.screenshot({ path: path.join(out, '390-다음현장.png') });

      await button(p, '출애굽 이야기 계속하기').tap();
      await p.waitForURL(/#campaign$/);
      await p.locator('#campaign-continue').waitFor();
      assert.equal(await road(p), nextRoad, '본편으로 가도 수첩의 장비·현장과 기록을 보존');
      assert.equal(await p.evaluate(() => OnyouCampaign.tier()), 0);

      // 4. 본편을 시작한 기록: 금빛 단추는 본편 원정 이어 하기, 고센 단추는 그대로
      await p.goto(origin + '/index.html');
      await p.evaluate(() => OnyouCampaign.complete('frogs'));
      await backToHub(p);
      assert.match(await p.locator('.hub-first').innerText(), /^열 재앙 원정 이어 하기 · /);
      assert.equal(await label(p), '일곱 현장 이어 하기 · 둘째 현장', "금빛 '…원정 이어 하기'와 다른 글");
      await firstScreen(p, size, '본편 시작');
      await p.locator('.hub-first').tap();
      await p.locator('#campaign-continue').waitFor();

      // 6. 일곱 현장을 마친 원정 (마친 표시만 넣은 저장): 길 끝의 기록
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(v), finished: true })), [ROAD, nextRoad]);
      await backToHub(p);
      assert.equal(await label(p), '일곱 현장 · 길 끝의 기록 보기');
      await firstScreen(p, size, '원정 끝');
      await p.locator('#hub-goshen').tap();
      await p.waitForURL(/expedition\.html#road-goshen$/);
      await p.getByText('길 끝의 기록', { exact: true }).first().waitFor();
      assert.equal(await p.locator('#village-shell[open]').count(), 0);

      // 5. '애굽 일터' 핀은 예전처럼 2D 장
      await backToHub(p);
      await p.locator('.entry-pin', { hasText: '애굽 일터' }).tap();
      await p.getByText('애굽의 종살이와 부르짖음').first().waitFor();

      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log(summary.join(' · '));
    console.log("시간표 첫 화면의 고센 마을 입구 · 390·320 첫 화면에 본편·고센 단추 · 새 원정은 3D 마을 · 수레 중간은 '고센 마을 이어 하기'로 원래 수레 · 다음 현장은 '…둘째 현장'으로 그 현장 · 마친 원정은 길 끝의 기록 · 본편 이어 하기와 애굽 일터 핀은 예전대로 · no errors");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
