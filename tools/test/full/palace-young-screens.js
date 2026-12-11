// 2차-04: 일곱째~아홉째 재앙(우박·메뚜기·흑암)을 원정으로 세 나이 끝까지 돈다.
// 8~10세는 360×740에서 화면마다 글자 수(띄어쓰기 뺌, 위 길잡이 줄 뺌)와 스크롤 없이 할 일이 보이는지 잰다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-young-screens');
const LIMIT = 120;
const MEASURE = process.env.MEASURE_ONLY === '1';   // 재현용: 단언 없이 수치만 찍는다

// 화면 글: .palace-screen 안의 보이는 글에서 위 길잡이 줄(원정 화면·나일강 물길)을 뺀다. 띄어쓰기는 세지 않는다.
async function measure(p, label, log) {
  await p.waitForTimeout(150);
  const m = await p.evaluate(() => {
    const screen = document.querySelector('.palace-screen');
    const nav = screen.querySelector('.palace-nav');
    const all = screen.innerText.replace(/\s+/g, '');
    const navText = nav ? nav.innerText.replace(/\s+/g, '') : '';
    const scroller = screen.querySelector('.palace-scroll');
    const doc = document.scrollingElement;
    const scrolls = (scroller && scroller.scrollHeight > scroller.clientHeight + 2) || doc.scrollHeight > innerHeight + 2;
    // 할 일: 아이가 지금 해야 하는 조작 하나. 표시가 있으면 그것, 없으면 아래 '다음' 단추.
    const shown = n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
    const task = [...screen.querySelectorAll('[data-young-task]')].find(shown) || screen.querySelector('.palace-foot .onpaper');
    const r = task ? task.getBoundingClientRect() : null;
    const taskVisible = !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight;
    const over = scroller ? scroller.scrollHeight - scroller.clientHeight : 0;
    return { chars: all.length - navText.length, scrolls, over, taskVisible, task: task ? (task.getAttribute('aria-label') || task.innerText).replace(/\s+/g, ' ').trim().slice(0, 30) : '' };
  });
  log.push({ label, ...m });
  console.log(label, '·', m.chars + '자', m.scrolls ? '스크롤 있음 ' + m.over + 'px' : '스크롤 없음', m.taskVisible ? '할 일 보임' : '할 일 안 보임', '·', m.task);
  return m;
}

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = { blood: true, frogs: true, gnats: true, flies: true, livestock: true, boils: true };
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots: { [age]: { done, note: {}, at: 'hail', departed: false } } }));
    const tier = BO.content.tiers[age];
    // 셋째 재앙에서 만든 기름 등불 (아홉째 재앙 장비함에서 일곱째 재앙의 가리개와 함께 쓴다).
    localStorage.setItem('onyou.dust-yard.v1.' + age, JSON.stringify({ started: true, completed: true, step: 'family', wick: true, lamp: true }));
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, age);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}

// 다음 단추로 이야기 한 칸을 넘긴다. 8~10세는 긴 글이 접혀 있어 글 내용(textContent)으로 바뀜을 본다.
async function turn(p) {
  const before = await p.locator('.palace-panel').evaluate(n => n.textContent);
  await S.palaceNext(p).tap();
  await p.waitForFunction(text => document.querySelector('#campaign-reward') ||
    (document.querySelector('.palace-panel') && document.querySelector('.palace-panel').textContent !== text), before);
}

module.exports = { measure, seed, turn, LIMIT };

