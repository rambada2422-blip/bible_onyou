// 크리스마스 최종판 고침 119 (12-20) · 나일강 부두 수첩 '강가의 두 흔적' 물길 지도 창의 가로 화면.
// 가로 봇 215판(14~19세, 844×340)에서 찾음: 창이 말씀·출처·지도·물음을 위에서 아래로 쌓아, 지도 아래쪽이 아래에 붙은
// '현장 다시 보기' 띠에 가렸다. 첫 정답 '부두' 핀은 윗부분만 보이고 가운데를 누르면 띠가 받아, 봇은 금빛 원이 뜬 '부두' 핀을
// 1000번 넘게 눌렀다. 고친 뒤 가로 화면(높이 450 이하, 너비 500 이상)에서는 지도를 왼쪽에 크게, 물음과 말씀·출처를 오른쪽에 둔다.
// 1. 가로 크기마다 창을 내리지 않고: 지도와 네 핀이 창 안에 다 보이고, 핀 가운데를 누르면 그 핀이 받는다. 핀끼리 겹치지 않는다.
//    물음은 오른쪽 맨 위, 그 아래 말씀(8~10세는 어린이 풀이)이 보이고 제목과 '현장 다시 보기'도 보인다.
//    출처는 창 안에 있어 창을 끝까지 내리면 다 보인다.
// 2. 아이처럼 화면을 내리지 않고 핀 가운데를 손가락으로 누른다: 궁문·물항아리로 두 번 빗나가면 부두 핀에 금빛 원
//    → 부두 → 두 번 빗나가면 강둑 핀에 원 → 강둑 → '부두에서 찾은 두 흔적'. 빗나간 뒤 바뀐 물음도 창 안에 보인다.
//    궁문을 살핀 14~19세는 이어지는 '바로의 발걸음' 지도도 같은 모양으로 끝까지 짚는다.
// 3. 세로 화면(390×844)과 높이가 큰 가로 화면(960×540)은 예전처럼 말씀 → 지도 → 물음을 위에서 아래로 쌓는다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/quay-map-landscape');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');

// 부두·강둑을 기록하고 수첩 물길만 남은 기록. 지도는 '수첩' 단추로 바로 연다.
const slot = palace => ({ x: 8, z: -2.4, started: true, dock: true, talk: true, palace, bank: true, completed: false, bonus: false, flax: false, reed: false, checkpoint: 0, waterFish: false, waterSmell: false });
const cases = [
  { size: '844x340', age: 2, palace: true, flow: true }, // 봇 215판 크기 · 궁문을 살핀 14~19세는 '바로의 발걸음'까지
  { size: '568x320', age: 1, flow: true },
  { size: '640x360', age: 0, flow: true },
  { size: '800x360', age: 1 },
  { size: '844x390', age: 0 },
  { size: '740x360', age: 2 },
  { size: '932x430', age: 1 },
  { size: '390x844', age: 2, stacked: true },
  { size: '960x540', age: 1, stacked: true }
];
const ages = ['8~10세', '11~13세', '14~19세'];

// 창을 내리지 않은 지금 모습. 아래에 붙은 단추 띠 위까지를 '보이는 곳'으로 본다.
const layout = page => page.evaluate(() => {
  const inner = document.querySelector('#panel .panel-inner'), ir = inner.getBoundingClientRect();
  const top = Math.max(ir.top + inner.clientTop, 0), bottom = Math.min(ir.top + inner.clientTop + inner.clientHeight, innerHeight);
  const choices = document.getElementById('choices'), cr = choices.getBoundingClientRect();
  const shown = getComputedStyle(choices).position === 'sticky' && cr.top < bottom ? Math.min(bottom, cr.top) : bottom;
  const box = r => ({ l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) });
  const inside = r => r.top >= top - 1 && r.bottom <= shown + 1 && r.left >= ir.left - 1 && r.right <= ir.right + 1;
  const content = document.getElementById('content');
  const map = content.querySelector('.field-map'), note = content.querySelector('.map-note');
  const word = content.querySelector('blockquote') || content.querySelector('.credit + p');
  const credit = content.querySelector('.credit');
  const pins = [...map.querySelectorAll('[data-pin]')].map(b => {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = x >= 0 && x < innerWidth && y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
    return { id: b.dataset.pin, label: b.textContent.trim(), full: inside(r), center: !!hit && b.contains(hit), x, y, hint: b.classList.contains('pin-hint'), pressed: b.getAttribute('aria-pressed'), shadow: getComputedStyle(b).boxShadow, ...box(r) };
  });
  const back = [...choices.querySelectorAll('button')].find(b => b.textContent.trim() === '현장 다시 보기');
  const br = back.getBoundingClientRect(), title = document.getElementById('panel-name');
  return {
    vw: innerWidth, vh: innerHeight, scrollTop: inner.scrollTop, display: getComputedStyle(content).display,
    dialog: box(document.getElementById('panel').getBoundingClientRect()), content: box(content.getBoundingClientRect()),
    map: box(map.getBoundingClientRect()), mapFull: inside(map.getBoundingClientRect()),
    note: box(note.getBoundingClientRect()), noteFull: inside(note.getBoundingClientRect()), noteText: note.textContent,
    word: box(word.getBoundingClientRect()), wordFull: inside(word.getBoundingClientRect()),
    credit: box(credit.getBoundingClientRect()), title: title.textContent, titleFull: inside(title.getBoundingClientRect()),
    backFull: br.top >= top - 1 && br.bottom <= bottom + 1 && br.left >= ir.left - 1 && br.right <= ir.right + 1, pins
  };
});
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const hinted = l => l.pins.filter(p => p.hint).map(p => p.id);
const overlap = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

