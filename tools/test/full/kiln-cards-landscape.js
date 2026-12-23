// 크리스마스 최종판 (12-19) · 여섯째 재앙 '작업장 바깥'의 '탐험 기록' 창과 '1분 가족 카드' 창을 가로 화면에서 열자마자
// 앞으로 가는 금빛 단추('1분 가족 카드', '일곱째 재앙 · 우박과 두 밭으로')가 화면 안에 다 보이고 눌린다 (고침 99). 새 문구 없음.
// 아이 흉내 142~144판 (가로 844×390, 세 나이 모두)에서 찾음: 두 창의 그림이 창 폭을 다 차지해 단추가 창 아래 화면 밖에 있었다.
// '탐험 기록'은 창을 밀어야 단추가 보였고, 가족 카드는 단추 윗줄 15px만 보여 세 봇이 '일곱째 재앙' 가운데(화면 밖)를 거듭 누르다 멈췄다.
// 1) 가로 844×390·740×360·667×375·568×320·932×430·844×340 (주소창이 보이는 가로) × 세 나이 × 두 창 (뜰 사진을 찍은 저장):
//    창을 연 그때 단추가 화면 안에 다 있고, 가운데를 짚으면 그 단추가 맞고 (가려지지 않음), 창 제목도 화면 안이다.
//    844×390·568×320에서는 창 전체가 화면 안이다 (밀 것이 없다).
// 2) 844×390에서 뜰 사진 없이 연 두 창 (예전 저장)도 같다.
// 3) 세로 390×844·360×640 × 세 나이 × 두 창도 단추가 화면 안이다 (세로 배치는 바꾸지 않았다).
// 4) 844×390에서 단추 가운데를 손가락으로 짚으면 실제로 넘어간다: 8~10세 '1분 가족 카드' → 가족 카드,
//    11~13세 '일곱째 재앙 · 우박과 두 밭으로' → 원정 화면 (작업장 바깥을 떠남, 여섯째 재앙 저장은 그대로 끝남).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-cards-landscape');
const AGES = ['8~10세', '11~13세', '14~19세'];
const LANDSCAPE = [[844, 390], [740, 360], [667, 375], [568, 320], [932, 430], [844, 340]];
const PORTRAIT = [[390, 844], [360, 640]];
const WHOLE = new Set(['844×390', '568×320']);

async function open(browser, origin, {width, height, tier, step, photo}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  await p.goto(origin + '/kiln-lookout.html');
  await p.locator(`[data-age="${tier}"]`).tap();
  await p.evaluate(([tier, step, photo]) => {
    let image = null;
    if (photo) {
      // 뜰 사진과 같은 360×210 JPEG (kiln-stage.js capture)
      const c = document.createElement('canvas'); c.width = 360; c.height = 210;
      const g = c.getContext('2d'); g.fillStyle = '#a98a6a'; g.fillRect(0, 0, 360, 210); g.fillStyle = '#34506a'; g.fillRect(120, 60, 120, 100);
      image = c.toDataURL('image/jpeg', .86);
    }
    localStorage.setItem('onyou.kiln-lookout.v1.' + tier, JSON.stringify({step, completed:true, started:true, strapped:true, photo:image, stamped:!!photo, bonus:tier === 2, photos:{}}));
  }, [tier, step, photo]);
  await p.locator('#kilnStart').tap();
  await p.locator(`#kilnPanel[open][data-view="${step}"]`).waitFor();
  await p.locator('#kilnPanel .kiln-picture img').evaluate(i => i.decode().catch(() => {}));
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150)))));
  return {p, errors};
}

