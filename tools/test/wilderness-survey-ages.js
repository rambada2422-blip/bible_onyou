/* 2차-06 · 광야 답사 다섯 곳(마라·엘림·만나·두 날·반석)을 세 나이로 끝까지 돈다.
   8~10세: 최온의 접사 렌즈 하나만 직접 하고, 휴·온우의 기록은 다 했을 때 저절로 열린다.
   한 화면(맨 위 공통 단추 줄은 빼고) 단추 5개 이하, 글 120자 이하(띄어쓰기 뺌), 360×740에서 할 일이 스크롤 없이 보인다.
   다시 할 때는 다른 친구 역할을 골라 한다. 11~13세와 14~19세는 예전 놀이 그대로다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin } = require('./game-server');

const STOPS = ['마라의 물가', '엘림의 샘', '만나를 거두는 아침', '여섯째 날과 일곱째 날', '반석에서 흐른 물'];
// 손질-02: 8~10세에서 온우는 실제 할 일대로 '이름표 고르기'. 11~19세는 '기록 대조'.
// 대표 2026-12-12: 반석의 8~10세 판은 세 역할 모두 할 일대로 '사진 찍기 · 물소리 듣기 · 물길 그리기'.
const ROLES = ['최온 · 살펴보기', '휴 · 장비 맞추기', '온우 · 이름표 고르기'];
const ROCK_ROLES = ['최온 · 사진 찍기', '휴 · 물소리 듣기', '온우 · 물길 그리기'];

async function measure(p, label, log) {
  const m = await p.evaluate(() => {
    const shown = e => {
      if (e.closest('details:not([open])') && e.tagName !== 'SUMMARY') return false;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    const root = document.querySelector('dialog[open]') || document.querySelector('.wf-scroll');
    const buttons = [...root.querySelectorAll('button,summary,input')].filter(shown);
    // 할 일: 그림 위 표시, 큰 단추, 눈금, 이름표, 역할 고르기
    const tasks = [...root.querySelectorAll('.wf-pin,.wf-primary,.sf-shutter,.wf-landmark,.wf-tags button,.wf-pick .wf-role,.rp-pin,input[type=range]')]
      .filter(shown).map(e => e.getBoundingClientRect().bottom);
    return { buttons: buttons.length, names: buttons.map(b => (b.innerText || b.getAttribute('aria-label') || '').trim()),
      text: root.innerText.replace(/\s/g, '').length, task: tasks.length ? Math.min(...tasks) : 0, height: innerHeight };
  });
  log.push(label + ' · 단추 ' + m.buttons + ' · 글 ' + m.text + '자');
  assert(m.buttons <= 5, label + ': 단추 ' + m.buttons + '개 ' + JSON.stringify(m.names));
  assert(m.text <= 120, label + ': 글 ' + m.text + '자');
  assert(m.task > 0 && m.task <= m.height, label + ': 할 일이 화면 밖 (' + m.task + ')');
  return m;
}

async function open(browser, origin, tier, hash = '#wilderness') {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, reducedMotion: 'reduce' });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(origin + '/index.html#home');
  await p.evaluate(t => {
    const tier = BO.content.tiers[t], app = BO.app2d;
    app.state.tier = tier.id; app.state.char = tier.char; delete app.state.wilderness; app.save();
  }, tier);
  await p.goto(origin + '/index.html' + hash);
  await p.locator('.wf-heading h1').waitFor();
  return { p, errors };
}
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const stageNow = p => p.evaluate(() => { const s = BO.app2d.state.wilderness; return BO.wildField.stages[s.index]; });
const stopNow = p => p.evaluate(() => { const s = BO.app2d.state.wilderness; return s.stops[s.index]; });
async function top(p) { await p.locator('.wf-scroll').evaluate(e => { e.scrollTop = 0; }); }

// 8~10세 한 판: 고른 역할 하나만 직접 한다.
async function youngPlay(p, role, name, log, out) {
  const st = await stageNow(p);
  await top(p);
  if (st.id === 'rock') {
    await measure(p, name + ' 시작', log);
    if (role === 0) {
      await btn(p, '빈 항아리 살피기').tap();
      await btn(p, '기록하고 휴 부르기').tap();
    } else if (role === 1) {
      const dial = p.getByRole('slider', { name: '집음기 방향' });
      await dial.focus();
      for (let i = 0; i < 80 && Number(await dial.inputValue()) !== 11; i++)
        await p.keyboard.press(Number(await dial.inputValue()) < 11 ? 'ArrowRight' : 'ArrowLeft');
      await measure(p, name + ' 휴의 집음기', log);
      await btn(p, '녹음하고 온우 부르기').tap();
    } else {
      for (const spot of ['물을 뜨는 자리', '자갈 사이 여울', '반석의 물줄기']) await btn(p, spot + ' 살피기').tap();
      await measure(p, name + ' 온우의 물길', log);
      await btn(p, '물길을 수첩에 보관').tap();
    }
  } else {
    await measure(p, name + ' 시작', log);
    if (await p.locator('.wf-pin').isVisible()) await p.locator('.wf-pin').tap();
    // 역할을 부르는 단추, 왼쪽·오른쪽 단추는 없다.
    assert.equal(await p.locator('.wf-role:visible').count(), 0, name + ': 동료 호출 단추가 남음');
    await top(p);
    await measure(p, name + ' 도착', log);
    if (out) await p.screenshot({ path: path.join(out, '2-06_' + st.id + '_' + role + '.png') });
    if (role === 0) {
      await btn(p, '접사 렌즈로 살펴보기').tap();
      if (st.groundPoint) {
        await measure(p, name + ' 관찰경', log);
        await p.getByRole('slider', { name: '이슬 전후 사진 비교선', exact: true }).focus();
        await p.keyboard.press('End');
        await btn(p, '알갱이 위치 기록').tap();
        await p.locator('.wf-dialog').waitFor({ state: 'detached' });
      }
    } else if (role === 1) {
      await p.getByRole('slider').focus();
      await p.keyboard.press(st.aim === 0 ? 'Home' : 'End');
      await btn(p, '장비 고정').tap();
    } else {
      if (st.frames) {
        for (const f of [0, 1]) {
          await btn(p, st.frames[f]).tap();
          await top(p);
          await measure(p, name + ' ' + st.frames[f], log);
          await btn(p, st.trail[f][0] + ' 관찰').tap();
        }
      } else for (const mark of st.trail) {
        await top(p);
        await measure(p, name + ' ' + mark[0], log);
        await btn(p, mark[0] + ' 관찰').tap();
      }
      await top(p);
      await measure(p, name + ' 이름표', log);
      await btn(p, st.choices[1 - st.match]).tap();
      assert.notEqual((await stopNow(p)).phase, 3, '틀린 이름표는 넘기지 않는다');
      await btn(p, st.choices[st.match]).tap();
    }
  }
  // 다 했을 때 세 친구의 기록이 함께 열린다.
  await p.getByText(st.card + ' 관찰 카드', { exact: true }).first().waitFor();
  const done = await stopNow(p);
  assert.equal(done.phase, 3);
  const rows = p.locator('.wf-relay li');
  assert.equal(await rows.count(), 3, name + ': 세 친구 기록');
  assert.equal(await p.locator('.wf-relay li.wf-relay-mine b').innerText(), ['최온', '휴', '온우'][role]);
  if (st.id !== 'rock') {
    assert.equal(done.dial, st.aim, '휴의 눈금이 기준에 맞춰져 있다');
    assert.equal(done.mapped, st.trail.length, '온우의 기록이 채워져 있다');
  }
  await top(p);
  await measure(p, name + ' 기록 카드', log);
  return st;
}

async function young(browser, origin, out) {
  const { p, errors } = await open(browser, origin, 0);
  const log = [];
  for (const [i, title] of STOPS.entries()) {
    assert.equal(await p.locator('.wf-heading h1').innerText(), title);
    assert.equal(await p.locator('.wf-young').count(), 1, title + ': 8~10세 판');
    const st = await youngPlay(p, 0, title + ' 첫 판', log, i === 0 ? out : null);
    // 두 번째 판: 다른 친구 역할을 골라 한다 (다섯 곳에서 휴와 온우를 번갈아).
    const role = 1 + (i % 2);
    await btn(p, '다른 친구로 다시 하기').tap();
    await top(p);
    await measure(p, title + ' 역할 고르기', log);
    {
      const pick = await p.locator('.wf-pick').innerText();
      const names = st.id === 'rock' ? ROCK_ROLES : ROLES;
      for (const n of names) assert(pick.includes(n), title + ': 8~10세 역할 단추 이름 ' + n + ' / ' + pick);
    }
    if (i === 0) await p.screenshot({ path: path.join(out, '2-06_역할고르기.png') });
    const roleName = (st.id === 'rock' ? ROCK_ROLES : ROLES)[role];
    await btn(p, roleName).tap();
    assert.equal((await stopNow(p)).role, role);
    await youngPlay(p, role, title + ' 다시 · ' + roleName, log, i === 3 ? out : null);
    if (i === 0) await p.screenshot({ path: path.join(out, '2-06_기록카드.png') });
    assert.equal(await p.evaluate(i => BO.app2d.state.wilderness.earned[i], i), true);
    if (i < 4) await btn(p, STOPS[i + 1] + ' 답사하기').tap();
    else assert(await btn(p, '시내산 본편으로').isVisible());
    if (st.id === 'marah') {
      // 닫았다 열어도 8~10세 판 그대로 이어진다.
      await p.reload();
      await p.locator('.wf-young').waitFor();
    }
  }
  // 설정에서 나이를 바꾸면 화면도 바뀐다.
  await btn(p, '설정').tap();
  await p.getByRole('combobox').selectOption('2');
  await btn(p, '닫기').tap();
  await p.locator('.wf-dialog').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.wf-young').count(), 0, '14~19세로 바꾸면 예전 판');
  assert.deepEqual(errors, []);
  await p.close();
  return log;
}

// 11~13세·14~19세: 세 친구를 불러 가며 예전 놀이 그대로 한다.
async function older(browser, origin, tier) {
  const { p, errors } = await open(browser, origin, tier);
  for (const [i, title] of STOPS.entries()) {
    assert.equal(await p.locator('.wf-heading h1').innerText(), title);
    assert.equal(await p.locator('.wf-young').count(), 0);
    const st = await stageNow(p);
    if (st.id === 'rock') {
      await btn(p, '빈 항아리 살피기').tap();
      await btn(p, '기록하고 휴 부르기').tap();
      const dial = p.getByRole('slider', { name: '집음기 방향' });
      await dial.focus();
      for (let k = 0; k < 80 && Number(await dial.inputValue()) !== 11; k++)
        await p.keyboard.press(Number(await dial.inputValue()) < 11 ? 'ArrowRight' : 'ArrowLeft');
      await btn(p, '녹음하고 온우 부르기').tap();
      for (const spot of ['물을 뜨는 자리', '자갈 사이 여울', '반석의 물줄기']) await btn(p, spot + ' 살피기').tap();
      await btn(p, '물길을 수첩에 보관').tap();
      await p.getByText(st.card + ' 관찰 카드', { exact: true }).first().waitFor();
      assert.equal(await p.locator('.wf-relay').count(), 0);
      assert(await btn(p, '이 장소 다시 답사').isVisible());
      continue;
    }
    assert.equal(await p.locator('.wf-role').count(), 3, title + ': 세 친구 호출');
    await p.locator('.wf-pin').tap();
    await p.locator('.wf-role').nth(0).tap();
    await btn(p, '접사 렌즈로 살펴보기').tap();
    if (st.groundPoint) {
      await p.getByRole('slider', { name: '이슬 전후 사진 비교선', exact: true }).focus();
      await p.keyboard.press('End');
      await btn(p, '알갱이 위치 기록').tap();
      await p.locator('.wf-dialog').waitFor({ state: 'detached' });
    }
    assert.equal((await stopNow(p)).phase, 1, '다른 나이는 휴의 일이 저절로 되지 않는다');
    await p.locator('.wf-role').nth(1).tap();
    await p.getByRole('slider').focus();
    await p.keyboard.press(st.aim === 0 ? 'Home' : 'End');
    await btn(p, '장비 고정').tap();
    await p.locator('.wf-pin').tap();
    await p.locator('.wf-role').nth(2).tap();
    assert((await p.locator('.wf-goal strong').innerText()).startsWith('기록 대조'), title + ': 11~19세 온우 역할 이름은 기록 대조');
    if (st.frames) {
      for (const f of [0, 1]) { await btn(p, st.frames[f]).tap(); await btn(p, st.trail[f][0] + ' 관찰').tap(); }
    } else for (const mark of st.trail) await btn(p, mark[0] + ' 관찰').tap();
    assert(await btn(p, '말씀과 나란히 살피기').isVisible());
    await btn(p, st.choices[st.match]).tap();
    await p.getByText(st.card + ' 관찰 카드', { exact: true }).first().waitFor();
    assert(await btn(p, '처음 기록 다시 보기').isVisible());
    await btn(p, STOPS[i + 1] + ' 답사하기').tap();
  }
  assert.deepEqual(await p.evaluate(() => BO.app2d.state.wilderness.earned.slice(0, 5)), [true, true, true, true, true]);
  assert.deepEqual(errors, []);
  await p.close();
}

(async () => {
  const out = path.resolve(process.argv[2] || 'dist/check/wilderness-survey-ages');
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    const origin = await gameOrigin(browser);
    const log = await young(browser, origin, out);
    await fs.writeFile(path.join(out, '8-10세_화면별_단추와_글.txt'), log.join('\n') + '\n');
    await older(browser, origin, 1);
    await older(browser, origin, 2);
    console.log('광야 답사 다섯 곳 · 세 나이 · 8~10세 ' + log.length + '화면 모두 단추 5개·글 120자 이하 · 다시 할 때 휴·온우 역할 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