// 가로 화면: 지도는 왼쪽, 물음은 오른쪽 맨 위, 그 아래 말씀. 창을 내리지 않고 다 보이고 핀 가운데를 누를 수 있다.
function sideBySide(l, where) {
  const say = what => where + ' · ' + what + ' · ' + JSON.stringify({ map: l.map, note: l.note, word: l.word, dialog: l.dialog, scrollTop: l.scrollTop, pins: l.pins.map(p => [p.id, p.full, p.center, p.l, p.t, p.r, p.b]) });
  assert(l.dialog.l >= 0 && l.dialog.t >= 0 && l.dialog.r <= l.vw && l.dialog.b <= l.vh, say('창은 화면 안'));
  assert.equal(l.scrollTop, 0, say('창을 내리지 않은 채'));
  assert(l.titleFull, say('제목이 보인다'));
  assert(l.backFull, say("'현장 다시 보기'가 창 안에 보인다"));
  assert(l.mapFull, say('지도가 창 안에 다 보인다'));
  assert(l.map.h >= 120, say('지도는 예전 작은 화면용 107px보다 크게 (120px 이상)'));
  for (const p of l.pins) {
    assert(p.full, say(p.label + ' 핀이 창 안에 다 보인다'));
    assert(p.center, say(p.label + ' 핀 가운데를 누르면 그 핀이 받는다'));
  }
  for (const [i, a] of l.pins.entries()) for (const b of l.pins.slice(i + 1)) assert(!overlap(a, b), say(a.label + '·' + b.label + ' 핀이 겹치지 않는다'));
  assert(l.note.l >= l.map.r - 1, say('물음은 지도 오른쪽'));
  assert(l.note.t <= l.map.t + 12, say('물음은 오른쪽 맨 위 (지도 윗줄과 같은 높이)'));
  assert(l.noteFull, say('물음이 창 안에 다 보인다'));
  assert(l.word.l >= l.map.r - 1 && l.word.t >= l.note.b - 1, say('말씀은 물음 아래, 지도 오른쪽'));
  assert(l.wordFull, say('말씀이 창 안에 다 보인다'));
}

// 세로 화면과 높이가 큰 가로 화면: 예전처럼 말씀 → 지도 → 물음, 지도는 창 폭 그대로 145px.
function stacked(l, where, noteShown) {
  const say = what => where + ' · ' + what + ' · ' + JSON.stringify({ display: l.display, map: l.map, note: l.note, word: l.word, content: l.content });
  assert.notEqual(l.display, 'grid', say('두 칸으로 나누지 않는다'));
  assert(l.word.b <= l.map.t + 1 && l.map.b <= l.note.t + 1, say('말씀 → 지도 → 물음 차례로 위에서 아래'));
  assert(l.map.w >= l.content.w - 2, say('지도는 창 폭 그대로'));
  assert.equal(l.map.h, 145, say('지도 높이는 예전 그대로 145px'));
  assert(l.mapFull, say('지도가 창 안에 다 보인다'));
  for (const p of l.pins) assert(p.full && p.center, say(p.label + ' 핀이 보이고 가운데를 누를 수 있다'));
  if (noteShown) assert(l.noteFull, say('물음이 창 안에 다 보인다'));
}

