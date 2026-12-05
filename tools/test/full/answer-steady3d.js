// 8~10세 검증 고칠 곳 18: 3D 물음에서 틀린 보기를 눌러도 남은 보기 단추가 움직이지 않는지 잰다.
// 샤론의 첫 물음(세 나이)과 호렙 관문의 고르기 물음을, 두 휴대폰 크기와 큰 글씨(확대 125%)에서 본다.
// 오답 안내와 마지막 보기는 창을 내려서 읽을 수 있어야 한다.
// node tools/build3d.js && node tools/test/full/answer-steady3d.js dist/check/answer-steady3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passSharonIntro } = require('../photograph-flock');

const output = path.resolve(process.argv[2] || 'dist/check/answer-steady3d');
const sizes = [[360, 640, 1], [390, 844, 1], [360, 640, 1.25]];
const tiers = [['t1', 'choeon'], ['t2', 'hyu'], ['t3', 'onwoo']];

const tops = (page, scope) => page.locator(scope + ' .opt:not(:disabled)').evaluateAll(n =>
  n.map(e => [e.textContent, Math.round(e.getBoundingClientRect().top)]));

function readable(scope) {
  const note = document.querySelector(scope + ' .note.look:not(.note-held)');
  const opts = [...document.querySelectorAll(scope + ' .opt')];
  let box = note;
  while (box && !(box.scrollHeight > box.clientHeight && getComputedStyle(box).overflowY !== 'visible')) box = box.parentElement;
  if (box) box.scrollTop = box.scrollHeight;
  const view = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top >= view.top - 1 && r.bottom <= view.bottom + 1; };
  return { note: Boolean(note) && inView(note), last: inView(opts[opts.length - 1]) };
}

async function steady(page, scope, wrong, label) {
  const before = await tops(page, scope);
  await page.locator(scope + ' .opt', { hasText: wrong }).first().tap();
  await page.locator(scope + ' .note.look:not(.note-held)').waitFor();
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const after = await tops(page, scope);
  const moved = after.map(([text, top]) => top - before.find(b => b[0] === text)[1]);
  assert(moved.every(d => d === 0), label + ' · 오답 뒤 남은 보기가 움직였다 ' + JSON.stringify(moved));
  const reach = await page.evaluate(readable, scope);
  assert(reach.note && reach.last, label + ' · 오답 안내나 마지막 보기를 내려서 읽을 수 없다 ' + JSON.stringify(reach));
}

async function open(browser, url, width, height, zoom, saved) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(([z, saved]) => {
    window.BO3D_TEST = true;
    if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bo3d.save.v1', JSON.stringify(saved)); sessionStorage.setItem('seeded', '1'); }
    if (z !== 1) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = String(z); });
  }, [zoom, saved]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  return { page, errors };
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  let count = 0;
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    for (const [width, height, zoom] of sizes) {
      const size = width + '×' + height + (zoom === 1 ? '' : ' 큰 글씨');
      for (const [tier, ch] of tiers) {
        const { page, errors } = await open(browser, url, width, height, zoom,
          { stage: 'horeb', parts: 0, tier, ch, route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true });
        await passSharonIntro(page);
        const wrong = await page.evaluate(t => BO.content3d.horeb.quiz[0].q[t].options.filter(o => !o.ok).map(o => o.label), tier);
        await steady(page, '.panel3', wrong[0], size + ' ' + tier + ' 샤론의 물음');
        if (tier === 't1') await page.screenshot({ path: path.join(output, 'sharon-' + width + (zoom === 1 ? '' : '-big') + '.png') });
        assert.deepEqual(errors, []);
        await page.close();
        count++;
      }
      const { page, errors } = await open(browser, url, width, height, zoom,
        { stage: 'gates', parts: 3, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true });
      await page.locator('.overlay3 .opt').first().waitFor();
      const wrong = await page.evaluate(() => BO.content.scenes['EX-01'].gates.t1[0].options.filter(o => !o.ok).map(o => o.label));
      await steady(page, '.overlay3', wrong[0], size + ' 호렙 관문 고르기');
      assert.deepEqual(errors, []);
      await page.close();
      count++;
    }
    console.log('3D 오답 뒤 보기 고정 ' + count + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
