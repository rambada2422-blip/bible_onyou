/* 원정 한 파일만 있을 때의 고센 마을 창 (12-17).
 * 한 파일 판(dist/expedition.html)을 빈 폴더에 혼자 두고 주소 끝 '#road-goshen'으로 바로 연다 (곁에 goshen.html 없음).
 *   1. 문서 끝에 묶어 둔 마을 사본(#packed-village)으로 3D 마을이 그려진다. 고치기 전에는 곁의 goshen.html을 찾다 빈 모래색 화면에서 막혔다.
 *   2. 마을 사본도 곁의 파일도 없는 판 (사본을 지운 복사본): 2.5초 뒤 종이는 걷히고 '원정 지도로' 단추가 남아, 눌러서 지도로 돌아온다.
 *   3. 같은 폴더에 goshen.html이 있는 보통 판도 마을이 그려진다 (사이트 묶음·dist와 같은 모양).
 * 마을이 그려지는 것은 소프트웨어 3D(Chromium)로 본다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-solo-file'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const lines = [];
  try {
    const html = fs.readFileSync(file, 'utf8');
    assert(html.includes('id="packed-village"'), '한 파일 판에 마을 사본이 묶여 있다');
    const solo = path.join(out, 'solo'), bare = path.join(out, 'bare'), pair = path.join(out, 'pair');
    for (const dir of [solo, bare, pair]) fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(file, path.join(solo, 'expedition.html'));
    fs.writeFileSync(path.join(bare, 'expedition.html'), html.replace(/<script type="application\/json" id="packed-village">[\s\S]*?<\/script>/, ''));
    fs.copyFileSync(file, path.join(pair, 'expedition.html'));
    fs.copyFileSync(path.join(path.dirname(file), 'goshen.html'), path.join(pair, 'goshen.html'));
    assert(!fs.readFileSync(path.join(bare, 'expedition.html'), 'utf8').includes('id="packed-village"'), '사본을 지운 복사본');

    async function open(dir) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true });
      const errors = [], failed = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(30000);
      const p = await context.newPage();
      p.on('requestfailed', (r) => failed.push(r.url().split('/').pop()));
      await p.addInitScript(() => {
        try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: {} })); sessionStorage.setItem('seeded', '1'); } } catch (_) {}
      });
      await p.goto('file://' + path.join(dir, 'expedition.html') + '#road-goshen', { timeout: 90000 });
      return { context, p, errors, failed };
    }
    const fieldShown = async (p) => {
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await frame.locator('#gs-field:not([hidden])').waitFor({ timeout: 40000 });
      await frame.locator('#gs-task-box:not([hidden])').waitFor();
      return frame;
    };

    // 1. 한 파일만: 마을 사본으로 그린다.
    {
      const { context, p, errors, failed } = await open(solo);
      try {
        await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 60000 });
        const frame = await fieldShown(p);
        const how = await p.evaluate(() => { const f = document.getElementById('village-frame'); return { srcdoc: f.hasAttribute('srcdoc'), src: f.getAttribute('src') || '' }; });
        assert(how.srcdoc, '한 파일 판은 묶어 둔 마을 사본을 쓴다 ' + JSON.stringify(how));
        assert(!failed.some((n) => n.startsWith('goshen.html')), '곁의 goshen.html을 찾지 않는다 ' + JSON.stringify(failed));
        assert(await p.locator('#leave-village').isHidden(), '마을이 그려지면 바깥 단추는 숨는다 (마을의 뒤로 단추를 쓴다)');
        const task = await frame.locator('#gs-task').innerText();
        assert(task.length > 5, '목표 글이 있다');
        await p.screenshot({ path: path.join(out, '1-한파일-마을.jpg'), quality: 80 });
        assert.deepEqual(errors, []);
        lines.push('한 파일만: 묶은 마을 사본으로 3D 마을 · ' + task);
      } finally { await context.close(); }
    }

    // 2. 사본도 곁의 파일도 없음: 빈 화면에 갇히지 않고 '원정 지도로'로 나온다.
    {
      const { context, p, errors } = await open(bare);
      try {
        await p.locator('#village-shell[open][data-state="shown"]').waitFor({ timeout: 60000 });
        const leave = p.locator('#leave-village');
        assert(await leave.isVisible(), "마을이 안 그려지면 '원정 지도로' 단추가 보인다");
        const box = await leave.boundingBox();
        assert(box && box.width >= 44 && box.height >= 44, '단추는 44px 이상 ' + JSON.stringify(box));
        await p.screenshot({ path: path.join(out, '2-마을없음-나가는단추.jpg'), quality: 80 });
        await leave.click();
        await p.waitForFunction(() => !document.getElementById('village-shell').open);
        await p.waitForTimeout(400);
        assert(await p.locator('#rd-world').isVisible(), '원정 지도(수레 지도)로 돌아온다');
        await p.screenshot({ path: path.join(out, '3-지도로-돌아옴.jpg'), quality: 80 });
        assert.deepEqual(errors, []);
        lines.push("마을 사본·곁의 파일 없음: 2.5초 뒤 '원정 지도로' 단추 (" + Math.round(box.width) + '×' + Math.round(box.height) + 'px) → 지도로');
      } finally { await context.close(); }
    }

    // 3. 곁에 goshen.html이 있는 보통 판.
    {
      const { context, p, errors } = await open(pair);
      try {
        await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 60000 });
        await fieldShown(p);
        assert.deepEqual(errors, []);
        lines.push('곁에 goshen.html이 있는 판: 3D 마을');
      } finally { await context.close(); }
    }
    console.log(lines.join('\n'));
    console.log('원정 한 파일만 있을 때의 고센 마을 창 · ' + lines.length + '건 · no errors');
  } finally { await browser.close(); }
})().catch((error) => { console.error('FAIL', error); process.exitCode = 1; });