// 창을 끝까지 내리면 출처가 다 보이고, 다시 맨 위로 올린다.
async function creditReachable(page, where) {
  const seen = await page.evaluate(() => {
    const inner = document.querySelector('#panel .panel-inner');
    inner.scrollTop = inner.scrollHeight;
    const ir = inner.getBoundingClientRect(), cr = document.getElementById('choices').getBoundingClientRect();
    const r = document.querySelector('#content .credit').getBoundingClientRect();
    const bottom = Math.min(ir.top + inner.clientTop + inner.clientHeight, innerHeight, getComputedStyle(document.getElementById('choices')).position === 'sticky' ? cr.top : Infinity);
    const ok = r.top >= ir.top - 1 && r.bottom <= bottom + 1;
    inner.scrollTop = 0;
    return { ok, credit: [Math.round(r.top), Math.round(r.bottom)], bottom: Math.round(bottom) };
  });
  assert(seen.ok, where + ' · 창을 끝까지 내리면 출처가 다 보인다 ' + JSON.stringify(seen));
  await frame(page);
}

// 화면을 내리지 않고 핀 가운데를 손가락으로 누른다.
async function touchPin(page, id, where) {
  const l = await layout(page);
  const p = l.pins.find(q => q.id === id);
  assert(p.full && p.center, where + ' · 누르기 전 ' + p.label + ' 핀이 보이고 가운데를 누를 수 있다 ' + JSON.stringify(p));
  await page.touchscreen.tap(p.x, p.y);
  await frame(page);
}

