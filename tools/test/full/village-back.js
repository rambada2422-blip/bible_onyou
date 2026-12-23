/* 고침 98 (12-19): 3D 고센 마을 창과 나일강 부두 창을 닫은 뒤 휴대폰 '뒤로'가 원정 화면을 떠나게 한다.
 * 고치기 전에는 창을 닫을 때 숨은 iframe을 about:blank로 보내 방문 기록이 한 칸 늘었다. 그래서 아이가 창을 닫고
 * 휴대폰 '뒤로'를 누르면 화면은 그대로이고, 숨은 창 안에서 마을(3D)이나 부두가 다시 열렸다. 열고 닫을 때마다 한 칸씩 더 쌓였다.
 * 고친 판은 창을 열 때 iframe을 새로 만들고 닫을 때 없앤다 (마을 창은 GPT 623e301e와 같은 고침, 부두 창은 같은 방식).
 * 배포한 한 파일(dist/expedition.html#road-goshen)에서 새 게임이 마을부터 여는 길을 그대로 쓴다.
 *   1. 8~10세 · 390×844: 마을이 'ready'가 된 뒤 마을 안의 '원정 지도로 돌아가기'로 닫는다 → 방문 기록 수가 그대로다 →
 *      '뒤로'를 누르면 원정 지도 주소(#road-goshen)를 떠난다.
 *   2. 11~13세 · 320×568: 지도 단추(#rd-village)로 마을을 다시 열고 닫기, 다시 열어 '수첩 모형 펴기'로 넘어가기(마을이 보내는 말과 같은 말)
 *      → 두 번 열고 닫아도 방문 기록 수가 그대로다 → '뒤로'를 누르면 원정 지도 주소를 떠난다.
 *   3. 8~10세 · 390×844: 마을을 닫은 뒤 원정 메뉴의 '나일강 부두 탐험'으로 부두 창을 열고 '원정으로'로 닫기를 두 번 →
 *      방문 기록 수가 그대로다 → '뒤로'를 누르면 원정 지도 주소를 떠난다.
 * 휴대폰 실기기가 아닌 Chromium 모의 화면이다. 실제 휴대폰의 '뒤로' 단추는 휴대폰 확인표로 따로 본다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-back'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const VILLAGE = 'onyou.goshen-village.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const results = [];
  try {
    async function open({ size, tier }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, { [CAMPAIGN]: age(tier) });
      await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
      await p.locator('#road').waitFor();
      return { context, p, errors };
    }
    const shot = async (p, name) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 }); };
    const visits = (p) => p.evaluate(() => history.length);
    async function villageFrame(p) {
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 40000 });
      return (await p.locator('#village-frame').elementHandle()).contentFrame();
    }
    async function closeVillage(p, frame) {
      await frame.locator('.gs-back').first().click();
      await p.locator('#village-shell').waitFor({ state: 'hidden', timeout: 10000 });
      await p.waitForTimeout(400);
    }
    // 숨은 창이 무엇을 담고 있는지 (닫은 뒤에는 비어 있거나 없어야 한다).
    const hidden = (p) => p.evaluate(() => ['village-frame', 'quay-frame'].map((id) => {
      const f = document.getElementById(id);
      if (!f) return id + ':없음';
      let url = '?';
      try { url = f.contentDocument?.URL || '-'; } catch (e) { url = '막힘'; }
      return id + ':' + url;
    }).join(' · '));
    // 휴대폰 '뒤로': 원정 지도 주소(#road-goshen)를 떠나야 한다. 남아 있으면 숨은 창이 무엇을 되돌렸는지 적는다.
    async function backLeaves(p, label) {
      const before = p.url();
      assert.match(before, /#road-goshen$/, label + ': 뒤로 전 주소 ' + before);
      await p.evaluate(() => { setTimeout(() => history.back(), 0); });
      const end = Date.now() + 6000;
      while (Date.now() < end && /#road-goshen$/.test(p.url())) await p.waitForTimeout(100);
      if (/#road-goshen$/.test(p.url())) {
        await p.waitForTimeout(800);
        const inside = await hidden(p).catch((e) => '읽지 못함 ' + e.message);
        const shellOpen = await p.evaluate(() => ['village-shell', 'quay-shell'].filter((id) => document.getElementById(id)?.open).join(',') || '없음').catch(() => '?');
        await shot(p, label.replace(/[^가-힣a-z0-9]+/gi, '-') + '-뒤로-남음');
        assert.fail(label + ": '뒤로'를 눌러도 원정 지도 주소에 남는다 (열린 창 " + shellOpen + ' · 숨은 창 ' + inside + ')');
      }
      await p.waitForLoadState('load');
      return p.url().replace(/^.*#/, '#');
    }

    /* 1. 마을 안 단추로 닫은 뒤 '뒤로' · 8~10세 · 390×844 */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, tier: 0 });
      const frame = await villageFrame(p);
      const h0 = await visits(p);
      await closeVillage(p, frame);
      const h1 = await visits(p);
      assert.equal(h1, h0, '390 8~10세: 마을 창을 닫아도 방문 기록이 늘지 않는다 (' + h0 + '→' + h1 + ', 숨은 창 ' + await hidden(p) + ')');
      await shot(p, '01-마을닫은뒤-지도-390');
      const to = await backLeaves(p, '390 8~10세 마을 닫은 뒤');
      assert.deepEqual(errors, []);
      results.push('390 8~10세: 마을 닫기 → 방문 기록 ' + h0 + '→' + h1 + ' · 뒤로 → ' + to);
      await context.close();
    }

    /* 2. 지도 단추로 다시 열고 닫기, 다시 열어 수첩 모형으로 넘어가기 · 11~13세 · 320×568 */
    {
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, tier: 1 });
      let frame = await villageFrame(p);
      const h0 = await visits(p);
      await closeVillage(p, frame);
      await p.locator('#rd-village').click();
      frame = await villageFrame(p);
      await closeVillage(p, frame);
      const h1 = await visits(p);
      assert.equal(h1, h0, '320 11~13세: 마을을 두 번 열고 닫아도 방문 기록이 늘지 않는다 (' + h0 + '→' + h1 + ')');
      await p.locator('#rd-village').click();
      frame = await villageFrame(p);
      await frame.evaluate((key) => {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        if (saved && saved.v === 1) { saved.step = 'puzzle'; localStorage.setItem(key, JSON.stringify(saved)); }
        window.parent.postMessage({ type: 'onyou-village', step: 'puzzle' }, '*');
      }, VILLAGE);
      await p.locator('#village-shell').waitFor({ state: 'hidden', timeout: 10000 });
      // 창이 닫힌 뒤 0.25초 동안은 마지막 손가락을 버린다 (village-shell.js swallow). 그 뒤에 다시 누른다.
      await p.waitForTimeout(400);
      await p.locator('#rd-toast.up').waitFor({ timeout: 5000 });
      assert.match(await p.locator('#rd-toast').innerText(), /수첩 속 모형/, '320 11~13세: 수첩 모형 안내가 뜬다');
      const h2 = await visits(p);
      assert.equal(h2, h0, '320 11~13세: 수첩 모형으로 넘어가도 방문 기록이 늘지 않는다 (' + h0 + '→' + h2 + ')');
      await shot(p, '02-수첩모형-지도-320');
      // 다시 여는 단추는 계속 쓸 수 있다 (창을 새로 만든다).
      await p.locator('#rd-village').click();
      frame = await villageFrame(p);
      await closeVillage(p, frame);
      const h3 = await visits(p);
      assert.equal(h3, h0, '320 11~13세: 세 번째로 열고 닫아도 방문 기록이 그대로다 (' + h0 + '→' + h3 + ')');
      const to = await backLeaves(p, '320 11~13세 마을 세 번 열고 닫은 뒤');
      assert.deepEqual(errors, []);
      results.push('320 11~13세: 마을 다시 열기·닫기·수첩 모형·다시 열기 → 방문 기록 ' + h0 + '→' + h3 + ' · 뒤로 → ' + to);
      await context.close();
    }

    /* 3. 원정 메뉴의 '나일강 부두 탐험' 창을 두 번 열고 닫은 뒤 '뒤로' · 8~10세 · 390×844 */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, tier: 0 });
      const frame = await villageFrame(p);
      const h0 = await visits(p);
      await closeVillage(p, frame);
      for (let i = 0; i < 2; i++) {
        await p.locator('#rd-menu').click();
        await p.locator('#rd-dialog').getByRole('button', { name: '나일강 부두 탐험' }).click();
        await p.locator('#quay-shell[open]').waitFor({ timeout: 10000 });
        await p.waitForFunction(() => document.getElementById('quay-frame')?.contentDocument?.querySelector('#frogsOpen')?.offsetHeight > 0, null, { timeout: 60000 });
        if (!i) await shot(p, '03-부두창-390');
        await p.locator('#leave-quay').click();
        await p.locator('#quay-shell').waitFor({ state: 'hidden', timeout: 10000 });
        await p.waitForTimeout(400);
      }
      const h1 = await visits(p);
      assert.equal(h1, h0, '390 8~10세: 부두 창을 두 번 열고 닫아도 방문 기록이 늘지 않는다 (' + h0 + '→' + h1 + ', 숨은 창 ' + await hidden(p) + ')');
      const to = await backLeaves(p, '390 8~10세 부두 닫은 뒤');
      assert.deepEqual(errors, []);
      results.push('390 8~10세: 마을 닫기 + 부두 두 번 열고 닫기 → 방문 기록 ' + h0 + '→' + h1 + ' · 뒤로 → ' + to);
      await context.close();
    }

    console.log(results.join('\n'));
    console.log('마을·부두 창을 닫은 뒤 뒤로 (고침 98) · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
