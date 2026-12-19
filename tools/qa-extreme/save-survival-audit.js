#!/usr/bin/env node
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
const shotDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/shots');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(shotDir, { recursive: true });

// Simple static server serving web/ and web3d/ and dist/
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(root, urlPath === '/' ? 'web/index.html' : urlPath.slice(1));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(root, 'web', urlPath === '/' ? 'index.html' : urlPath.slice(1));
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

(async () => {
  const { server, origin } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const results = [];
  const defects = [];

  async function runCase(id, name, fn) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const errors = [];
    const attachErrs = (p) => {
      p.on('pageerror', e => errors.push('pageerror: ' + e.message));
      p.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
    };
    const t0 = Date.now();
    try {
      const detail = await fn(ctx, attachErrs);
      const passed = detail.pass && errors.filter(e => !detail.allowErrors).length === 0;
      results.push({ id, name, durationMs: Date.now() - t0, errors, ...detail, pass: passed });
      if (!passed) {
        defects.push({ id, name, severity: detail.severity || 'P1', reason: detail.reason || errors.join('; ') });
      }
      console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${name} (${Date.now() - t0}ms)${detail.note ? ' — ' + detail.note : ''}${errors.length ? ' [ERR: ' + errors[0].slice(0, 100) + ']' : ''}`);
    } catch (e) {
      results.push({ id, name, pass: false, durationMs: Date.now() - t0, errors: [...errors, 'exception: ' + e.message] });
      defects.push({ id, name, severity: 'P0', reason: e.message });
      console.log(`FAIL [${id}] ${name} EXCEPTION: ${e.message}`);
    } finally {
      await ctx.close();
    }
  }

  // S01: Legacy v1 save load (2D demo + Goshen + Road)
  await runCase('S01', '이전 버전 저장 불러오기 (v1 2D/고센/수첩)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    const legacyDemo = { v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, cards: [{ ref: '출 1:11', title: '국고성', scene: 'EX-00', bonus: false }], notes: { 'EX-00': '벽돌', 'LEGACY_REMOVED_SCENE': '옛날 메모' }, routed: false };
    await p.evaluate((d) => localStorage.setItem('bo_demo_v1', JSON.stringify(d)), legacyDemo);
    await p.reload();
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => ({ state: window.BO?.app2d?.state, raw: localStorage.getItem('bo_demo_v1') }));
    const pass = after.state?.tier === 't1' && after.state?.char === 'choeon' && after.state?.done?.['EX-00'] === true && after.state?.oldNotes?.LEGACY_REMOVED_SCENE === '옛날 메모';
    return { pass, note: `oldNotes preserved=${!!after.state?.oldNotes?.LEGACY_REMOVED_SCENE}`, before: legacyDemo, after: after.state };
  });

  // S02: Version migration (frog-court v1 -> v2, old notes migration)
  await runCase('S02', '새 버전으로 이전 (구버전 장면 메모·frog-court v1->v2)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't2', char: 'hyu', done: {}, cards: [], notes: { 'OLD_SCENE_99': '소중한 기록' }, routed: false }));
    });
    await p.reload();
    await p.waitForTimeout(500);
    // Trigger a save
    await p.evaluate(() => { BO.app2d.state.notes['EX-00'] = '새 기록'; BO.app2d.save(); });
    const raw = await p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')));
    const pass = raw.oldNotes?.OLD_SCENE_99 === '소중한 기록' && raw.notes?.['EX-00'] === '새 기록';
    return { pass, note: `migrated oldNotes=${JSON.stringify(raw.oldNotes)}` };
  });

  // S03: 2D -> 3D Goshen immediate close
  await runCase('S03', '2D에서 3D 고센 진입 직후 강제 종료', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'onwoo', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: true, slots: {} }));
    });
    await p.goto(origin + '/goshen/index.html?mission=village');
    await p.waitForTimeout(400);
    await p.close(); // abrupt close right after entering 3D!
    const p2 = await ctx.newPage(); attachErrs(p2);
    await p2.goto(origin + '/index.html');
    await p2.waitForTimeout(400);
    const snap = await p2.evaluate(() => ({ demo: localStorage.getItem('bo_demo_v1'), camp: localStorage.getItem('onyou.campaign.v1'), goshen: localStorage.getItem('onyou.goshen-village.v1') }));
    const demo = JSON.parse(snap.demo || 'null');
    const pass = demo && demo.char === 'onwoo' && demo.tier === 't1';
    return { pass, note: `2D save intact=${pass}, goshenKey=${snap.goshen ? 'present' : 'not-yet-written'}` };
  });

  // S04: 3D Goshen -> 2D Road return immediate close
  await runCase('S04', '3D 고센에서 2D 수첩 복귀 직후 강제 종료', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({ v: 1, step: 'puzzle', pos: { x: 2, z: 4 }, seen: ['family'], at: Date.now() }));
    });
    await p.goto(origin + '/expedition.html');
    await p.waitForTimeout(400);
    await p.close();
    const p2 = await ctx.newPage(); attachErrs(p2);
    await p2.goto(origin + '/goshen/index.html');
    await p2.waitForTimeout(500);
    const goshen = await p2.evaluate(() => JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || 'null'));
    const pass = goshen && goshen.step === 'puzzle' && goshen.seen.includes('family');
    return { pass, note: `goshen step=${goshen?.step}, seen=${JSON.stringify(goshen?.seen)}` };
  });

  // S05: Mid-puzzle exit (kiln cart pushed halfway)
  await runCase('S05', '퍼즐 진행 중 종료 후 이어하기 (수레 중간 위치 보존)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/expedition.html#road');
    await p.waitForTimeout(800);
    // Dismiss any cover/village modal if present, or directly open road
    const beforeRoad = await p.evaluate(() => localStorage.getItem('onyou.exodus.road.v1'));
    // Simulate mid-puzzle state via real keyboard input on road if active, or inject + move
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(250);
    const midRoad = await p.evaluate(() => localStorage.getItem('onyou.exodus.road.v1'));
    await p.close();
    const p2 = await ctx.newPage(); attachErrs(p2);
    await p2.goto(origin + '/expedition.html#road');
    await p2.waitForTimeout(600);
    const afterRoad = await p2.evaluate(() => localStorage.getItem('onyou.exodus.road.v1'));
    const pass = midRoad === afterRoad;
    return { pass, note: `midRoad len=${(midRoad || '').length}, preserved=${pass}` };
  });

  // S06: Post-reward exit & duplicate reward prevention
  await runCase('S06', '보상 획득 직후 종료 및 보상 무한 복제 방지', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      const st = { v: 1, tier: 't1', char: 'hyu', done: { 'EX-00': true }, cards: [{ ref: '출 1:11', title: '국고성', scene: 'EX-00', bonus: false }], notes: {}, routed: false };
      localStorage.setItem('bo_demo_v1', JSON.stringify(st));
    });
    await p.reload();
    await p.waitForTimeout(500);
    const cardsBefore = await p.evaluate(() => BO.app2d.state.cards.length);
    await p.close();
    const p2 = await ctx.newPage(); attachErrs(p2);
    await p2.goto(origin + '/index.html');
    await p2.waitForTimeout(500);
    const cardsAfter = await p2.evaluate(() => BO.app2d.state.cards.length);
    const pass = cardsBefore === 1 && cardsAfter === 1;
    return { pass, note: `cardsBefore=${cardsBefore}, cardsAfter=${cardsAfter}` };
  });

  // S07: Interrupted save (truncated JSON)
  await runCase('S07', '저장 작업 도중 중단 (잘린 JSON 복구 및 백업)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    const truncated = '{"v":1,"tier":"t1","char":"choeon","done":{"EX-00":tr';
    await p.evaluate((t) => localStorage.setItem('bo_demo_v1', t), truncated);
    await p.reload();
    await p.waitForTimeout(500);
    // Start fresh game and save -> must backup truncated raw to bo_demo_v1.unreadable
    await p.evaluate(() => { BO.app2d.state.tier = 't1'; BO.app2d.state.char = 'choeon'; BO.app2d.save(); });
    const check = await p.evaluate(() => ({
      cur: localStorage.getItem('bo_demo_v1'),
      backup: localStorage.getItem('bo_demo_v1.unreadable'),
      warn: document.getElementById('onyou-save-warning')?.textContent || ''
    }));
    const pass = check.backup === truncated && !!JSON.parse(check.cur || 'null') && check.warn.length > 0;
    return { pass, note: `backupPreserved=${check.backup === truncated}, warningShown=${check.warn.length > 0}` };
  });

  // S08: QuotaExceededError handling
  await runCase('S08', '저장 공간 부족 (QuotaExceededError) 시 기존 저장 보호 및 경고', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    const valid = JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, cards: [], notes: {}, routed: false });
    await p.evaluate((v) => localStorage.setItem('bo_demo_v1', v), valid);
    await p.reload();
    await p.waitForTimeout(400);
    const res = await p.evaluate(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { const e = new DOMException('Quota exceeded', 'QuotaExceededError'); throw e; };
      let ok;
      try {
        BO.app2d.state.done['EX-01'] = true;
        ok = BO.app2d.save();
      } finally {
        Storage.prototype.setItem = orig;
      }
      return { ok, preserved: localStorage.getItem('bo_demo_v1'), warn: document.getElementById('onyou-save-warning')?.textContent || '' };
    });
    const pass = res.ok === false && res.preserved === valid && res.warn.includes('저장할 수 없어요');
    return { pass, note: `saveReturned=${res.ok}, existingIntact=${res.preserved === valid}, warnShown=${res.warn.length > 0}` };
  });

  // S09: Corrupted save values across all major keys
  await runCase('S09', '잘못된 저장값 (null/배열/문자열/잘못된 타입) 처리', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', '["corrupt", 123]');
      localStorage.setItem('onyou.campaign.v1', '{"v":1,"slots":"not-an-object"}');
      localStorage.setItem('onyou.goshen-village.v1', '{"v":1,"step":"invalid_step","seen":"bad"}');
      localStorage.setItem('bo3d.save.v1', '{"stage":"horeb","parts":999,"tier":"t99"}');
    });
    await p.reload();
    await p.waitForTimeout(500);
    const ok2d = await p.evaluate(() => !!window.BO?.app2d?.state && BO.app2d.state.v === 1);
    await p.goto(origin + '/goshen/index.html?mission=village');
    await p.waitForTimeout(600);
    const okGoshen = await p.evaluate(() => document.body.innerText.length > 0);
    return { pass: ok2d && okGoshen, note: `2D recovered=${ok2d}, Goshen recovered=${okGoshen}` };
  });

  // S10: Partially missing fields (CRITICAL TEST: Goshen missing/NaN pos!)
  await runCase('S10', '일부 항목이 누락/손상된 저장값 (고센 pos 누락/NaN 및 2D 부분 누락)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    // Test 1: Goshen save with valid v=1, valid step, valid seen=[], BUT missing pos or pos:{x:null, z:"bad"}!
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({ v: 1, step: 'explore', seen: [] })); // pos MISSING!
    });
    await p.goto(origin + '/goshen/index.html?mission=village');
    await p.waitForTimeout(1200);
    // Check if village crashed or saved NaN/undefined pos!
    const afterMissingPos = await p.evaluate(() => ({
      raw: localStorage.getItem('onyou.goshen-village.v1'),
      hasCanvas: !!document.querySelector('canvas')
    }));
    // Test 2: Goshen save with pos: { x: NaN, z: NaN } (serialized as null) or { x: 9999, z: -9999 }
    await p.evaluate(() => {
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({ v: 1, step: 'explore', pos: { x: null, z: 'oops' }, seen: ['family'] }));
    });
    await p.reload();
    await p.waitForTimeout(1200);
    const afterBadPos = await p.evaluate(() => ({
      raw: localStorage.getItem('onyou.goshen-village.v1'),
      text: document.body.innerText.slice(0, 120)
    }));
    const badPosObj = JSON.parse(afterBadPos.raw || 'null');
    const posIsInvalid = !badPosObj || !badPosObj.pos || typeof badPosObj.pos.x !== 'number' || typeof badPosObj.pos.z !== 'number' || !isFinite(badPosObj.pos.x) || !isFinite(badPosObj.pos.z);
    if (posIsInvalid) {
      await p.screenshot({ path: path.join(shotDir, 'S10-goshen-bad-pos.png') });
    }
    return {
      pass: !posIsInvalid,
      severity: 'P1',
      reason: posIsInvalid ? `Goshen village-mission.js accepted invalid/missing pos without validation: ${afterBadPos.raw}` : '',
      note: `afterMissingPos=${afterMissingPos.raw}, afterBadPos=${afterBadPos.raw}`
    };
  });

  // S11: Multi-tab concurrent save (stale tab protection)
  await runCase('S11', '여러 탭에서 동시 저장 (오래된 탭 덮어쓰기 차단)', async (ctx, attachErrs) => {
    const p1 = await ctx.newPage(); attachErrs(p1);
    const p2 = await ctx.newPage(); attachErrs(p2);
    await p1.goto(origin + '/index.html');
    await p1.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
    });
    await p1.reload();
    await p2.goto(origin + '/index.html');
    await p1.waitForTimeout(400);
    await p2.waitForTimeout(400);
    // Tab 2 progresses and saves
    const tab2Saved = await p2.evaluate(() => {
      BO.app2d.state.done['EX-00'] = true;
      BO.app2d.state.notes['EX-00'] = '탭2 최신 기록';
      return BO.app2d.save();
    });
    // Tab 1 (stale) tries to save older state
    const tab1Saved = await p1.evaluate(() => {
      BO.app2d.state.notes['EX-00'] = '탭1 낡은 덮어쓰기';
      return BO.app2d.save();
    });
    const finalRaw = await p2.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')));
    const warn = await p1.evaluate(() => document.getElementById('onyou-save-warning')?.textContent || '');
    const pass = tab2Saved === true && tab1Saved === false && finalRaw.notes['EX-00'] === '탭2 최신 기록' && warn.includes('다른 창');
    return { pass, note: `tab2Saved=${tab2Saved}, tab1Blocked=${!tab1Saved}, finalNote=${finalRaw.notes['EX-00']}` };
  });

  // S12: Same device different age tier isolation
  await runCase('S12', '같은 기기에서 다른 연령 선택 시 슬롯 독립성', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.waitForTimeout(400);
    const check = await p.evaluate(() => {
      const C = window.OnyouCampaign;
      C.enter(null, { tier: 0 }); // 8~10
      C.complete('frogs', 0);
      C.enter(null, { tier: 1 }); // 11~13
      const middleDone = !!C.status(1).done.frogs;
      const youngDone = !!C.status(0).done.frogs;
      return { middleDone, youngDone };
    });
    const pass = check.middleDone === false && check.youngDone === true;
    return { pass, note: `youngDone=${check.youngDone}, middleDone=${check.middleDone}` };
  });

  // S13: Reconnect with different character (no cross-contamination)
  await runCase('S13', '다른 캐릭터로 재접속 시 캐릭터·진행도 정합성', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, cards: [], notes: {}, routed: false }));
    });
    await p.reload();
    await p.waitForTimeout(400);
    await p.evaluate(() => { BO.app2d.state.char = 'onwoo'; BO.app2d.save(); });
    await p.reload();
    await p.waitForTimeout(400);
    const st = await p.evaluate(() => BO.app2d.state);
    const pass = st.char === 'onwoo' && st.done['EX-00'] === true && st.tier === 't1';
    return { pass, note: `char=${st.char}, done=${JSON.stringify(st.done)}` };
  });

  // S14: Future schema version bump (v: 2)
  await runCase('S14', '저장 형식 버전 변경 (v:2 상위 버전 데이터 보호)', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    const futureSave = JSON.stringify({ v: 2, tier: 't1', char: 'choeon', done: { 'EX-00': true }, futureField: 'keep-me' });
    await p.evaluate((f) => localStorage.setItem('bo_demo_v1', f), futureSave);
    await p.reload();
    await p.waitForTimeout(400);
    // Before any new write, futureSave should STILL be in localStorage
    const beforeWrite = await p.evaluate(() => localStorage.getItem('bo_demo_v1'));
    // After user starts fresh and saves, futureSave MUST be backed up to .unreadable
    await p.evaluate(() => { BO.app2d.state.tier = 't1'; BO.app2d.state.char = 'hyu'; BO.app2d.save(); });
    const backup = await p.evaluate(() => localStorage.getItem('bo_demo_v1.unreadable'));
    const pass = beforeWrite === futureSave && backup === futureSave;
    return { pass, note: `untouchedBeforeWrite=${beforeWrite === futureSave}, backedUpOnWrite=${backup === futureSave}` };
  });

  // S15: Post-ending reconnect
  await runCase('S15', '엔딩 이후 재접속 시 완료 상태 및 보상 유지', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/index.html');
    const doneAll = { v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true, 'EX-01': true, 'ALT-02': true }, cards: [{ ref: '출 3:14', title: '스스로 있는 자', scene: 'EX-01', bonus: false }], notes: { 'EX-01': '떨기나무' }, routed: true };
    await p.evaluate((d) => {
      localStorage.setItem('bo_demo_v1', JSON.stringify(d));
      const C = window.OnyouCampaign;
      C.enter(null, { tier: 0 });
      ['blood','frogs','gnats','flies','livestock','boils','hail','locusts','darkness','passover'].forEach(m => C.complete(m, 0));
      C.depart(0);
      ['sea','desert','sinai','tent','lab'].forEach(l => C.roadComplete(l, 0));
    }, doneAll);
    await p.reload();
    await p.waitForTimeout(500);
    const check = await p.evaluate(() => ({
      demo: BO.app2d.state,
      campPassover: !!window.OnyouCampaign.status(0).done.passover,
      roadFinished: !!window.OnyouCampaign.roadStatus(0).done.lab
    }));
    const pass = check.demo.done['EX-01'] === true && check.demo.cards.length === 1 && check.campPassover && check.roadFinished;
    return { pass, note: `demoCards=${check.demo.cards.length}, campPassover=${check.campPassover}, roadFinished=${check.roadFinished}` };
  });

  // S16: Corrupted road.v1 (out-of-bounds map index / invalid cart coords)
  await runCase('S16', '수첩 원정 저장(road.v1) 범위 이탈 인덱스·좌표 복구', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/expedition.html#road');
    await p.evaluate(() => {
      localStorage.setItem('onyou.exodus.road.v1', JSON.stringify({ v: 1, i: 999, entries: [], undo: [], s: { x: 99, y: -5, cart: { x: 99, y: 99 }, turn: 0, notes: [], flags: {} } }));
    });
    await p.reload();
    await p.waitForTimeout(900);
    const state = await p.evaluate(() => ({
      raw: localStorage.getItem('onyou.exodus.road.v1'),
      hasCanvas: !!document.querySelector('canvas'),
      bodyLen: document.body.innerText.trim().length
    }));
    const pass = state.hasCanvas && state.bodyLen > 20;
    return { pass, severity: 'P0', reason: pass ? '' : 'Road crashed on out-of-bounds index/coords', note: `hasCanvas=${state.hasCanvas}, bodyLen=${state.bodyLen}` };
  });

  // S17: 3D Horeb/Jordan save survival (bo3d.save.v1 corrupted + stale tab)
  await runCase('S17', '3D 호렙·요단(bo3d.save.v1) 손상 복구 및 백업', async (ctx, attachErrs) => {
    const p = await ctx.newPage(); attachErrs(p);
    await p.goto(origin + '/web3d/index.html');
    await p.waitForTimeout(800);
    const bad3d = '{"stage":"horeb","tier":"t1","ch":"choeon","parts":999}';
    await p.evaluate((b) => localStorage.setItem('bo3d.save.v1', b), bad3d);
    await p.reload();
    await p.waitForTimeout(800);
    const check = await p.evaluate(() => ({
      raw: localStorage.getItem('bo3d.save.v1'),
      hasCanvas: !!document.querySelector('canvas')
    }));
    const pass = check.hasCanvas && check.raw === bad3d;
    return { pass, note: `3D loaded safely without clobbering unreadable save before user action` };
  });

  await browser.close();
  server.close();

  const summary = {
    generatedAt: new Date().toISOString(),
    total: results.length,
    passed: results.filter(r => r.pass).length,
    failed: results.filter(r => !r.pass).length,
    defects,
    results
  };
  fs.writeFileSync(path.join(outDir, 'save-survival.json'), JSON.stringify(summary, null, 2));
  console.log(`\n=== SAVE SURVIVAL COMPLETE: ${summary.passed}/${summary.total} PASSED, ${summary.failed} FAILED ===`);
  if (defects.length) console.log('DEFECTS FOUND:', JSON.stringify(defects, null, 2));
})();
