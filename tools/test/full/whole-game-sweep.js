/* 최종판 전체 게임 화면 점검 (12-16): 화면 6종 × 세 나이 = 18조합.
 * 휴대폰 실기기가 아니라 Chromium 모의 화면이다. 휴대폰 4종은 터치·모바일 흉내, 태블릿은 터치, PC는 마우스로 누른다.
 *   A. 본편 2D (dist/preview.html): 첫 화면 → 탐험 시작 → 나이·친구 → 출발 준비 완료 → 시간표(지도) → 열 재앙 원정
 *      → (휴대폰·태블릿) 가로로 돌리기 → 새로고침 뒤 같은 나이·친구로 이어짐.
 *   B. 원정 (dist/expedition.html): 표지 → '일곱 현장 원정' → 새 원정의 3D 고센 마을(그림이 한 가지 색이 아님)
 *      → 마을의 '원정 지도로 돌아가기' → 수첩 모형 지도 → 원정 메뉴 → '탐험 입구'(본편 첫 화면)
 *      → '다른 탐험' → '구름을 따라 · 출애굽기 원정'(원정 표지) → '길에 들어서기'(물벽 사이로 1인칭,
 *      그림이 한 가지 색이 아님) → 멈춤 → '탐험 입구' 링크.
 * 그 밖에: 첫 화면 소리 단추를 켰다 끄기, 브라우저 뒤로·앞으로 (원정 지도 ↔ 본편 첫 화면).
 * 단계마다: 주요 단추가 화면 안에 있고 그 가운데를 누르면 그 단추에 닿는다, 가로 넘침 없음, 깨진 그림 없음, 페이지 오류 없음.
 * 44px보다 작은 단추는 기존 시험과 같이 경고로만 적는다.
 * node tools/test/full/whole-game-sweep.js [결과 폴더] [조합 거르개, 예: 320x568-T1] */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/whole-game-sweep');
const filter = process.argv[3] ? new RegExp(process.argv[3]) : null;
const preview = path.resolve('dist/preview.html'), expedition = path.resolve('dist/expedition.html');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const SIZES = [
  ['320x568', { width: 320, height: 568 }, 'phone'],
  ['360x800', { width: 360, height: 800 }, 'phone'],
  ['390x844', { width: 390, height: 844 }, 'phone'],
  ['412x915', { width: 412, height: 915 }, 'phone'],
  ['태블릿768x1024', { width: 768, height: 1024 }, 'tablet'],
  ['PC1280x800', { width: 1280, height: 800 }, 'pc']
];
const AGES = ['8~10세', '11~13세', '14~19세'];
fs.mkdirSync(out, { recursive: true });

