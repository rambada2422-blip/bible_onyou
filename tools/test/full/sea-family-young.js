// 크리스마스 최종판 (12-17) · 출 14:22 홍해 · '물벽 사이의 한 가족' 사진 창: 영상을 옮기지 않고 금빛 '찍기'만 거듭 누르면
// (다른 장면을 찍거나, 이미 찍은 장면을 다시 찍기) 8~10세 세 번, 11세 이상 다섯 번째에 영상이 남은 장면 한가운데로 옮겨 간다. 사진은 저절로 찍지 않는다.
// 아이 흉내 21판·22판에서 찾음: 창을 연 자리(0:00)에서 '찍기'만 여섯 번 눌러 첫 사진만 바꿔 찍다가 '닫기'로 나왔다. 재생이나 막대는 한 번도 쓰지 않았다.
// 8~10세는 지금 할 일 하나만 금빛이다: 찍기 → 사진을 다 모으면 '이어 보기' (사진판 안에서는 사진들이 할 일) → 다 이으면 '닫기'. 새 문구 없음.
// 1) 8~10세 360×740: 0:00에서 찍음 → 두 번 다시 찍어도 그대로 → 세 번째에 '긴 줄과 만난 가족'으로 옮김 → 찍으면 다 모음.
//    다 모은 뒤 다시 찍어도 옮기지 않음 (오류 없음). 금빛이 '이어 보기'로 → 사진판 → 다 이으면 '닫기'가 금빛 → 영상으로 돌아가도 '닫기'만 금빛.
// 2) 8~10세 360×740: '모래를 딛는 발'(이 나이에는 찍을 장면 아님)에서 두 번 → 막대를 옮기면 다시 셈 → 두 번 → 재생·멈춤도 다시 셈 → 두 번 그대로
//    → 세 번째에 '꾸러미를 안은 손'으로 옮김 → 찍은 뒤 한 번 다시 찍어도 그대로 (옮긴 뒤 처음부터 다시 셈).
// 3) 11~13세 360×740: 0:00에서 찍음 → 네 번 다시 찍어도 그대로 → 다섯 번째에 '모래를 딛는 발'로 옮김. 금빛은 원래대로 '찍기'에 남음.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-family-young');
const GOLD = 'rgb(255, 218, 134)', PLAIN = 'rgb(40, 76, 82)';
const RANGE = [[0, 60], [60, 120], [120, 192], [192, 288]];