// 창을 연 그때 (밀지 않고) 앞으로 가는 단추가 화면 안에 다 있고, 가운데를 짚으면 그 단추인가
const measure = (p, step) => p.evaluate(step => {
  const panel = document.querySelector('#kilnPanel');
  const b = step === 'family' ? document.querySelector('#kilnContinue') : panel.querySelector('[data-kiln-next]');
  const r = b.getBoundingClientRect(), pr = panel.getBoundingClientRect(), t = document.querySelector('#kilnTitle').getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const hit = cy >= 0 && cy < innerHeight ? document.elementFromPoint(cx, cy) : null;
  return {label:b.innerText.trim(), gold:b.classList.contains('primary'), top:Math.round(r.top), bottom:Math.round(r.bottom), screen:innerHeight,
    inside:r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, topmost:!!hit && b.contains(hit),
    titleTop:Math.round(t.top), panelTop:Math.round(pr.top), panelBottom:Math.round(pr.bottom), scroll:panel.scrollTop,
    overflow:panel.scrollHeight - panel.clientHeight, x:cx, y:cy};
}, step);

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy, args:['--enable-unsafe-swiftshader']});
  const origin = await gameOrigin(browser);
  let cases = 0;
  try {
    const check = async (width, height, tier, step, photo, whole) => {
      const name = `${width}×${height} ${AGES[tier]} ${step === 'family' ? '가족 카드' : '탐험 기록'}${photo ? '' : ' (사진 없음)'}`;
      const {p, errors} = await open(browser, origin, {width, height, tier, step, photo});
      try {
        const m = await measure(p, step);
        assert.equal(m.label, step === 'family' ? '일곱째 재앙 · 우박과 두 밭으로' : '1분 가족 카드', name + ': 앞으로 가는 단추');
        assert(m.gold, name + ': 앞으로 가는 단추는 금빛');
        assert.equal(m.scroll, 0, name + ': 창은 처음 자리에서 열린다');
        assert(m.inside, `${name}: 창을 연 그때 '${m.label}'가 화면 안 (${m.top}~${m.bottom} / ${m.screen})`);
        assert(m.topmost, `${name}: '${m.label}' 가운데를 짚으면 그 단추 (가려지지 않음)`);
        assert(m.titleTop >= 0, `${name}: 창 제목이 화면 안 (${m.titleTop})`);
        if (whole) assert(m.overflow <= 4 && m.panelTop >= 0 && m.panelBottom <= m.screen, `${name}: 창 전체가 화면 안 (넘침 ${m.overflow}px, ${m.panelTop}~${m.panelBottom})`);
        assert.deepEqual(errors, [], name + ': 페이지 오류 없음');
        if (tier === 1 && photo && (width === 844 && height === 390 || width === 568)) {
          await p.screenshot({path:path.join(out, `${width}x${height}-${step}.png`)});
        }
        cases++;
        console.log(`✓ ${name}: '${m.label}' ${m.top}~${m.bottom} / ${m.screen}, 제목 ${m.titleTop}, 창 넘침 ${m.overflow}px`);
      } finally { await p.close(); }
    };
    for (const [width, height] of LANDSCAPE) for (const tier of [0, 1, 2]) for (const step of ['reward', 'family'])
      await check(width, height, tier, step, true, WHOLE.has(width + '×' + height));
    for (const tier of [0, 1, 2]) for (const step of ['reward', 'family']) await check(844, 390, tier, step, false, true);
    for (const [width, height] of PORTRAIT) for (const tier of [0, 1, 2]) for (const step of ['reward', 'family'])
      await check(width, height, tier, step, true, false);

    // 4) 단추 가운데를 손가락으로 짚으면 실제로 넘어간다 (봇은 화면 밖 가운데를 짚어 넘어가지 못했다).
    {
      const {p, errors} = await open(browser, origin, {width:844, height:390, tier:0, step:'reward', photo:true});
      try {
        const m = await measure(p, 'reward');
        await p.touchscreen.tap(m.x, m.y);
        await p.locator('#kilnPanel[open][data-view="family"]').waitFor();
        const f = await measure(p, 'family');
        assert(f.inside && f.topmost, `8~10세 844×390: 가족 카드로 넘어간 그때도 '일곱째 재앙' 단추가 화면 안 (${f.top}~${f.bottom})`);
        assert.deepEqual(errors, []);
        console.log(`✓ 844×390 8~10세: '1분 가족 카드' 가운데를 짚어 가족 카드로 넘어감, '일곱째 재앙' ${f.top}~${f.bottom}`);
      } finally { await p.close(); }
    }
    {
      const {p, errors} = await open(browser, origin, {width:844, height:390, tier:1, step:'family', photo:true});
      try {
        const m = await measure(p, 'family');
        await Promise.all([p.waitForURL(u => !/kiln-lookout\.html$/.test(new URL(u).pathname), {timeout:15000}), p.touchscreen.tap(m.x, m.y)]);
        const moved = new URL(p.url());
        assert(!/kiln-lookout\.html$/.test(moved.pathname), '11~13세 844×390: 작업장 바깥을 떠남');
        assert.deepEqual(errors, []);
        console.log(`✓ 844×390 11~13세: '일곱째 재앙 · 우박과 두 밭으로' 가운데를 짚어 ${moved.pathname}${moved.hash}로 넘어감`);
      } finally { await p.close(); }
    }
    console.log(`여섯째 재앙 두 창 · 가로·세로 ${cases}경우와 짚어 넘어가기 2경우 · no errors`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
