// node launch.cjs <site/preview.html or file URL> <output.json> [samples]
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [url, output, repeats = 3] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const rows = [];
  try {
    for (let i = 0; i < Number(repeats); i++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      try {
        const p = await ctx.newPage();
        p.setDefaultTimeout(180000);
        const cdp = await ctx.newCDPSession(p);
        const errors = [];
        p.on('pageerror', err => errors.push(String(err)));
        await cdp.send('Performance.enable');
        const t = performance.now();
        await p.goto(url, { waitUntil: 'commit' });
        await p.locator('#title-main').waitFor();
        const first = Math.round(performance.now() - t);
        await p.locator('#title-main').tap();
        await p.locator('.tier').first().tap();
        await p.locator('.char').first().tap();
        await p.getByRole('button', { name: '출발 준비 완료', exact: true }).tap();
        await p.locator('#campaign-open').tap();
        await p.locator('#campaign-continue').waitFor();
        const who = p.locator('.hub-head .who');
        const identity = await who.innerText();
        const time = performance.now();
        await p.reload({ waitUntil: 'commit' });
        await p.locator('#campaign-continue').waitFor();
        const resume = Math.round(performance.now() - time);
        assert.equal(await who.innerText(), identity);
        assert.deepEqual(errors, []);
        const { metrics } = await cdp.send('Performance.getMetrics');
        const row = { first_ms: first, resume_ms: resume, identity,
          js_heap_used_MiB: +(metrics.find(m => m.name === 'JSHeapUsedSize').value / 1048576).toFixed(1) };
        rows.push(row);
        fs.writeFileSync(output, JSON.stringify(rows, null, 2));
        console.log(row);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