async function play(browser, origin, {tier, name}) {
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const loc = s => p.locator(s);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const dialog = loc('dialog.sf-dialog[open]');
  const snap = loc('.sf-dialog .sf-snap'), menu = loc('.sf-dialog .sf-menu'), back = loc('.sf-dialog .sf-back');
  const tip = () => loc('.sf-dialog .sf-tip').innerText();
  const count = () => loc('.sf-dialog .sf-count').innerText();
  const frame = () => loc('.sf-view').evaluate(v => Math.min(287, Math.floor(v.currentTime * 24 + .0001)));
  const ready = () => loc('.sf-dialog .sf-snap:enabled').waitFor();
  const paint = x => x.evaluate(e => getComputedStyle(e).backgroundColor);
  const saved = () => p.evaluate(k => JSON.parse(localStorage.bo_demo_v1).seaSnapshots?.[k] || null, tier === 0 ? 0 : 1);
  const shot = async file => { if (tier === 0) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 금빛은 지금 할 일 하나: [찍기, 이어 보기(내 사진), 닫기]
  async function gold(where, want) {
    const got = [await paint(snap), await paint(menu), await paint(back)];
    assert.deepEqual(got, want.map(x => x ? GOLD : PLAIN), name + ' ' + where + ': 찍기·내 사진·닫기 색');
  }
  async function press(where) {
    await ready();
    await snap.tap();
  }
  async function stays(where, f) {
    assert.equal(await frame(), f, name + ' ' + where + ': 영상이 옮겨 감 (' + await frame() + ')');
  }
  async function moved(where, i) {
    await p.waitForFunction(([a, b]) => {
      const v = document.querySelector('.sf-view');
      return !v.seeking && v.currentTime >= a / 24 && v.currentTime < b / 24;
    }, RANGE[i], {timeout:6000}).catch(async () => {
      throw Error(name + ' ' + where + ': 영상이 남은 장면으로 옮겨 가지 않음 (' + await frame() + ')');
    });
    await ready();
  }
  // 막대를 손으로 옮긴다 (자판으로 한 칸씩: 'input'이 생긴다).
  async function slide(to) {
    const rail = loc('.sf-dialog .sf-track input');
    await rail.focus();
    let at = await frame();
    while (at !== to) {
      await rail.press(at < to ? 'ArrowRight' : 'ArrowLeft');
      await p.waitForFunction(() => !document.querySelector('.sf-view').seeking);
      at = await frame();
    }
    await ready();
  }

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.goto(origin + '/index.html#redsea-drum');
  const mute = loc('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  await btn('홍해 횡단 영상 보기').tap();
  await p.waitForFunction(() => document.querySelector('.sea-film')?.readyState >= 2);
  await btn('건너는 행렬 자세히 보기').tap();
  await p.waitForFunction(() => document.querySelector('.sea-film')?.readyState >= 2);
  await loc('.sf-enter').tap();
  await dialog.waitFor(); await ready();
  assert.equal(await frame(), 0, name + ': 처음 연 자리');
  assert.equal(await dialog.evaluate(d => 'young' in d.dataset), tier === 0, name + ': 8~10세 표시');

  if (name.endsWith('다시 찍기')) {
    await gold('처음', [1, 0, 0]);
    await press('첫 찍기'); assert.equal(await count(), '1 / 2');
    assert.equal(await tip(), '찍었어요. 긴 줄에 합류한 가족을 찍어요.');
    for (let i = 1; i <= 2; i++) {
      await press('다시 찍기 ' + i); await stays('다시 찍기 ' + i, 0);
      assert.equal(await tip(), '바꿔 찍었어요. 긴 줄에 합류한 가족을 찍어요.');
    }
    await shot('1-두번다시찍음.jpg');
    await press('다시 찍기 3'); await moved('다시 찍기 3', 3);
    assert.equal(await count(), '1 / 2', name + ': 옮기기만 하고 찍지 않음');
    assert.equal(await tip(), '긴 줄에 합류한 가족을 찍어요.');
    const at = await frame();
    await shot('1-옮겨감.jpg');
    await press('옮긴 뒤 찍기'); assert.equal(await count(), '2 / 2');
    assert.equal((await saved()).photos[3], at, name + ': 옮긴 자리를 찍음');
    await gold('다 모음', [0, 1, 0]);
    assert.equal(await menu.innerText(), '이어 보기');
    for (let i = 1; i <= 3; i++) { await press('다 모은 뒤 다시 찍기 ' + i); await stays('다 모은 뒤 다시 찍기 ' + i, at); }
    assert.equal(await tip(), '바꿔 찍었어요. 영상에 나온 순서로 이어요.');
    await shot('1-다모음.jpg');
    await menu.tap(); await loc('.sf-dialog .sf-photo').first().waitFor();
    assert.deepEqual([await paint(menu), await paint(back)], [PLAIN, PLAIN], name + ' 사진판: 영상으로·닫기는 금빛 아님');
    await loc('.sf-photo[data-shot="0"]').tap();
    await loc('.sf-photo[data-shot="3"]').tap();
    assert.match(await tip(), /^출 14:22/);
    assert.deepEqual([await paint(menu), await paint(back)], [PLAIN, GOLD], name + ' 다 이음: 닫기만 금빛');
    await shot('1-다이음.jpg');
    await menu.tap(); await ready();
    await gold('다 이은 뒤 영상', [0, 0, 1]);
    assert.equal(await menu.innerText(), '내 사진 ✓');
    // 닫는 일(close 이벤트)이 끝나 창이 문서에서 빠질 때까지 (열림 표시만 사라진 때가 아니라)
    await back.tap(); await loc('.sf-dialog').waitFor({state:'detached'});
    assert.match(await loc('.sf-enter').innerText(), /✓$/);
  } else if (name.endsWith('다른 장면')) {
    await slide(90);
    for (let i = 1; i <= 2; i++) { await press('다른 장면 ' + i); await stays('다른 장면 ' + i, 90); }
    assert.equal(await tip(), '모래를 딛는 발 · 막대를 왼쪽으로 옮겨요.');
    await slide(100);
    for (let i = 1; i <= 2; i++) { await press('막대 뒤 ' + i); await stays('막대 뒤 ' + i, 100); }
    // 재생과 멈춤을 바로 이어서 (영상은 거의 움직이지 않는다)
    await ready();
    await p.evaluate(() => { const b = document.querySelector('.sf-dialog .sf-play'); b.click(); b.click(); });
    await p.waitForFunction(() => document.querySelector('.sf-view').paused);
    await ready();
    const f = await frame();
    assert(f >= 60 && f < 120, name + ': 재생·멈춤 뒤 같은 장면 (' + f + ')');
    for (let i = 1; i <= 2; i++) { await press('재생 뒤 ' + i); await stays('재생 뒤 ' + i, f); }
    await press('재생 뒤 3'); await moved('재생 뒤 3', 0);
    assert.equal(await count(), '0 / 2', name + ': 옮기기만 하고 찍지 않음');
    assert.equal(await tip(), '꾸러미를 안은 손을 찍어요.');
    const at = await frame();
    await press('옮긴 뒤 찍기'); assert.equal(await count(), '1 / 2');
    await press('옮긴 뒤 다시 찍기'); await stays('옮긴 뒤 다시 찍기', at);
    assert.equal(await tip(), '바꿔 찍었어요. 긴 줄에 합류한 가족을 찍어요.');
    await gold('한 장 남음', [1, 0, 0]);
  } else {
    await press('첫 찍기'); assert.equal(await count(), '1 / 3');
    for (let i = 1; i <= 4; i++) { await press('다시 찍기 ' + i); await stays('다시 찍기 ' + i, 0); }
    await press('다시 찍기 5'); await moved('다시 찍기 5', 1);
    assert.equal(await count(), '1 / 3', name + ': 옮기기만 하고 찍지 않음');
    await press('옮긴 뒤 찍기'); assert.equal(await count(), '2 / 3');
    await slide(240);
    await press('셋째 찍기'); assert.equal(await count(), '3 / 3');
    await gold('다 모음 (원래대로)', [1, 0, 0]);
    assert.equal(await menu.innerText(), '이어 보기');
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close();
  return name;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {tier:0, name:'8~10세 다시 찍기'},
      {tier:0, name:'8~10세 다른 장면'},
      {tier:1, name:'11~13세 다시 찍기 다섯 번'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('홍해 한 가족 사진 창 헛찍기 뒤 남은 장면으로 옮기기와 8~10세 금빛 한 단계 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