// 8~10세: 화면마다 재고, 120자 이하·스크롤 없음·할 일 보임을 단언한다.
async function youngWalk(p, m, shot, log) {
  const check = async label => {
    const r = await m(label);
    if (MEASURE) return r;
    assert(r.chars <= LIMIT, label + ': 한 화면 글 ' + r.chars + '자 (기준 ' + LIMIT + '자 이하)');
    assert(!r.scrolls, label + ': 360×740에서 스크롤이 생김');
    assert(r.taskVisible, label + ': 할 일(' + r.task + ')이 화면 안에 보이지 않음');
    return r;
  };
  const tap = name => S.button(p, name).tap();
  /* 7 우박 */
  await S.chapterTitle(p, '들판을 때린 우박'); await check('우박 1 문간'); await shot('우박1_문간');
  await p.locator('.palace-picture .pf-pin').tap(); await tap('닫기'); await check('우박 1 소를 짚음');
  await tap('작업대 살피기'); await check('우박 1 작업대'); await shot('우박1_작업대');
  await tap('접힌 천 집기'); await tap('등불 둘레에 천 두르기'); await tap('문간으로');
  await turn(p); await check('우박 2 예상'); await shot('우박2_예상');
  await p.locator('.palace-panel .palace-option').first().tap(); await check('우박 2 예상 고름');
  await S.palaceNext(p).tap(); await p.locator('[data-hail-view=field]').waitFor(); await check('우박 3 우박 맞은 밭'); await shot('우박3_밭');
  await tap('찾아 줘'); await tap('흔적 찍기'); await check('우박 3 밭 찍음');
  await S.palaceNext(p).tap(); await p.locator('[data-hail-view=goshen]').waitFor(); await check('우박 4 고센 밭');
  await tap('찾아 줘'); await tap('흔적 찍기');
  for (const label of ['우박 5 바로의 부탁', '우박 6 모세의 대답', '우박 7 그친 뒤']) { await turn(p); await check(label); }
  await turn(p); await S.reward(p, 'hail'); await p.locator('#campaign-next').tap();
  /* 8 메뚜기 */
  await S.chapterTitle(p, '해를 가린 메뚜기 떼');
  for (const label of ['메뚜기 1 바로의 물음', '메뚜기 2 모세의 대답', '메뚜기 3 바로의 조건']) {
    await check(label);
    if (label.startsWith('메뚜기 1')) { await p.locator('.palace-picture .pf-pin').tap(); await tap('닫기'); }
    await turn(p);
  }
  await check('메뚜기 4 예상'); await shot('메뚜기4_예상');
  await p.locator('.palace-panel .palace-option').first().tap(); await S.palaceNext(p).tap();
  await p.locator('[data-locust-view=east]').waitFor(); await check('메뚜기 4 동풍'); await shot('메뚜기4_동풍');
  assert.equal((await S.palaceNext(p).innerText()).trim(), '지나간 밭으로');
  // 손잡이를 옮기기 전에 '다음'을 누르면 할 일을 알려 주고 그 자리에 머문다.
  await S.palaceNext(p).tap(); assert(await p.locator('[data-locust-view=east]').count());
  for (let i = 0; i < 4; i++) await tap('한 칸 따라가기');
  await S.palaceNext(p).tap(); await p.locator('[data-locust-view=field]').waitFor(); await check('메뚜기 4 지나간 밭');
  assert.equal((await S.palaceNext(p).innerText()).trim(), '서풍 기록으로');
  await tap('잎이 사라진 줄기'); await tap('빈 수확 바구니');
  await S.palaceNext(p).tap(); await p.locator('[data-locust-view=west]').waitFor(); await check('메뚜기 4 서풍');
  for (let i = 0; i < 4; i++) await tap('한 칸 따라가기');
  await turn(p); await check('메뚜기 5 서풍 뒤');
  await turn(p); await S.reward(p, 'locusts'); await p.locator('#campaign-next').tap();
  /* 9 흑암 */
  await S.chapterTitle(p, '사흘 동안의 어둠'); await check('흑암 1 예상'); await shot('흑암1_예상');
  await p.locator('.palace-panel .palace-option').first().tap(); await S.palaceNext(p).tap();
  await p.locator('[data-darkness-view=room]').waitFor(); await check('흑암 1 어두운 방');
  await p.locator('.palace-picture .pf-pin').first().tap(); await tap('사진 남기기');
  await S.palaceNext(p).tap(); await p.locator('[data-darkness-view=light]').waitFor(); await check('흑암 1 빛이 있는 거처'); await shot('흑암1_빛');
  await tap('아이를 바라보는 여인'); await tap('사진 남기기'); await check('흑암 1 사진 남김');
  await p.locator('[data-mark-bright-home]').tap(); await check('흑암 1 표식 · 장비함'); await shot('흑암1_장비함');
  // 장비함(선택 활동)은 따로 열리는 창이다. 창의 글은 03 담당 파일(bright-case.js) 그대로라 글자 수만 적는다.
  await tap('장비함 열기');
  const box = p.locator('dialog.darkness-case-dialog .darkness-bright-case');
  for (const name of [/기름 등불 맞대기/, /가리개 맞추기/]) await box.getByRole('button', { name }).tap();
  const caseText = await p.locator('dialog.darkness-case-dialog').evaluate(d => {
    const r = d.querySelector('.darkness-case-close').getBoundingClientRect();
    return { chars: d.innerText.replace(/\s+/g, '').length, closeVisible: r.bottom <= innerHeight && r.top >= 0 };
  });
  console.log('8~10세 흑암 장비함 창 ·', caseText.chars + '자', caseText.closeVisible ? '닫기 보임' : '닫기 안 보임');
  log.push({ label: '흑암 장비함 창 (bright-case.js 글)', ...caseText });
  if (!MEASURE) assert(caseText.closeVisible, '장비함 창의 닫기 단추가 화면 안에 보여야 함');
  await shot('흑암1_장비함_창');
  await tap('닫기'); await p.locator('dialog.darkness-case-dialog').waitFor({ state: 'detached' });
  await check('흑암 1 장비함 닫음');
  for (const label of ['흑암 2 바로의 조건', '흑암 3 모세의 대답', '흑암 4 바로의 결정']) { await turn(p); await check(label); }
  await turn(p); await S.reward(p, 'darkness');
}

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const ages = process.env.AGES ? process.env.AGES.split(',').map(Number) : [0, 1, 2];
    for (const age of ages) {
      const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
      const p = await context.newPage();
      const errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(15000);
      const log = [];
      const shot = name => p.screenshot({ path: path.join(out, age + '_' + name + '.png') });
      await seed(p, origin, age);
      if (age === 0) {
        await youngWalk(p, label => measure(p, S.TIERS[age] + ' ' + label, log), shot, log);
        await fs.writeFile(path.join(out, 'measure_' + age + '.json'), JSON.stringify(log, null, 1));
      } else {
        // 11~13·14~19세는 예전 화면 그대로 끝까지 간다. 14~19세는 아홉째 재앙에서 두 칸 수첩을 채운다.
        await S.hail(p); await p.locator('#campaign-next').tap();
        await S.locusts(p); await p.locator('#campaign-next').tap();
        if (age === 2) {
          await S.chapterTitle(p, '사흘 동안의 어둠');
          // 영상 전 예상: 틀린 쪽을 골라 결정 칸에서 '예상과 달랐어요'를 본다.
          await p.locator('.palace-panel .palace-option').first().tap();
        }
        await S.darkness(p);
        if (age === 2) {
          const ledger = await p.evaluate(() => BO.app2d.state.palace.darknessMarks.sorted);
          assert.deepEqual([...ledger].sort(), ['flock', 'herd', 'unknown']);
          // 다시 열어 결정 칸의 예상 반응을 확인한다 (원정 밖 시간표 다시 보기).
          await p.goto(origin + '/index.html#palace-darkness');
          await S.chapterTitle(p, '사흘 동안의 어둠');
          for (let i = 0; i < 3; i++) {
            if (await p.locator('.darkness-sort').count()) {
              assert.equal(await p.locator('.darkness-sort').getAttribute('data-sort-done'), 'true');
              await p.locator('.darkness-sort').scrollIntoViewIfNeeded(); await shot('흑암3_두칸수첩');
            }
            await S.palaceNext(p).tap(); await p.waitForTimeout(200);
          }
          await p.locator('[data-darkness-view=decision]').waitFor();
          const note = p.locator('.darkness-guess');
          assert.equal(await note.getAttribute('data-guess-right'), 'false');
          assert.match(await note.innerText(), /예상과 달랐어요/);
          await shot('흑암4_예상반응');
        }
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('일곱째~아홉째 재앙 · 세 나이 끝까지, 8~10세 360×740 한 화면 ' + LIMIT + '자 이하·스크롤 없음 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
