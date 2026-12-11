// 2차-05 (2026-12-11): 열째 재앙과 유월절을 세 나이로 원정에서 끝까지 돈다 (준비한 집 → 그 밤 → 바로의 명령 → 물음 → 짐 꾸리기
// → 출발 행렬 → 탐험 기록 → 백성을 뒤따라 출발). 8~10세는 360×740에서 화면마다 '읽을 글'이 120자 이하(띄어쓰기 뺌)이고,
// 그 화면에서 할 일이 스크롤 없이 보이는지 잰다. 끝으로 재앙 미리보기의 '두 곳'을 그림 위 반짝이로 누른다 (8~10세 검증 14번).
//
// '읽을 글'의 뜻: 열린 창이 있으면 그 창, 없으면 화면 본문(.palace-scroll / .po-scroll)에서 장 제목 줄(.palace-headline / .po-title)을
// 뺀 곳의, 실제로 보이는 글자 (접힌 칸·숨긴 칸 안의 글은 세지 않는다). 맨 위 이동 줄과 맨 아래 단추 줄은 본문 밖이라 세지 않는다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/passover-midnight-ages');
const LIMIT = 120;
const BEFORE = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness'];

async function open(browser, origin, age, hash) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await context.addInitScript(([age]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('bo_scene_music_v1', 'off');
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v:1, tier:['t1', 't2', 't3'][age], char:'choeon', done:{}, cards:[], notes:{}, routed:false }));
    const done = {};
    ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness'].forEach(id => { done[id] = true; });
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v:1, tier:age, sound:false, slots:{ [age]:{ done, note:{}, at:null, departed:false } } }));
  }, [age]);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(origin + '/index.html' + hash);
  return page;
}

// 화면 하나의 읽을 글과, 할 일(task)이 스크롤 없이 보이는지.
function reading(page, task) {
  return page.evaluate(task => {
    const modal = [...document.querySelectorAll('dialog[open]')].pop();
    const root = modal || document.querySelector('.palace-scroll, .po-scroll') || document.body;
    const skip = modal ? [] : [...root.querySelectorAll('.palace-headline, .po-title')];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let text = '';
    for (let n; (n = walker.nextNode());) {
      if (!n.nodeValue.trim() || skip.some(s => s.contains(n))) continue;
      const host = n.parentElement;
      if (!host.checkVisibility({ opacityProperty:true, visibilityProperty:true })) continue;
      const shut = host.closest('details:not([open])');
      if (shut && !host.closest('summary')) continue;
      let gone = false;
      for (let a = host; a && a !== root; a = a.parentElement) if (getComputedStyle(a).display === 'none') { gone = true; break; }
      if (gone) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      if (![...range.getClientRects()].some(b => b.width > 0 && b.height > 0)) continue;
      text += n.nodeValue + ' ';
    }
    let seen = null;
    if (task) {
      const t = [...document.querySelectorAll(task)].find(e => e.checkVisibility());
      if (t) {
        const r = t.getBoundingClientRect(), foot = document.querySelector('.sheet-foot');
        const bottom = foot && !foot.contains(t) ? Math.min(innerHeight, foot.getBoundingClientRect().top) : innerHeight;
        seen = r.top >= 0 && r.bottom <= bottom + 1;
      } else seen = false;
    }
    return { chars:text.replace(/\s+/g, '').length, text:text.replace(/\s+/g, ' ').trim(), seen };
  }, task);
}

