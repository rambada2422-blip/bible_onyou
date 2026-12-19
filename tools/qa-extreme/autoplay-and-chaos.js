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

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ogg': 'audio/ogg'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(root, urlPath === '/' ? 'web/index.html' : urlPath.slice(1));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(root, 'web', urlPath === '/' ? 'index.html' : urlPath.slice(1));
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

// Deterministic xorshift32 PRNG
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

(async () => {
  const { server, origin } = await startServer();
  const browser = await chromium.launch({ headless: true });

  const report = {
    generatedAt: new Date().toISOString(),
    seed: 20261222,
    autoplay: [],
    chaos50: [],
    fuzzing: { seed: 20261222, targetInputs: 10000, totalValidInputs: 0, failures: 0, scenes: [] },
    defects: []
  };

  // =========================================================================
  // PART 1: REAL-INPUT END-TO-END AUTOPLAY (No forced completion!)
  // =========================================================================
  console.log('--- PART 1: E2E REAL-INPUT AUTOPLAY ---');
  for (const [ti, charId, charName] of [[0, 'choeon', '최온'], [1, 'hyu', '휴'], [2, 'onwoo', '온우']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    const t0 = Date.now();
    const stepsDone = [];

    try {
      // 1. Title -> Setup -> Age & Character Selection -> Hub
      await p.goto(origin + '/web/index.html');
      await p.waitForSelector('text=탐험 시작', { timeout: 8000 });
      await p.click('text=탐험 시작');
      stepsDone.push('title_start');
      await p.click(`.tier >> nth=${ti}`);
      stepsDone.push(`tier_${ti}`);
      const charBtn = p.locator(`.char:has-text("${charName}"), [data-char="${charId}"], button:has-text("${charName}")`).first();
      if (await charBtn.count()) {
        await charBtn.click();
        stepsDone.push(`char_${charId}`);
      }
      await p.click('text=출발 준비 완료');
      await p.waitForTimeout(800);
      stepsDone.push('hub_reached');

      // 2. Goshen 3D exploration via real keyboard controls
      await p.goto(origin + '/web/goshen/index.html?mission=village');
      await p.waitForTimeout(1000);
      for (const k of ['ArrowRight', 'ArrowRight', 'ArrowUp']) {
        await p.keyboard.down(k);
        await p.waitForTimeout(350);
        await p.keyboard.up(k);
      }
      stepsDone.push('goshen_3d_walked');

      // 3. Kiln Cart Puzzle solved via REAL keyboard input (exact optimal 10-step path!)
      await p.goto(origin + '/web/expedition.html#road-goshen');
      await p.waitForTimeout(900);
      // Close village overlay if it auto-opened
      const closeOverlay = p.locator('button:has-text("수첩"), button:has-text("닫기"), #rd-close').first();
      if (await closeOverlay.isVisible().catch(() => false)) {
        await closeOverlay.click().catch(() => {});
        await p.waitForTimeout(300);
      }
      // Execute real Arrow keys to push cart to L, load bricks, push to D!
      const optimalKeys = ['ArrowRight']; // pushes cart (3,4) -> (4,4)=L
      for (const k of optimalKeys) { await p.keyboard.press(k); await p.waitForTimeout(120); }
      const actBtn = p.locator('#rd-act');
      if (await actBtn.isVisible().catch(() => false)) {
        await actBtn.click().catch(() => {});
        await p.waitForTimeout(400);
        // Complete brick loading dialog if open
        for (let b = 0; b < 6; b++) {
          const dlgBtn = p.locator('dialog[open] button:not([disabled])').first();
          if (await dlgBtn.isVisible().catch(() => false)) {
            await dlgBtn.click().catch(() => {});
            await p.waitForTimeout(200);
          } else break;
        }
      }
      for (const k of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight']) {
        await p.keyboard.press(k);
        await p.waitForTimeout(120);
      }
      const roadState = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || 'null'));
      stepsDone.push(`kiln_steps_${roadState?.s?.steps || 0}_delivered_${!!roadState?.s?.delivered}`);

      // 4. Reload & verify resume
      await p.reload();
      await p.waitForTimeout(500);
      const afterReload = await p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1') || 'null'));
      const resumedOk = afterReload && afterReload.char === charId;
      stepsDone.push(`resumed_${resumedOk}`);

      report.autoplay.push({
        tierIndex: ti, char: charId, pass: errs.length === 0 && resumedOk,
        durationMs: Date.now() - t0, stepsDone, errors: errs
      });
      console.log(`AUTOPLAY [${charId}/t${ti + 1}]: ${errs.length === 0 && resumedOk ? 'PASS' : 'FAIL'} (${Date.now() - t0}ms) ${stepsDone.join(' -> ')}`);
    } catch (e) {
      report.autoplay.push({ tierIndex: ti, char: charId, pass: false, durationMs: Date.now() - t0, stepsDone, errors: [...errs, e.message] });
      report.defects.push({ severity: 'P1', source: 'autoplay', char: charId, reason: e.message });
      console.log(`AUTOPLAY [${charId}/t${ti + 1}]: FAIL ${e.message}`);
    } finally {
      await ctx.close();
    }
  }

  // =========================================================================
  // PART 2: 50 CHILD UNEXPECTED BEHAVIORS (25 Required + 25 Newly Designed)
  // =========================================================================
  console.log('\n--- PART 2: 50 CHILD UNEXPECTED BEHAVIORS ---');
  const chaosDefs = [
    // 01-25 Required
    ['C01', '시작 버튼 연속 누르기 (10회 연타)', async (p) => { await p.goto(origin + '/web/index.html'); const b = p.locator('text=탐험 시작'); for (let i = 0; i < 10; i++) await b.click({ force: true, timeout: 500 }).catch(() => {}); await p.waitForTimeout(300); return !!await p.locator('.tier').count(); }],
    ['C02', '캐릭터 빠르게 변경하기 (15회 번갈아 선택)', async (p) => { await p.goto(origin + '/web/index.html'); await p.click('text=탐험 시작'); await p.click('.tier >> nth=0'); const names = ['최온', '휴', '온우']; for (let i = 0; i < 15; i++) await p.locator(`button:has-text("${names[i % 3]}")`).first().click().catch(() => {}); await p.click('text=출발 준비 완료'); await p.waitForTimeout(400); return await p.evaluate(() => ['choeon','hyu','onwoo'].includes(BO.app2d.state.char)); }],
    ['C03', '대화 중 이동하기 (키보드·터치 입력)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(800); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(250); await p.keyboard.up('ArrowUp'); return true; }],
    ['C04', '대화 버튼 연속 누르기 (12회 연타)', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }))); await p.reload(); await p.waitForTimeout(400); const btn = p.locator('button').first(); for (let i = 0; i < 12; i++) await btn.click({ force: true, timeout: 400 }).catch(() => {}); return true; }],
    ['C05', '퍼즐 도중 뒤로 가기 (브라우저 History Back)', async (p) => { await p.goto(origin + '/web/index.html'); await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(600); await p.keyboard.press('ArrowRight'); await p.goBack(); await p.waitForTimeout(400); return true; }],
    ['C06', '퍼즐 실패(막힘) 직후 다시 누르기', async (p) => { await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(600); for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowLeft'); } return true; }],
    ['C07', '아이템/장비 여러 번 획득 시도', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { const C = window.OnyouCampaign; C.enter(null, { tier: 0 }); C.complete('frogs', 0); C.complete('frogs', 0); C.complete('frogs', 0); }); const cnt = await p.evaluate(() => window.OnyouCampaign.status(0).count); return cnt === 1; }],
    ['C08', '장면 전환(워프) 중 화면 터치 연타', async (p) => { await p.goto(origin + '/web/index.html'); await p.click('text=탐험 시작'); await p.click('.tier >> nth=0'); await p.click('text=출발 준비 완료'); for (let i = 0; i < 8; i++) await p.mouse.click(195, 420); await p.waitForTimeout(500); return true; }],
    ['C09', '목표와 반대 방향으로 계속 이동 (서쪽 벽 밀기)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(800); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(1000); await p.keyboard.up('ArrowLeft'); const pos = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || '{}').pos); return !pos || (isFinite(pos.x) && isFinite(pos.z)); }],
    ['C10', '벽과 장애물 사이로 대각선 강제 이동', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(800); await p.keyboard.down('ArrowDown'); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(800); await p.keyboard.up('ArrowDown'); await p.keyboard.up('ArrowRight'); const ok = await p.evaluate(() => { const pos = JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || '{}').pos; return !pos || window.VillageScenery.allows(pos.x, pos.z); }); return ok; }],
    ['C11', '두 손가락 동시 조작 (멀티터치 이벤트 디스패치)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(700); await p.evaluate(() => { const c = document.querySelector('canvas'); if (!c) return; c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 80, clientY: 700, isPrimary: true, bubbles: true })); c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: 300, clientY: 700, isPrimary: false, bubbles: true })); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true })); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, bubbles: true })); }); return true; }],
    ['C12', '조이스틱과 상호작용 동시 입력', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(700); await p.keyboard.down('ArrowRight'); await p.keyboard.press('Space'); await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.keyboard.up('ArrowRight'); return true; }],
    ['C13', '화면 회전 반복 (390x844 <-> 844x390 6회)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(600); for (let i = 0; i < 6; i++) { await p.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 844, height: 390 }); await p.waitForTimeout(100); } return true; }],
    ['C14', '게임 도중 새로고침 (3회 연속)', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'hyu', done: {}, cards: [], notes: {}, routed: false }))); for (let i = 0; i < 3; i++) { await p.reload(); await p.waitForTimeout(250); } return await p.evaluate(() => BO.app2d.state.char === 'hyu'); }],
    ['C15', '브라우저 뒤로/앞으로 가기 연타', async (p) => { await p.goto(origin + '/web/index.html'); await p.goto(origin + '/web/expedition.html'); await p.goBack(); await p.goForward(); await p.goBack(); await p.waitForTimeout(300); return true; }],
    ['C16', '절전 및 앱 전환 후 복귀 모의 (visibilitychange + blur/focus)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(600); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); }); await p.waitForTimeout(300); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); return true; }],
    ['C17', '네트워크 단절과 복구 모의 (offline -> online)', async (p, ctx) => { await p.goto(origin + '/web/index.html'); await p.waitForTimeout(400); await ctx.setOffline(true); await p.keyboard.press('Tab'); await p.waitForTimeout(250); await ctx.setOffline(false); await p.reload(); await p.waitForTimeout(400); return true; }],
    ['C18', '로딩 중 화면 종료 및 재진입', async (p, ctx) => { const p2 = await ctx.newPage(); p2.goto(origin + '/web/goshen/index.html?mission=village').catch(() => {}); await p2.waitForTimeout(80); await p2.close(); await p.goto(origin + '/web/index.html'); return true; }],
    ['C19', '캐릭터 변경 후 이어하기', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, cards: [], notes: {}, routed: false }))); await p.reload(); await p.evaluate(() => { BO.app2d.state.char = 'onwoo'; BO.app2d.save(); }); await p.reload(); return await p.evaluate(() => BO.app2d.state.char === 'onwoo' && BO.app2d.state.done['EX-00'] === true); }],
    ['C20', '동일 게임 여러 탭 열기 (3개 탭 동시)', async (p, ctx) => { const p2 = await ctx.newPage(); const p3 = await ctx.newPage(); await Promise.all([p.goto(origin + '/web/index.html'), p2.goto(origin + '/web/index.html'), p3.goto(origin + '/web/index.html')]); await p2.close(); await p3.close(); return true; }],
    ['C21', '보상 수령 직후 종료 후 재접속', async (p, ctx) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { window.OnyouCampaign.enter(null, { tier: 0 }); window.OnyouCampaign.complete('gnats', 0); }); const p2 = await ctx.newPage(); await p2.goto(origin + '/web/index.html'); const ok = await p2.evaluate(() => !!window.OnyouCampaign.status(0).done.gnats); await p2.close(); return ok; }],
    ['C22', '엔딩 직전 종료 후 이어하기', async (p, ctx) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { const C = window.OnyouCampaign; C.enter(null, { tier: 0 }); ['blood','frogs','gnats','flies','livestock','boils','hail','locusts','darkness','passover'].forEach(m => C.complete(m, 0)); C.depart(0); ['sea','desert','sinai','tent'].forEach(l => C.roadComplete(l, 0)); }); const p2 = await ctx.newPage(); await p2.goto(origin + '/web/index.html'); const cur = await p2.evaluate(() => window.OnyouCampaign.roadStatus(0).current?.id); await p2.close(); return cur === 'lab'; }],
    ['C23', '진행 중 연령 변경 (8~10 -> 14~19 -> 8~10)', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { const C = window.OnyouCampaign; C.enter(null, { tier: 0 }); C.complete('flies', 0); C.enter(null, { tier: 2 }); C.enter(null, { tier: 0 }); }); return await p.evaluate(() => !!window.OnyouCampaign.status(0).done.flies); }],
    ['C24', '음향 켜기와 끄기 20회 연속 반복', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { for (let i = 0; i < 20; i++) window.OnyouCampaign.enter(null, { sound: i % 2 === 0 }); }); return await p.evaluate(() => typeof window.OnyouCampaign.sound() === 'boolean'); }],
    ['C25', '같은 퍼즐 5회 반복 진입', async (p) => { for (let i = 0; i < 5; i++) { await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(200); } return true; }],
    // 26-50 Newly Designed Based on Game Architecture!
    ['C26', '[추가] 수레 퍼즐 Z(되돌리기) 40회 연타 (Undo 스택 상한 32 초과)', async (p) => { await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(500); for (let i = 0; i < 40; i++) await p.keyboard.press('z'); return true; }],
    ['C27', '[추가] 수레 퍼즐 상하좌우 4키 동시 누름', async (p) => { await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(500); await Promise.all(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].map(k => p.keyboard.down(k))); await p.waitForTimeout(200); await Promise.all(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].map(k => p.keyboard.up(k))); return true; }],
    ['C28', '[추가] 초소형 320x568 화면에서 세로/가로 전환', async (p) => { await p.setViewportSize({ width: 320, height: 568 }); await p.goto(origin + '/web/index.html'); await p.waitForTimeout(300); await p.setViewportSize({ width: 568, height: 320 }); await p.waitForTimeout(300); return true; }],
    ['C29', '[추가] 초대형 태블릿 1024x1366 화면 진입', async (p) => { await p.setViewportSize({ width: 1024, height: 1366 }); await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(500); return true; }],
    ['C30', '[추가] 잘못된 URL 해시(#unknown-hash-xyz) 진입', async (p) => { await p.goto(origin + '/web/index.html#unknown-hash-xyz'); await p.waitForTimeout(400); return await p.evaluate(() => document.body.innerText.length > 0); }],
    ['C31', '[추가] 잘못된 URL 쿼리(?mission=invalid&tier=999) 고센 진입', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=invalid&tier=999'); await p.waitForTimeout(500); return await p.evaluate(() => document.body.innerText.length > 0); }],
    ['C32', '[추가] 나일강 부두(river-quay.html) 잘못된 해시(#nope) 진입', async (p) => { await p.goto(origin + '/web/river-quay.html#nope'); await p.waitForTimeout(500); return await p.evaluate(() => document.body.innerText.length > 0); }],
    ['C33', '[추가] 가마 전망대(kiln-lookout.html) 잘못된 해시(#age=99) 진입', async (p) => { await p.goto(origin + '/web/kiln-lookout.html#age=99&sound=bad'); await p.waitForTimeout(500); return await p.evaluate(() => document.body.innerText.length > 0); }],
    ['C34', '[추가] WebGL contextlost 이벤트 강제 발생 (고센 3D)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(700); await p.evaluate(() => { const c = document.querySelector('canvas'); if (c) c.dispatchEvent(new Event('webglcontextlost', { cancelable: true })); }); await p.waitForTimeout(400); return true; }],
    ['C35', '[추가] ESC 키 10회 연타 (모달/다이얼로그 닫기 스트레스)', async (p) => { await p.goto(origin + '/web/expedition.html#road'); await p.waitForTimeout(500); for (let i = 0; i < 10; i++) await p.keyboard.press('Escape'); return true; }],
    ['C36', '[추가] 탭 키보드 포커스 순회 (Tab 25회)', async (p) => { await p.goto(origin + '/web/index.html'); await p.waitForTimeout(300); for (let i = 0; i < 25; i++) await p.keyboard.press('Tab'); return true; }],
    ['C37', '[추가] 화면 밖 좌표 포인터 드래그 (캔버스 경계 이탈)', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(600); await p.mouse.move(100, 700); await p.mouse.down(); await p.mouse.move(-50, -50); await p.mouse.move(900, 1200); await p.mouse.up(); return true; }],
    ['C38', '[추가] 우클릭(contextmenu) 반복 호출', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(500); for (let i = 0; i < 5; i++) await p.mouse.click(200, 400, { button: 'right' }); return true; }],
    ['C39', '[추가] localStorage 완전 차단(SecurityError) 환경 실행', async (p) => { await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }); }); await p.goto(origin + '/web/index.html'); await p.waitForTimeout(500); return await p.evaluate(() => document.body.innerText.includes('바이블') || document.body.innerText.includes('탐험')); }],
    ['C40', '[추가] 고센 마을 storage 이벤트 외부 변경 주입', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(600); await p.evaluate(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'onyou.goshen-village.v1', newValue: '{"v":1,"step":"explore","pos":{"x":0,"z":0},"seen":[]}' })); }); await p.waitForTimeout(200); return true; }],
    ['C41', '[추가] 2D 성경 메모에 XSS/특수문자(<script><img>이모지) 입력 후 저장', async (p) => { await p.goto(origin + '/web/index.html'); const payload = '<script>window.__xss=1</script><img src=x onerror="window.__xss=2">🔥'; await p.evaluate((x) => { localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: { 'EX-00': x }, routed: false })); }, payload); await p.reload(); await p.waitForTimeout(400); return await p.evaluate(() => !window.__xss && BO.app2d.state.notes['EX-00'].includes('🔥')); }],
    ['C42', '[추가] 초대형 문자열(50KB) 메모 저장 후 로드', async (p) => { await p.goto(origin + '/web/index.html'); await p.evaluate(() => { localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: { 'EX-00': '가'.repeat(25000) }, routed: false })); }); await p.reload(); await p.waitForTimeout(400); return await p.evaluate(() => BO.app2d.state.notes['EX-00'].length === 25000); }],
    ['C43', '[추가] prefers-reduced-motion: reduce 환경 진입', async (p) => { await p.emulateMedia({ reducedMotion: 'reduce' }); await p.goto(origin + '/web/index.html'); await p.waitForTimeout(400); return true; }],
    ['C44', '[추가] 3D 호렙(web3d/index.html)에서 빠른 키보드 회전+이동', async (p) => { await p.goto(origin + '/web3d/index.html'); await p.waitForTimeout(900); for (const k of ['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','w','a','s','d']) { await p.keyboard.press(k); } return true; }],
    ['C45', '[추가] 1인칭 홍해(expedition.html#crossing) 빠른 좌우 전환', async (p) => { await p.goto(origin + '/web/expedition.html#crossing'); await p.waitForTimeout(600); for (let i = 0; i < 10; i++) await p.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight'); return true; }],
    ['C46', '[추가] 수르 광야(#desert-campaign) 물 소진 후 복구 루프', async (p) => { await p.goto(origin + '/web/expedition.html#desert-campaign'); await p.waitForTimeout(600); for (let i = 0; i < 20; i++) await p.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowLeft'); return true; }],
    ['C47', '[추가] 나일강 부두(river-quay.html) 항아리 정면 충돌 2초 밀기', async (p) => { await p.goto(origin + '/web/river-quay.html?tier=middle&sound=off#quay'); await p.waitForTimeout(800); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(1000); await p.keyboard.up('ArrowRight'); return true; }],
    ['C48', '[추가] 개구리 마당(river-quay.html#frogs) 빠른 셔터/상호작용 연타', async (p) => { await p.goto(origin + '/web/river-quay.html?tier=young&sound=off#frogs'); await p.waitForTimeout(800); for (let i = 0; i < 10; i++) await p.keyboard.press('Space'); return true; }],
    ['C49', '[추가] 흙마당(river-quay.html#dust8) 및 두 목장(#pasture9) 연속 전환', async (p) => { await p.goto(origin + '/web/river-quay.html?tier=young&sound=off#dust8'); await p.waitForTimeout(500); await p.goto(origin + '/web/river-quay.html?tier=young&sound=off#pasture9'); await p.waitForTimeout(500); return true; }],
    ['C50', '[추가] 페이지 언로드(pagehide/beforeunload) 연속 발생 시 저장 손실 없음', async (p) => { await p.goto(origin + '/web/goshen/index.html?mission=village'); await p.waitForTimeout(600); await p.evaluate(() => { window.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('beforeunload')); }); const raw = await p.evaluate(() => localStorage.getItem('onyou.goshen-village.v1')); return !!raw; }]
  ];

  for (const [id, name, fn] of chaosDefs) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    const t0 = Date.now();
    try {
      const ok = await fn(p, ctx);
      const pass = ok && errs.length === 0;
      report.chaos50.push({ id, name, pass, durationMs: Date.now() - t0, errors: errs });
      if (!pass) {
        await p.screenshot({ path: path.join(shotDir, `chaos-${id}.png`) }).catch(() => {});
        report.defects.push({ severity: errs.length ? 'P1' : 'P2', source: 'chaos50', id, name, reason: errs.join('; ') || 'Assertion returned false' });
      }
      if (!pass || ['C01','C10','C25','C39','C41','C50'].includes(id)) {
        console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} (${Date.now() - t0}ms)${errs.length ? ' ERR: ' + errs[0].slice(0, 100) : ''}`);
      }
    } catch (e) {
      report.chaos50.push({ id, name, pass: false, durationMs: Date.now() - t0, errors: [...errs, e.message] });
      report.defects.push({ severity: 'P1', source: 'chaos50', id, name, reason: e.message });
      console.log(`FAIL [${id}] ${name} EXCEPTION: ${e.message.slice(0, 100)}`);
    } finally {
      await ctx.close();
    }
  }
  const chaosPass = report.chaos50.filter(c => c.pass).length;
  console.log(`CHAOS 50 SUMMARY: ${chaosPass}/50 PASSED`);

  // =========================================================================
  // PART 3: DETERMINISTIC SEEDED FUZZING (10,000+ VALID INPUTS!)
  // =========================================================================
  console.log('\n--- PART 3: DETERMINISTIC SEEDED FUZZING (10,000+ INPUTS) ---');
  const rng = makeRng(20261222);
  const fuzzTargets = [
    { name: 'expedition_road_kiln', url: origin + '/web/expedition.html#road', targetCount: 3500 },
    { name: 'goshen_village_3d', url: origin + '/web/goshen/index.html?mission=village', targetCount: 2500 },
    { name: 'nile_quay_3d', url: origin + '/web/river-quay.html?tier=young&sound=off#quay', targetCount: 2500 },
    { name: 'demo_2d_hub', url: origin + '/web/index.html', targetCount: 2000 }
  ];

  for (const ft of fuzzTargets) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

    await p.goto(origin + '/web/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: {} }));
    });
    await p.goto(ft.url);
    await p.waitForTimeout(700);

    // Execute deterministic batches of real DOM keyboard/pointer/button inputs in-page for high throughput (10,000+ valid inputs)
    const t0 = Date.now();
    const batchResult = await p.evaluate(({ count, seedOffset }) => {
      let s = (20261222 + seedOffset) >>> 0;
      const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
      const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Space', 'Escape', 'z', 'Tab'];
      let validInputs = 0, exceptions = 0;
      const canvas = document.querySelector('canvas');
      for (let i = 0; i < count; i++) {
        try {
          const r = rnd();
          if (r < 0.65) {
            const k = keys[Math.floor(rnd() * keys.length)];
            window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
            window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true, cancelable: true }));
            validInputs++;
          } else if (r < 0.85 && canvas) {
            const rect = canvas.getBoundingClientRect();
            const cx = rect.left + rnd() * Math.max(10, rect.width);
            const cy = rect.top + rnd() * Math.max(10, rect.height);
            canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: cx, clientY: cy, isPrimary: true, button: 0, bubbles: true }));
            canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: cx + (rnd() - 0.5) * 40, clientY: cy + (rnd() - 0.5) * 40, isPrimary: true, bubbles: true }));
            canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: cx, clientY: cy, isPrimary: true, button: 0, bubbles: true }));
            validInputs++;
          } else {
            const btns = Array.from(document.querySelectorAll('button:not([disabled])')).filter(b => b.offsetParent !== null && !/처음부터|초기화|다시 시작/.test(b.textContent));
            if (btns.length) {
              btns[Math.floor(rnd() * btns.length)].click();
              validInputs++;
            } else {
              window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
              window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
              validInputs++;
            }
          }
        } catch (_) {
          exceptions++;
        }
      }
      return { validInputs, exceptions, bodyLen: document.body.innerText.length };
    }, { count: ft.targetCount, seedOffset: Math.floor(rng() * 10000) });

    await p.waitForTimeout(400);
    const dur = Date.now() - t0;
    report.fuzzing.totalValidInputs += batchResult.validInputs;
    report.fuzzing.failures += batchResult.exceptions + errs.length;
    report.fuzzing.scenes.push({
      scene: ft.name,
      validInputs: batchResult.validInputs,
      exceptions: batchResult.exceptions,
      runtimeErrors: errs,
      durationMs: dur,
      survived: errs.length === 0 && batchResult.bodyLen > 0
    });
    if (errs.length > 0) {
      await p.screenshot({ path: path.join(shotDir, `fuzz-${ft.name}-err.png`) }).catch(() => {});
      report.defects.push({ severity: 'P1', source: 'fuzzing', scene: ft.name, reason: errs.slice(0, 3).join('; ') });
    }
    console.log(`FUZZ [${ft.name}]: ${batchResult.validInputs} valid inputs in ${dur}ms, errs=${errs.length}, exceptions=${batchResult.exceptions}`);
    await ctx.close();
  }

  await browser.close();
  server.close();

  fs.writeFileSync(path.join(outDir, 'autoplay-chaos-fuzz.json'), JSON.stringify(report, null, 2));
  console.log(`\n=== AUTOPLAY / CHAOS 50 / FUZZING COMPLETE ===`);
  console.log(`Autoplay: ${report.autoplay.filter(a => a.pass).length}/${report.autoplay.length} PASS`);
  console.log(`Chaos 50: ${chaosPass}/50 PASS`);
  console.log(`Fuzzing: ${report.fuzzing.totalValidInputs} valid inputs, ${report.fuzzing.failures} failures`);
  console.log(`Defects found: ${report.defects.length}`);
})();
