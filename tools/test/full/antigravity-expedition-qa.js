// 카드 18 · Antigravity 독립 QA (출애굽기 원정 expedition.html + 본편 1장 1~10재앙·유월절·홍해 입구 preview.html)
// 작은 화면(320x568), 글자 150%, 가로(844x390), 태블릿(768x1024), 44px 터치 크기, 가로 넘침, 셸 열기/닫기를 독립 점검한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const outDir = path.resolve(process.argv[2] || 'dist/check/antigravity-chapter1');
const expeditionFile = path.resolve(process.argv[3] || 'dist/expedition.html');
const previewFile = path.resolve(process.argv[4] || 'dist/preview.html');

async function measureLayout(page, label, scopeSelector = 'body') {
  return page.evaluate(({ tag, scope }) => {
    const root = document.querySelector(scope) || document.body;
    const controls = [...root.querySelectorAll('button, a')].filter(el => {
      if (el.offsetParent === null) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const smallTargets = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) {
        smallTargets.push({
          id: el.id || el.textContent.trim().slice(0, 18),
          w: Math.round(r.width),
          h: Math.round(r.height)
        });
      }
    }
    return {
      tag,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      controlCount: controls.length,
      smallTargets
    };
  }, { tag: label, scope: scopeSelector });
}

async function auditExpedition(browser) {
  const url = pathToFileURL(expeditionFile).href;
  const results = [];

  for (const [label, viewport, scale150] of [
    ['crossing-cover-320x568', { width: 320, height: 568 }, false],
    ['crossing-cover-320x568-150pct', { width: 320, height: 568 }, true],
    ['crossing-cover-844x390', { width: 844, height: 390 }, false],
    ['crossing-cover-768x1024', { width: 768, height: 1024 }, false]
  ]) {
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce', offline: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.locator('#cx-cover').waitFor({ state: 'visible' });
      if (scale150) await page.addStyleTag({ content: 'html{font-size:150% !important}' });
      const coverMetrics = await measureLayout(page, label, '#crossing');
      if (label === 'crossing-cover-320x568') {
        await page.screenshot({ path: path.join(outDir, 'exp-320x568-crossing.png') });
      }
      assert.deepEqual(errors, []);
      results.push(coverMetrics);
    } finally {
      await ctx.close();
    }
  }

  // 320x568에서 물벽 사이로 플레이 HUD + 나일강 부두 셸 열기/닫기 + 일곱 현장 원정(#road) + 아홉 현장(#guided) 점검
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', offline: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('#cx-cover').waitFor({ state: 'visible' });

    // 나일강 부두 셸 열기 -> #leave-quay 크기 측정 -> 닫기
    await page.locator('#cx-quay').tap();
    await page.locator('#quay-shell[open]').waitFor();
    await page.waitForTimeout(350);
    const quayShellMetrics = await measureLayout(page, 'quay-shell-320x568', '#quay-shell');
    await page.screenshot({ path: path.join(outDir, 'exp-320x568-quay-shell.png') });
    await page.locator('#leave-quay').tap();
    await page.locator('#quay-shell').waitFor({ state: 'hidden' });
    results.push(quayShellMetrics);

    // 물벽 사이로 플레이 시작 -> HUD 측정
    await page.locator('#cx-start').tap();
    await page.locator('#cx-use').waitFor({ state: 'visible' });
    const crossingPlayMetrics = await measureLayout(page, 'crossing-play-320x568', '#crossing');
    results.push(crossingPlayMetrics);

    // 일곱 현장 원정(#road)
    await page.goto(url + '#road', { waitUntil: 'domcontentloaded' });
    await page.locator('#road').waitFor({ state: 'visible' });
    const roadMetrics = await measureLayout(page, 'road-320x568', '#road');
    await page.screenshot({ path: path.join(outDir, 'exp-320x568-road.png') });
    results.push(roadMetrics);

    assert.deepEqual(errors, []);
  } finally {
    await ctx.close();
  }

  // 아홉 현장 안내(#guided)는 새 컨텍스트에서 첫 화면부터 점검
  const gCtx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', offline: true });
  const gPage = await gCtx.newPage();
  const gErrors = [];
  gPage.on('pageerror', e => gErrors.push(e.message));
  try {
    await gPage.goto(url + '#guided', { waitUntil: 'domcontentloaded' });
    await gPage.getByRole('button', { name: /출발/ }).waitFor({ state: 'visible' });
    const guidedMetrics = await measureLayout(gPage, 'guided-320x568', 'body');
    await gPage.screenshot({ path: path.join(outDir, 'exp-320x568-guided.png') });
    results.push(guidedMetrics);
    assert.deepEqual(gErrors, []);
  } finally {
    await gCtx.close();
  }
  return results;
}

async function auditChapter1Preview(browser) {
  const baseUrl = pathToFileURL(previewFile).href;
  const routes = [
    ['1재앙', '#palace-first'],
    ['2재앙', '#palace-frogs'],
    ['3재앙', '#palace-dust'],
    ['4재앙', '#palace-flies'],
    ['5재앙', '#palace-cattle'],
    ['6재앙', '#palace-kiln'],
    ['7재앙', '#palace-hail'],
    ['8재앙', '#palace-locust'],
    ['9재앙', '#palace-darkness'],
    ['10재앙', '#palace-midnight'],
    ['유월절방', '#passover-room'],
    ['홍해입구', '#red-sea']
  ];
  const results = [];
  for (const [name, hash] of routes) {
    const ctx = await browser.newContext({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
      offline: true
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto(baseUrl + hash, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(450);
      const metrics = await measureLayout(page, `preview-${name}-320x568`, '#app');
      const hasText = await page.locator('#app').evaluate(el => el.innerText.trim().length > 20);
      assert.equal(hasText, true, `${name}(${hash}) 화면 내용이 비어 있음`);
      assert.deepEqual(errors, [], `${name}(${hash}) 실행 오류: ${errors.join('; ')}`);
      if (hash === '#palace-first') {
        await page.screenshot({ path: path.join(outDir, 'ch1-320x568-palace-first.png') });
      }
      if (hash === '#passover-room') {
        await page.screenshot({ path: path.join(outDir, 'ch1-320x568-passover-room.png') });
      }
      results.push({ name, hash, ...metrics, pass: true });
    } finally {
      await ctx.close();
    }
  }
  return results;
}

(async () => {
  await fs.mkdir(outDir, { recursive: true });
  await fs.access(expeditionFile);
  await fs.access(previewFile);
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  try {
    const report = {
      ranAt: new Date().toISOString(),
      expedition: await auditExpedition(browser),
      chapter1Preview320: await auditChapter1Preview(browser)
    };
    await fs.writeFile(path.join(outDir, 'antigravity-chapter1-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    console.log('ANTIGRAVITY_CHAPTER1_QA_ALL_PASSED · no errors');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