async function tour(browser, origin, age, log) {
  const page = await open(browser, origin, age, '#campaign');
  const young = age === 0;
  const rows = [];
  async function screen(name, task, shot) {
    await page.waitForTimeout(250);
    const r = await reading(page, task);
    rows.push({ name, chars:r.chars, seen:r.seen });
    if (young) {
      assert(r.chars <= LIMIT, name + ' 읽을 글 ' + r.chars + '자: ' + r.text);
      if (task) assert.equal(r.seen, true, name + ' 할 일이 스크롤 없이 보이지 않음 (' + task + ')');
      if (shot) await page.screenshot({ path:path.join(out, '8-10_' + shot + '.png') });
    }
    return r;
  }
  const button = name => S.button(page, name);
  await page.locator('#campaign-continue, #campaign-open').first().tap();
  await page.locator('.po-meal').waitFor();
  await screen('유월절 방', '.po-pin', '01_방');
  await S.passoverRoom(page, { stop:true });
  await screen('유월절 방 · 단서 하나', '.po-pin');
  await S.passoverRoom(page, { resume:true });

  await S.chapterTitle(page, '떠나라고 한 밤');
  const door = await screen('문 세 표식', '.palace-picture .pf-pin', '02_문');
  if (young) {
    assert.doesNotMatch(door.text, /어린 양의 피를 문 양옆과 위에 바르고/, '8~10세 문 칸의 이야기 글은 접혀 있다');
    assert.equal(await button('읽어 줘').count(), 1);
    await button('글 보기').tap();
    assert.match((await reading(page)).text, /어린 양의 피를 문 양옆과 위에 바르고/, "'글 보기'로 이야기 글이 열린다");
    await button('글 접기').tap();
  } else assert.equal(await button('글 보기').count(), 0);
  for (const name of ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식']) await button(name).tap();
  await screen('문 3/3');
  await S.turn(page);
  await screen('예상 고르기', '.palace-panel .palace-option', '03_예상');
  await page.locator('.palace-panel .palace-option').first().tap();
  await screen('예상 고른 뒤');
  await S.palaceNext(page).tap(); await page.locator('[data-midnight-view=mourn]').waitFor();
  await screen('애굽의 밤', '[data-midnight-place]');
  await S.palaceNext(page).tap(); await page.locator('[data-midnight-view=sheltered]').waitFor();
  await screen('표식이 있는 집', '[data-midnight-place]');
  await S.turn(page);
  await screen('바로의 명령', '.palace-words');
  await S.turn(page);
  const options = page.locator('.palace-panel .palace-option');
  const ask = await screen('물음', '.palace-panel .palace-option', '04_물음');
  const labels = await options.allInnerTexts();
  if (young) {
    assert.deepEqual(labels, ['거절하다가, 마지막에는 백성과 가축이 함께 가라고 했어요.', '거절하다가, 마지막에는 남자 어른들만 가라고 했어요.']);
    // 두 보기가 모두 화면 안에 있다.
    assert(await options.last().evaluate(b => b.getBoundingClientRect().bottom <= document.querySelector('.sheet-foot').getBoundingClientRect().top + 1));
  } else assert.deepEqual(labels, ['처음에는 거절했고, 마지막에는 백성과 가축이 함께 가라고 했어요.', '처음에는 거절했고, 마지막에는 남자 어른들만 가라고 했어요.']);
  assert.match(ask.text, /바로의 말은 어떻게 달라졌나요/);
  await options.last().tap();
  assert(await S.palaceNext(page).isDisabled(), '틀린 보기로는 넘어가지 않는다');
  await options.first().tap(); await page.locator('[data-midnight-view=family]').waitFor();
  await screen('맞힌 뒤', '.pf-action[aria-expanded]', '05_맞힘');
  if (young) assert.match((await reading(page)).text, /출 5:2, 10:8–11, 12:31–32, 12:37–38/, '맞힌 뒤 풀이 옆에 장절 칩이 있다');
  await button('세 친구 짐 꾸리기').tap();
  await screen('짐 꾸리기', '[data-pack-start]', '06_짐');
  if (young) assert.equal(await page.locator('.palace-panel').isVisible(), false, '짐을 꾸리는 동안 물음 칸은 접힌다');
  await page.locator('[data-pack-start]').tap();
  await screen('짐끈 모이는 중', '[data-pack-tie]');
  const tie = page.locator('[data-pack-tie]'), box = page.locator('[data-pack-route]');
  const late = age === 2;
  if (late) await tie.tap();
  for (let i = 0; i < 8 && !(await box.count()); i++) {
    await page.locator('[data-pack-tie][data-pack-window="open"]').waitFor({ timeout:20000 }).catch(() => {});
    if (!(await box.count()) && await tie.isEnabled()) await tie.tap();
    await page.waitForTimeout(300);
  }
  const route = await box.first().getAttribute('data-pack-route');
  assert.equal(route, late ? 'long' : 'near', '짐끈을 서둘러 묶으면 세 친구의 길만 길어진다');
  const packed = await screen('짐 꾸리기 끝', '.palace-foot .onpaper', '07_짐끝');
  if (young) assert.match(packed.text, /『탐험대 이야기』/, '세 친구의 일은 탐험대 이야기로 표시한다');
  await S.turn(page); await page.locator('[data-midnight-view=road]').waitFor();
  await screen('출발 행렬', '.midnight-panning', '08_행렬');
  await button('사람들 곁의 가축').tap();
  const right = button('오른쪽 살피기');
  for (let i = 0; i < 6 && await right.isEnabled(); i++) await right.tap();
  await button('어른과 함께 걷는 아이들').tap();
  await screen('출발 행렬 2/2');
  await S.turn(page);
  const card = await S.reward(page, 'passover');
  assert.equal(card.first, 'true');
  await screen('탐험 기록');
  await page.locator('#campaign-next').tap(); await page.locator('.po-journey').waitFor();
  await screen('떠나는 길', '.sheet-foot .btn', '09_떠나는길');
  await S.depart(page);
  assert.deepEqual(page.errors, []);
  log.push({ age, route, rows });
  await page.context().close();
}

// 재앙 미리보기: 1·4·9번째 재앙의 두 곳을 그림 위 반짝이로 누른다. 단추를 찾지 않고 반짝이의 화면 자리를 손가락으로 누른다.
async function preview(browser, origin, age, log) {
  const page = await open(browser, origin, age, '#passover');
  const button = name => S.button(page, name);
  const seen = [];
  for (let i = 0; i < 9; i++) {
    const pins = page.locator('.po-land .po-pair .po-pin');
    const count = await pins.count();
    assert.equal(await page.locator('.po-spots').count(), 0, '그림 아래 글 단추는 없다');
    if ([0, 3, 8].includes(i)) {
      assert.equal(count, 2, (i + 1) + '번째 재앙: 그림 위 반짝이 두 개');
      const next = button(i === 8 ? '유월절을 준비하는 집으로' : '다음 재앙 살펴보기');
      for (let j = 0; j < 2; j++) {
        const prompt = await page.locator('.po-spot-prompt').innerText();
        if (age === 0) assert(prompt.endsWith('세요.'), prompt); else assert.match(prompt, /그림의 ✦ 두 곳을 눌러/);
        assert(await next.isDisabled());
        const pin = await pins.nth(j).boundingBox(), land = await page.locator('.po-land').boundingBox();
        // 반짝이는 그림 칸 안에 있고, 자기 그림(반쪽) 위에 있다.
        assert(pin.x >= land.x && pin.x + pin.width <= land.x + land.width + 1 && pin.y >= land.y && pin.y + pin.height <= land.y + land.height + 1);
        await page.touchscreen.tap(pin.x + pin.width / 2, pin.y + pin.height / 2);
        assert.equal(await pins.nth(j).getAttribute('aria-pressed'), 'true');
        const place = (await pins.nth(j).getAttribute('aria-label')).replace(/^✓ /, '');
        assert.equal(await page.locator('.po-detail b').innerText(), place);
        if (age === 0 && i === 0) await page.screenshot({ path:path.join(out, '8-10_미리보기_강' + (j + 1) + '.png') });
        seen.push(place);
      }
      assert(await page.locator('.po-spot-prompt').isHidden());
      assert(await next.isEnabled());
      await page.reload(); await pins.first().waitFor();
      assert.equal(await page.locator('.po-pair .po-pin[aria-label^="✓ "]').count(), 2, '살핀 두 곳은 다시 열어도 ✓');
      await next.tap();
    } else {
      assert.equal(count, 0);
      await button('다음 재앙 살펴보기').tap();
    }
  }
  await page.locator('.po-meal').waitFor();
  assert.deepEqual(seen, ['강물', '강가', '애굽의 집', '고센 땅', '애굽 땅', '이스라엘 자손이 사는 곳']);
  assert.deepEqual(page.errors, []);
  log.push({ age, preview:seen.length });
  await page.context().close();
}

(async () => {
  await fs.mkdir(out, { recursive:true });
  const browser = await chromium.launch({ proxy });
  const log = [];
  try {
    const origin = await gameOrigin(browser);
    for (const age of [0, 1, 2]) {
      await tour(browser, origin, age, log);
      console.log('열째 재앙 원정', ['8~10세', '11~13세', '14~19세'][age], '끝까지 통과');
    }
    for (const age of [0, 2]) await preview(browser, origin, age, log);
    const young = log.find(row => row.age === 0 && row.rows).rows;
    console.log('8~10세 읽을 글(자):', young.map(r => r.name + ' ' + r.chars).join(' · '));
    console.log('8~10세 가장 긴 화면', Math.max(...young.map(r => r.chars)) + '자 (기준 ' + LIMIT + '자)');
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(log, null, 2));
    console.log('열째 재앙과 유월절 세 나이 원정 · 8~10세 한 화면 120자·할 일 보임 · 미리보기 반짝이 두 곳 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
