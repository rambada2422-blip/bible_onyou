// 시대 추리(요단 강) 자동 점검. 사용: node walkJ.js <tierIndex> <outDir> [dsf] [url]
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict'); // 2차-09
const ti = process.argv[2] || '1', out = process.argv[3], dsf = Number(process.argv[4] || '1');
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const vp = (process.env.BO_VIEWPORT || '390x844').split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: vp[0] || 390, height: vp[1] || 844 }, deviceScaleFactor: dsf });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.BO3D_TEST = true; });
  const errs = []; let n = 0;
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  const checkLayout = process.env.BO_CHECK_LAYOUT === '1';
  const shot = async (label) => {
    n++;
    if (checkLayout) {
      const issues = await p.evaluate(() => {
        const out = [];
        const W = window.innerWidth, H = window.innerHeight;
        if (document.documentElement.scrollWidth > W + 1) out.push(`overflowX:${document.documentElement.scrollWidth}>${W}`);
        const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0; };
        for (const el of document.querySelectorAll('.overlay3 .sheet-foot button, .cam3, .dex3, .hud3 button')) {
          if (!vis(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) {
            out.push(`clip(${(el.textContent || el.className).trim().slice(0, 16)}:${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)})`);
          }
        }
        return out;
      });
      if (issues.length) errs.push(`layout(${label}): ${issues.join('; ')}`);
    }
    await p.screenshot({ path: path.join(out, String(n).padStart(2, '0') + '-' + label + '.png') });
  };
  const st = () => p.evaluate(() => BO3D.debug.state());
  const url = process.argv[5] || (await gameOrigin(b)) + '/preview3d.html';
  await p.goto(url);
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.fonts.ready);
  const { C, C3 } = await p.evaluate(() => ({ C: BO.content, C3: BO.content3d }));
  const tier = C.tiers[Number(ti)].id, JD = C3.jordan, ALT = C.scenes['ALT-02'];
  await p.click('.tier >> nth=' + ti);
  await p.click('text=탐험 시작'); await p.waitForTimeout(600);
  await shot('route');
  await p.click('.route-opts .btn:has-text("여호수아")'); await p.waitForTimeout(900);
  await shot('warp');
  await p.waitForSelector('text=둘러보자', { timeout: 40000 }); await p.waitForTimeout(1800);
  await shot('story');
  await p.click('text=둘러보자'); await p.waitForTimeout(1500);
  await shot('arrive');
  console.log('level', await p.evaluate(() => BO3D.debug.level()));
  const J = await p.evaluate(() => BO3D.debug.jordan());
  async function walkTo(x, z) {
    for (let i = 0; i < 300; i++) {
      const s = await st();
      if (s.state !== 'explore') break;
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
      if (d < 0.7) break;
      await p.evaluate(([yaw]) => { BO3D.debug.yaw(yaw); BO3D.debug.stick(0, 1); }, [Math.atan2(dx, dz)]);
      await p.waitForTimeout(120);
    }
    await p.evaluate(() => BO3D.debug.stick(0, 0)); await p.waitForTimeout(400);
  }
  const aim = async (x, z) => { await p.evaluate(([x, z]) => { const s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z)); }, [x, z]); await p.waitForTimeout(2800); };
  const snap = async (label) => { await p.click('.cam3'); await p.waitForTimeout(700); await shot(label); console.log(label, JSON.stringify(await p.evaluate(() => BO3D.debug.clues()))); };
  const T = Object.fromEntries(J.targets.map((t) => [t[0], t]));
  // 강가로 내려가 본다 (경계 확인)
  await walkTo(-3, 4); await p.waitForTimeout(400); await shot('boundary');
  console.log('boundary', JSON.stringify(await st()));
  await walkTo(9, 12);
  await aim(T.ark[1], T.ark[3]); await snap('clue-ark');
  await aim(T.bed[1], T.bed[3]); await snap('clue-bed');
  await aim(T.jericho[1], T.jericho[3]); await snap('clue-jericho');
  await walkTo(-20, 11.5);
  await aim(T.people[1], T.people[3]);
  // 걷는 행렬 사이 빈틈이 사진 칸에 걸리면 사람이 둘 넘게 크게 담기지 않는다. 아이처럼 조금 뒤 다시 찍는다 (고칠 곳 10).
  for (let k = 0; k < 4 && !(await p.evaluate(() => BO3D.debug.clues())).includes('people'); k++) { if (k) await p.waitForTimeout(1200); await snap('clue-people'); }
  await aim(T.leader[1], T.leader[3]); await snap('clue-leader');
  await p.click('.dex3'); await p.waitForTimeout(500); await shot('notebook');
  await p.click('text=닫기'); await p.waitForTimeout(300);
  await p.click('text=추리하기'); await p.waitForTimeout(500);
  const evs = JD.evidence.filter((e) => e.tiers.includes(tier));
  const next = async () => { await p.click('.overlay3 .sheet-foot .btn.onpaper'); await p.waitForTimeout(450); };
  const pickOk = async (q) => p.click('.overlay3 .opt:has-text("' + q.options.find((o) => o.ok).label + '")');
  let ei = 0;
  for (const e of evs) {
    ei++;
    if (ei === 1) { // 일부러 맞지 않는 사진을 먼저 골라 본다
      const wrong = JD.clues.find((c) => !e.ok.includes(c.id));
      if (wrong) { await p.click('.evi:has-text("' + wrong.name + '")'); await p.waitForTimeout(300); await shot('evidence-look'); }
    }
    const okc = ei === 3 ? JD.clues.find((c) => c.id === 'ark') : JD.clues.find((c) => e.ok.includes(c.id));
    await p.click('.evi:has-text("' + okc.name + '")'); await p.waitForTimeout(300);
    if (e.find) { await p.click('text=찾아서 읽었어요'); await p.waitForTimeout(200); await pickOk(e.find.confirm); await p.waitForTimeout(300); }
    await shot('evidence' + ei);
    await next();
  }
  await p.click('text=찾아서 읽었어요'); await p.waitForTimeout(200); await pickOk(JD.river.confirm); await p.waitForTimeout(300);
  await shot('river');
  await next(); // 손질-03: 8~10세도 마지막 추리(견주기)가 있다
  if (tier === 't1') { // 손질-03: 2D 여호수아 길과 같은 견주기. 틀린 쪽을 먼저 골라 본다
    const pq = ALT.spot.t1.pair;
    await p.click('.overlay3 .opts.pair .opt:has-text("' + pq.options.find((o) => !o.ok).label + '")'); await p.waitForTimeout(300);
    await shot('pair-look');
    await p.click('.overlay3 .opts.pair .opt:has-text("' + pq.options.find((o) => o.ok).label + '")');
    await p.locator('.overlay3 .note.good b').waitFor();
    assert.equal(await p.locator('.overlay3 .note.good b').innerText(), pq.done);
  }
  if (tier === 't2') { for (const o of ALT.spot.t2.options.filter((x) => x.ok)) await p.click('.overlay3 .opt:has-text("' + o.label + '")'); await p.click('.overlay3 .sheet-body .btn.plain'); }
  if (tier === 't3') { const cv = ALT.spot.t3.accept[0].split(':'); const ins = await p.$$('.refin input'); await ins[0].fill(cv[0]); await ins[1].fill(cv[1]); await p.click('.refin .btn'); }
  await p.waitForTimeout(300); await shot('final');
  await next(); await shot('conclusion');
  await next();
  // 2차-09: 타임머신 다시 맞추기는 2D처럼 물음을 바로 보인다 ('찾아서 읽었어요' 없음). 맞히면 물음의 done 글이 나온다.
  assert.equal(await p.locator('.overlay3 .q-kicker').innerText(), '타임머신 다시 맞추기');
  assert.equal(await p.getByRole('button', { name: '찾아서 읽었어요' }).count(), 0, "다시 맞추기에 '찾아서 읽었어요'가 있다");
  assert.equal(await p.locator('.overlay3 .q-prompt').innerText(), ALT.back.confirm.prompt);
  await pickOk(ALT.back.confirm); await p.waitForTimeout(300);
  assert.equal(await p.locator('.overlay3 .note.good b').innerText(), ALT.back.confirm.done || '성경에 그렇게 기록되어 있어요.');
  await shot('back');
  await next(); await shot('bonus-card');
  await next();
  await p.waitForFunction(() => BO3D.debug.level() === 'horeb' && BO3D.debug.state().state === 'explore', null, { timeout: 40000 });
  await p.getByRole('button', { name: '어떻게 하나요?' }).waitFor();
  await shot('horeb');
  console.log(tier, 'shots:', n, 'level', await p.evaluate(() => BO3D.debug.level()), JSON.stringify(await st()), errs.length ? '\nERR ' + errs.slice(0, 8).join('\n') : 'no errors');
  await b.close();
})().catch((e) => { console.error('FAIL', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