// 화면 상태 하나를 잰다: 대상 단추의 자리와 눌림, 가로 넘침, 깨진 그림, 44px 미만 단추.
async function examine(p, name, target, scope = 'body') {
  await p.evaluate(() => document.fonts.ready);
  return target.evaluate((el, scope) => {
    const visible = (n) => n.getClientRects().length && !n.closest('[hidden]') && getComputedStyle(n).visibility !== 'hidden';
    const box = el.getBoundingClientRect(), first = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    const root = document.querySelector(scope) || document.body;
    const items = [...root.querySelectorAll('button, a[href], summary, [role=button]')].filter(visible);
    const title = (x) => (x.getAttribute('aria-label') || x.innerText || x.id || x.tagName).trim().slice(0, 30);
    // 누를 수 있는 넓이: 그림 상자가 작아도 가운데에서 위아래·좌우 22px 지점이 그 단추에 닿으면 44px로 본다 (::after로 넓힌 손가락 자리).
    const reach = (n) => {
      const r = n.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      const at = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && n.contains(t); };
      return (r.height >= 43.5 || (at(cx, cy - 21.5) && at(cx, cy + 21.5))) && (r.width >= 43.5 || (at(cx - 21.5, cy) && at(cx + 21.5, cy)));
    };
    return {
      inView: box.top >= -1 && box.left >= -1 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1,
      hit: !!first && el.contains(first),
      clipped: document.documentElement.scrollWidth > innerWidth + 2,
      broken: [...document.images].filter((i) => visible(i) && i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-50)),
      // 창(메뉴 등)에 덮여 지금 누를 수 없는 단추는 크기를 따지지 않는다.
      under44: items.filter((n) => {
        const r = n.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!top && n.contains(top) && !reach(n);
      }).map(title)
    };
  }, scope);
}
// 그림이 실제로 그려졌는지: 화면 가운데(위아래 단추를 피한 곳)를 찍어 색이 여러 가지인지 센다.
// (3D 캔버스는 그린 뒤 버퍼를 비우므로 캔버스를 직접 읽지 않고 화면 사진을 읽는다.)
async function painted(p, element) {
  const b = await element.boundingBox();
  if (!b || b.width < 20 || b.height < 20) return 0;
  const png = await p.screenshot({ type: 'png', clip: { x: b.x + b.width * 0.25, y: b.y + b.height * 0.3, width: b.width * 0.5, height: b.height * 0.4 } });
  return p.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48).data, seen = new Set();
    for (let i = 0; i < d.length; i += 16) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
    return seen.size;
  }, png.toString('base64'));
}

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const rows = [];
  try {
    for (const [sizeName, size, kind] of SIZES) {
      for (let tier = 0; tier < 3; tier++) {
        const key = `${sizeName}-T${tier + 1}`;
        if (filter && !filter.test(key)) continue;
        const touch = kind !== 'pc';
        const row = { key, age: AGES[tier], steps: [], errors: [], warnings: [] };
        const note = (step, state, needView = true) => {
          row.steps.push(step);
          if (needView && (!state.inView || !state.hit)) row.errors.push(`${step}: 단추가 화면 밖이거나 가려짐`);
          if (state.clipped) row.errors.push(`${step}: 가로 넘침`);
          if (state.broken.length) row.errors.push(`${step}: 깨진 그림 ${state.broken.join(', ')}`);
          if (state.under44.length) row.warnings.push(`${step}: 44px 미만 ${state.under44.slice(0, 4).join('·')}`);
        };
        const tap = async (locator) => (touch ? locator.tap() : locator.click());
        const shot = async (p, name) => p.screenshot({ path: path.join(out, `${key}-${name}.jpg`), quality: 70 });

        /* A. 본편 2D */
        {
          const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: kind === 'phone', deviceScaleFactor: 1, reducedMotion: 'reduce' });
          const errors = [];
          context.on('weberror', (e) => errors.push(e.error().message));
          context.setDefaultTimeout(30000);
          const p = await context.newPage();
          try {
            await p.goto(pathToFileURL(preview).href);
            const start = p.locator('#title-main');
            await start.waitFor();
            note('2D 첫 화면', await examine(p, '첫 화면', start));
            if (tier === 1) await shot(p, 'A1-첫화면');
            // 소리 단추: 켜고 다시 끈다 (페이지 오류가 없어야 한다).
            const sound = p.locator('button.entry-sound');
            const was = await sound.getAttribute('aria-pressed');
            await tap(sound);
            await p.waitForFunction((w) => document.querySelector('button.entry-sound').getAttribute('aria-pressed') !== w, was);
            await tap(sound);
            await p.waitForFunction((w) => document.querySelector('button.entry-sound').getAttribute('aria-pressed') === w, was);
            await tap(start);
            await tap(p.locator('.tier').nth(tier));
            await tap(p.locator('.char').nth((tier + 1) % 3));
            const ready = p.getByRole('button', { name: '출발 준비 완료', exact: true });
            await ready.waitFor();
            note('2D 출발 준비', await examine(p, '출발', ready));
            await tap(ready);
            const map = p.locator('#campaign-open');
            await map.waitFor();
            note('2D 시간표', await examine(p, '시간표', map));
            const hubWho = await p.locator('.hub-head .who').innerText();
            assert(hubWho.includes(AGES[tier]), `${key}: 시간표에 나이 ${AGES[tier]} (${hubWho})`);
            await tap(map);
            const onward = p.locator('#campaign-continue');
            await onward.waitFor();
            note('2D 열 재앙 원정', await examine(p, '원정', onward));
            // 원정 화면 머리글: '11~13세 · 온우'처럼 나이와 친구 이름
            const who = await p.locator('.hub-head .who').innerText();
            const friend = hubWho.split(' ')[0];
            assert(who.includes(AGES[tier]) && who.includes(friend), `${key}: 원정 화면에 나이와 친구 (${who})`);
            if (tier === 1) await shot(p, 'A2-원정');
            if (kind !== 'pc') {
              await p.setViewportSize({ width: size.height, height: size.width });
              note('2D 가로로 돌림', await examine(p, '회전', onward), false);
              await p.setViewportSize(size);
            }
            await p.reload();
            await onward.waitFor();
            assert.equal(await p.locator('.hub-head .who').innerText(), who, `${key}: 새로고침 뒤 같은 나이·친구`);
          } catch (e) {
            row.errors.push('2D: ' + e.message.split('\n')[0].slice(0, 240));
            await shot(p, 'A-실패').catch(() => {});
          }
          row.errors.push(...errors.map((m) => '2D 페이지 오류: ' + m.slice(0, 160)));
          await context.close();
        }

        /* B. 원정 (한 파일) */
        {
          const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: kind === 'phone', deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce' });
          const errors = [];
          context.on('weberror', (e) => errors.push(e.error().message));
          context.setDefaultTimeout(30000);
          const p = await openOfflineBundle(context, expedition, '#seed');
          try {
            await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: t, sound: false, slots: {} })); }, tier);
            await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.replace(location.href.split('#')[0]); })]);
            const road = p.locator('#cx-road');
            await road.waitFor();
            note('원정 표지', await examine(p, '표지', road));
            if (tier === 1) await shot(p, 'B1-표지');
            await tap(road);
            await p.waitForURL(/#road-goshen$/);
            // 새 원정은 3D 고센 마을부터 연다.
            await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 60000 });
            const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
            const back = frame.locator('.gs-back');
            await back.waitFor();
            await p.waitForTimeout(400);
            const villageColors = await painted(p, p.locator('#village-frame'));
            assert(villageColors > 6, `${key}: 마을 그림이 빈 화면이 아니다 (색 ${villageColors}가지)`);
            note('3D 마을', await examine(frame, '마을', back, '#gs-game'));
            if (tier === 1) await shot(p, 'B2-마을');
            await tap(back);
            await p.locator('#village-shell').waitFor({ state: 'hidden' });
            // 마을 창을 닫은 뒤 0.25초는 닫은 손가락이 지도 단추를 누르지 않게 입력을 버린다 (village-shell.js swallow).
            await p.waitForTimeout(350);
            const act = p.locator('#rd-act');
            await act.waitFor();
            note('수첩 모형 지도', await examine(p, '지도', act));
            assert(await p.locator('#rd-village').isVisible(), `${key}: 지도에서 3D 마을 다시 보기 단추`);
            if (tier === 1) await shot(p, 'B3-지도');
            await tap(p.getByRole('button', { name: '원정 메뉴', exact: true }));
            const door = p.getByRole('button', { name: '탐험 입구', exact: true });
            await door.waitFor();
            note('원정 메뉴', await examine(p, '메뉴', door));
            // 원정 메뉴의 '탐험 입구'는 본편 첫 화면(preview.html#home)으로 간다. 거기서 '다른 탐험'을 펴 원정으로 돌아온다.
            await Promise.all([p.waitForURL(/preview\.html#home$/), tap(door)]);
            const title = p.locator('#title-main');
            await title.waitFor();
            note('본편 첫 화면 (원정에서 옴)', await examine(p, '첫 화면', title));
            // 브라우저 '뒤로'로 원정 지도에 돌아갔다가 '앞으로'로 다시 첫 화면에 온다.
            await p.goBack();
            await p.waitForURL(/#road-goshen$/);
            await p.waitForFunction(() => {
              const act = document.querySelector('#rd-act'), shell = document.querySelector('#village-shell');
              return (shell && shell.open) || (act && act.getClientRects().length && !(shell && shell.open));
            }, null, { timeout: 60000 });
            row.steps.push('뒤로 → 원정 지도');
            await p.goForward();
            await p.waitForURL(/preview\.html#home$/);
            await title.waitFor();
            row.steps.push('앞으로 → 본편 첫 화면');
            await tap(p.locator('#title-more > summary'));
            const trip = p.getByRole('button', { name: '구름을 따라 · 출애굽기 원정', exact: true });
            await trip.waitFor();
            note('다른 탐험 · 원정', await examine(p, '다른 탐험', trip));
            await Promise.all([p.waitForURL(/expedition\.html$/), tap(trip)]);
            const begin = p.locator('#cx-start');
            await begin.waitFor();
            note('원정 표지 (다시)', await examine(p, '표지', begin));
            await tap(begin);
            await p.locator('#cx-view').waitFor();
            await p.waitForTimeout(1200);
            const seaColors = await painted(p, p.locator('#cx-view'));
            assert(seaColors > 6, `${key}: 물벽 사이로 그림이 빈 화면이 아니다 (색 ${seaColors}가지)`);
            if (tier === 1) await shot(p, 'B4-물벽');
            await p.keyboard.press('Escape');
            const home = p.getByRole('link', { name: '탐험 입구', exact: true });
            await home.waitFor();
            note('물벽 멈춤', await examine(p, '멈춤', home));
          } catch (e) {
            row.errors.push('원정: ' + e.message.split('\n')[0].slice(0, 240));
            await shot(p, 'B-실패').catch(() => {});
          }
          row.errors.push(...errors.map((m) => '원정 페이지 오류: ' + m.slice(0, 160)));
          await context.close();
        }
        rows.push(row);
        console.log(key, row.errors.length ? '문제 ' + row.errors.length : '통과', '· 경고', row.warnings.length, row.errors.join(' / '));
        fs.writeFileSync(path.join(out, '화면조합.json'), JSON.stringify(rows, null, 2));
      }
    }
    const pass = rows.filter((r) => !r.errors.length).length;
    console.log(`전체 게임 화면 점검 ${pass}/${rows.length} 조합 통과 · 경고(44px 미만) ${rows.reduce((n, r) => n + r.warnings.length, 0)}`);
    assert(rows.length && pass === rows.length, '모든 조합 통과');
    console.log('no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