// 지도 하나를 아이처럼 짚는다: 두 번 빗나가 금빛 원 → 바른 핀 → 둘째 단계도 같게. royal이면 '바로의 발걸음'.
async function walkMap(page, where, royal, shot) {
  const second = royal ? 'palace' : 'bank';
  const wrong2 = royal ? ['boatman', 'bank'] : ['palace', 'boatman'];
  let l = await layout(page);
  assert.deepEqual(hinted(l), [], where + ' · 처음에는 금빛 원이 없다');
  await touchPin(page, 'palace', where);
  l = await layout(page);
  assert.equal(l.noteText, '출 7:20을 다시 떠올려 봐. 물이 변한 현장은 어디였지?', where + ' · 첫 단계에서 빗나가면 물음이 바뀐다');
  sideBySide(l, where + ' · 한 번 빗나간 뒤');
  assert.deepEqual(hinted(l), [], where + ' · 한 번 빗나가면 아직 원이 없다');
  await touchPin(page, 'boatman', where);
  l = await layout(page);
  assert.deepEqual(hinted(l), ['dock'], where + ' · 두 번 빗나가면 부두 핀에 금빛 원');
  sideBySide(l, where + ' · 부두 핀에 금빛 원');
  assert.notEqual(l.pins.find(p => p.id === 'dock').shadow, 'none', where + ' · 금빛 원이 그려진다');
  await shot('부두핀-금빛원');
  await touchPin(page, 'dock', where);
  l = await layout(page);
  assert.deepEqual(hinted(l), [], where + ' · 부두를 바르게 짚으면 원이 사라진다');
  assert.equal(l.pins.find(p => p.id === 'dock').pressed, 'true', where + ' · 부두가 짚인 채로 남는다');
  assert.equal(l.noteText, royal ? '바로가 돌이킨 곳은 어디였을까?' : '이제 물을 구하려 사람들이 향한 곳을 짚어 봐.', where + ' · 둘째 물음');
  sideBySide(l, where + ' · 부두를 짚은 뒤');
  await touchPin(page, wrong2[0], where);
  l = await layout(page);
  assert.equal(l.noteText, royal ? '출 7:23에서 바로가 들어간 곳을 살펴봐.' : '그 자리에서는 흙을 판 흔적을 보지 못했어. 출 7:24를 보고 다시 이어 보자.', where + ' · 둘째 단계에서 빗나가면 물음이 바뀐다');
  assert(l.noteFull, where + ' · 바뀐 물음이 창 안에 다 보인다 ' + JSON.stringify(l.note));
  assert.deepEqual(hinted(l), [], where + ' · 둘째 단계는 빗나감을 새로 센다');
  await touchPin(page, wrong2[1], where);
  l = await layout(page);
  assert.deepEqual(hinted(l), [second], where + ' · 둘째 단계에서 두 번 빗나가면 ' + second + ' 핀에 금빛 원');
  const want = l.pins.find(p => p.id === second);
  assert(want.full && want.center, where + ' · 금빛 원이 뜬 핀이 보이고 가운데를 누를 수 있다 ' + JSON.stringify(want));
  await shot(second + '핀-금빛원');
  await touchPin(page, second, where);
  return { wordAfterMiss: l.wordFull };
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
  const errors = [];
  const lines = [];
  let page;
  try {
    for (const c of cases) {
      const [width, height] = c.size.split('x').map(Number);
      const where = c.size + ' ' + ages[c.age];
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, offline: true });
      context.on('weberror', event => errors.push(where + ' · ' + event.error().message));
      const save = { age: c.age, sound: false, slots: [0, 1, 2].map(i => (i === c.age ? slot(!!c.palace) : {})) };
      await context.addInitScript(value => { try { if (!sessionStorage.getItem('quay-map-seeded')) { localStorage.setItem('onyou.nile-quay.v1', value); sessionStorage.setItem('quay-map-seeded', '1'); } } catch (_) {} }, JSON.stringify(save));
      page = await openOfflineBundle(context, file);
      const shot = name => page.screenshot({ path: path.join(output, c.size + '-' + c.age + '-' + name + '.jpg'), quality: 80 });
      await page.locator('#enter').tap();
      await page.waitForFunction(() => !document.getElementById('hud').hidden);
      if (await page.locator('#panel[open]').count()) await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
      await page.locator('#panel:not([open])').waitFor({ state: 'attached' });
      await page.locator('#quest').tap();
      await page.locator('#panel[open] .field-map').waitFor();
      await frame(page);
      let l = await layout(page);
      assert.equal(l.title, '강가의 두 흔적', where + ' · 수첩 물길 지도 창');
      assert.equal(l.pins.find(p => p.id === 'bank').label, c.age === 0 ? '⛏ 삽자국' : '파인 둑', where + ' · 강둑 핀 이름');
      await shot('지도창');
      if (c.stacked) {
        stacked(l, where, c.size !== '960x540');
        lines.push(where + ': 예전처럼 말씀 → 지도 → 물음, 지도 ' + l.map.w + '×' + l.map.h + ', 창 ' + l.dialog.w);
      } else {
        sideBySide(l, where);
        await creditReachable(page, where);
        let text = where + ': 지도 왼쪽 ' + l.map.w + '×' + l.map.h + ' · 핀 넷 다 보이고 가운데 누름 · 물음 오른쪽 맨 위 · 말씀 보임 · 창 ' + l.dialog.w + ' · 출처는 내리면 보임';
        if (c.flow) {
          const first = await walkMap(page, where, false, shot);
          if (c.palace) {
            await page.locator('#panel-name', { hasText: '두 갈래의 발걸음' }).waitFor();
            await page.locator('#panel').getByRole('button', { name: '바로의 발걸음 잇기', exact: true }).tap();
            await page.locator('#panel[open] .field-map').waitFor();
            await frame(page);
            l = await layout(page);
            assert.equal(l.title, '바로의 발걸음', where + ' · 이어지는 바로의 발걸음 지도');
            sideBySide(l, where + ' · 바로의 발걸음');
            await shot('바로의발걸음');
            await walkMap(page, where + ' · 바로의 발걸음', true, name => shot('바로-' + name));
          }
          await page.locator('#panel-name', { hasText: '부두에서 찾은 두 흔적' }).waitFor();
          await shot('완성');
          text += ' → 손가락으로 빗나감 2번 → 부두 금빛 원 → 부두 → 빗나감 2번 → ' + (c.age === 0 ? '삽자국' : '파인 둑') + ' 금빛 원 → 완성' + (c.palace ? ' → 바로의 발걸음도 같게 → 완성' : '') + (first.wordAfterMiss ? '' : ' (둘째 단계 긴 물음 뒤 말씀 아랫줄은 내려야 보임)');
        }
        lines.push(text);
      }
      await context.close();
    }
    assert.deepEqual(errors, []);
    for (const line of lines) console.log(line);
    console.log('부두 지도 창 가로 화면 · ' + lines.length + '경우 · no errors');
  } catch (error) {
    if (page) await page.screenshot({ path: path.join(output, '실패.jpg'), quality: 80 }).catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error('FAIL', error.stack || error); process.exit(1); });
