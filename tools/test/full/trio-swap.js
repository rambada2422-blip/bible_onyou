/* 합격한 세 친구 (web3d/js/trio-swap.js, 대표 2026-12-24)가 홍해 밖의 장면에 제대로 서는지 본다.
 *   1) 파일을 못 읽으면 처음 모델로 이어 간다  2) 같은 친구가 여러 장면에 서도 저마다 하나씩 갖는다
 *   3) 한 파일로 묶은 호렙·고센·부두·가마와, 원정 안의 두 창에서 새 모델이 선다 (바깥에서 받아 오지 않음)
 * 사용: node tools/test/full/trio-swap.js [사진 폴더]
 */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs/promises'), path = require('node:path');
const { chromium } = require('playwright'), { gameOrigin, proxy } = require('../game-server');
const out = path.resolve(process.argv[2] || 'dist/check/trio-swap'), errors = [];
// 장면이 만든 친구를 모아 둔다. 놀이에는 손대지 않는다.
const spy = () => { let hold; window.__kids = []; Object.defineProperty(window, 'BO3D', { configurable: true, get: () => hold, set(v) { if (v === hold) return; hold = v; let models; Object.defineProperty(v, 'models', { configurable: true, get: () => models, set(m) { if (m === models) return; models = m; let make = m.trioKid; Object.defineProperty(m, 'trioKid', { configurable: true, get: () => make, set(f) { make = (...a) => { const k = f(...a); if ('model' in k) window.__kids.push(k); return k; }; } }); } }); } }); };
async function open(browser, name, url, setup) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ko-KR', reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', e => errors.push(name + ': ' + e.message)); await p.addInitScript(spy); if (setup) await setup(p); await p.goto(url); return p;
}
const stand = async (where, name) => { await where.waitForFunction(() => window.__kids?.length >= 3 && window.__kids.slice(-3).every(k => k.model === 'glb'), null, { timeout: 60000 }); assert.deepEqual(await where.evaluate(() => window.__kids.slice(-3).map(k => k.id).sort()), ['choeon', 'hyu', 'onwoo'], name); };

async function safe(browser, origin) {
  let p = await open(browser, '못 읽음', origin + '/web3d/index.html', q => q.route('**/*.glb', r => r.fulfill({ status: 404, body: '' }))); await p.waitForFunction(() => window.BO3D?.models?.trioKid);
  assert.deepEqual(await p.evaluate(async () => { const k = BO3D.models.kid('hyu'); await new Promise(o => setTimeout(o, 1500)); k.update(0.1, 1); k.act('reach'); k.express('smile'); return [k.model, k.group.children.length, k.id]; }), ['code', 1, 'hyu']); await p.context().close();
  p = await open(browser, '여럿', origin + '/web3d/index.html'); await p.waitForFunction(() => window.BO3D?.models?.trioKid);
  const got = await p.evaluate(async () => {
    const wait = ms => new Promise(o => setTimeout(o, ms)), until = async f => { for (let i = 0; i < 400 && !f(); i++) await wait(50); return f(); }, M = BO3D.models, a = M.kid('hyu'), c = M.kid('hyu'), r = {}, step = list => list.forEach(k => k.update(0.016, 0));
    r.both = await until(() => { step([a, c]); return a.model === 'glb' && c.model === 'glb'; }); r.apart = a.group.children[0] !== c.group.children[0];
    await wait(2300); const d = M.kid('hyu'); r.reuse = d.model; r.back = await until(() => { step([a, c, d]); return [a, c, d].every(k => k.model === 'glb' && k.group.children.length === 1); }); r.distinct = new Set([a, c, d].map(k => k.group.children[0])).size; return r;
  });
  assert.deepEqual(got, { both: true, apart: true, reuse: 'glb', back: true, distinct: 3 }); await p.context().close(); console.log('못 읽으면 처음 모델 · 여러 장면에 저마다 하나씩');
}
const quay = async w => { await w.locator('#age0').tap(); await w.locator('#enter').tap(); await w.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap(); };
async function packed(browser, origin) {
  const offline = async p => { await p.route('**/*.glb', r => { errors.push('묶음이 바깥 파일을 찾음 ' + r.request().url()); return r.abort(); }); };
  for (const [name, url, go] of [
    ['호렙', '/preview3d.html', async p => { await p.locator('.tier').nth(1).tap(); await p.getByRole('button', { name: '탐험 시작', exact: true }).tap(); await p.locator('.route-opts .btn').filter({ hasText: '모세' }).tap(); }],
    ['고센', '/goshen.html', p => p.getByRole('button', { name: /8.*10세/ }).tap()],
    ['가마', '/dist/kiln-lookout.html', async p => { await p.locator('[data-age="0"]').tap(); await p.locator('#kilnStart').tap(); await p.getByRole('button', { name: '현장으로', exact: true }).tap(); }]
  ]) { const p = await open(browser, name, origin + url, offline); await go(p); await stand(p, name); await p.waitForTimeout(2500); await p.screenshot({ path: path.join(out, name + '.png') }); await p.context().close(); console.log(name + ' 묶음'); }
}
async function windows(browser, origin) {
  const offline = async p => { await p.route('**/*.glb', r => { errors.push('원정 창이 바깥 파일을 찾음 ' + r.request().url()); return r.abort(); }); };
  let p = await open(browser, '원정 부두', origin + '/dist/expedition.html', offline); await p.locator('#cx-quay').evaluate(e => e.click()); let f = await (await p.waitForSelector('#quay-frame')).contentFrame(); await quay(f); await stand(f, '원정 부두'); await p.waitForTimeout(2500); await p.screenshot({ path: path.join(out, '원정-부두.png') }); await p.context().close();
  p = await open(browser, '원정 고센', origin + '/dist/expedition.html#road-goshen', async q => { await offline(q); await q.route('**/goshen.html*', r => r.fulfill({ status: 404, body: '' })); });
  await p.waitForFunction(() => document.querySelector('iframe')); f = await (await p.waitForSelector('iframe')).contentFrame(); await stand(f, '원정 고센'); await p.waitForTimeout(2500); await p.screenshot({ path: path.join(out, '원정-고센.png') }); await p.context().close(); console.log('원정 안의 부두·고센 창');
}
(async () => {
  await fs.mkdir(out, { recursive: true }); const browser = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { const origin = await gameOrigin(browser); await Promise.all([safe(browser, origin).then(() => packed(browser, origin)), windows(browser, origin)]); assert.deepEqual(errors, []); console.log('no errors'); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
