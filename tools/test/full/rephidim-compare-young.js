// 크리스마스 최종판 (12-17) · 출 15–17 광야 다섯 곳을 마친 뒤 '광야 기록 비교하기' (8~10세): 틀린 칸을 누른 뒤 맞는 칸 하나만 금빛.
// 아이 흉내 46·47판에서 찾음: 8~10세는 카드를 한 장씩 '물을 본 기록'·'백성이 양식을 거둔 기록'으로 나누는데, 틀린 칸을 누르면
// 아래 안내 한 줄만 바뀌고 단추는 그대로다. 글을 읽지 않는 봇은 더 큰(두 줄로 접힌) 틀린 칸만 거듭 누르다 창을 닫고 비교 없이
// 시내산으로 갔다 (두 판 모두 약 40초, 이 구간의 여정 기록을 못 받음). 고침 46 (색만 바꿈, 새 문구 없음):
//   1) 카드가 처음 나오면 금빛이 없다 (읽고 고르게 둔다).
//   2) 틀린 칸을 누르면 그 카드의 맞는 칸 하나만 금빛 (고를 칸이 둘이라 새로 답을 알려 주는 것은 아니다). 기록은 그대로, 다시 눌러도 같다.
//      물 카드(마라·엘림·반석)와 양식 카드(만나·안식일) 모두 맞는 쪽이 금빛이고, 금빛 칸은 화면 안이다 (390×844, 320×568).
//   3) 맞는 칸을 누르면 다음 카드는 다시 금빛 없이 시작하고, 다섯 장을 다 놓으면 여정 기록 줄과 '시내산으로 떠나기'가 나온다.
//   4) 11~13세·14~19세 ('광야 기록 견주기')는 예전 그대로: 틀려도 금빛이 없고, 그 카드의 두 줄이 펼쳐진다.
//   5) 고침 51 (아이 흉내 49판): 8~10세는 다섯 장을 다 놓으면 '시내산으로 떠나기' 하나만 금빛이고 화면 안이다 (예전에는 창 안에 금빛이 없어
//      봇이 창을 닫고 르비딤 화면을 약 26초 돌았다). 11~13세·14~19세는 다섯 장을 다 놓아도 예전처럼 금빛이 없다.
//   6) 고침 86 (12-18, 아이 흉내 97판): 11~13세·14~19세는 다섯 장을 다 놓은 그때 '시내산으로 떠나기'가 펼친 카드 아래 창 밖에 있었다
//      (창은 화면 높이의 85%까지이고 안에서 넘긴다). 봇은 '닫기'뿐인 창을 닫고, 다시 연 창도 닫은 뒤 반석을 두 번 다시 답사하다
//      약 51초 만에 원정 화면을 거쳐 시내산으로 갔다. 이제 다 놓은 그때와 다 놓은 창을 다시 열 때 나가는 단추가 창 안에 보인다 (모든 나이).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/rephidim-compare-young');
const GOLD = 'rgb(244, 197, 111)';
const WATER = '물을 본 기록', FOOD = '백성이 양식을 거둔 기록';
const KIND = {marah:'water', elim:'water', manna:'food', sabbath:'food', rock:'water'};

async function play(browser, origin, plan) {
  const {name, age, size} = plan;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const dialog = p.locator('dialog.wf-dialog[open]');
  const card = id => dialog.locator('[data-card="' + id + '"]');
  const choice = (id, kind) => card(id).getByRole('button', {name:kind === 'water' ? WATER : FOOD, exact:true});
  const wrong = kind => kind === 'water' ? 'food' : 'water';
  // 창 안에서 보이는 금빛 단추 (글 그대로)
  const golds = () => dialog.evaluate((d, gold) => [...d.querySelectorAll('button')]
    .filter(b => b.getClientRects().length && getComputedStyle(b).backgroundColor === gold).map(b => b.textContent.trim()), GOLD);
  const sorted = () => p.evaluate(() => ({...(BO.app2d.state.wilderness.sorted || {})}));
  const inView = x => x.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + .5 && r.height > 0; });
  // 창 안에서 보이는 자리인가: 창 밖으로 잘린 곳은 화면 안이어도 보이지 않는다 (고침 86)
  const inDialog = x => x.evaluate(e => {
    const d = e.closest('dialog').getBoundingClientRect(), r = e.getBoundingClientRect();
    return r.height > 0 && r.top >= d.top - .5 && r.bottom <= d.bottom + .5 && r.bottom <= innerHeight + .5;
  });
  const leave = dialog.getByRole('button', {name:'시내산으로 떠나기', exact:true});
  try {
    await p.goto(origin + '/index.html');
    await p.waitForFunction(() => window.BO?.app2d && BO.wildField?.stages && BO.app2d.wilderness);
    // 광야 다섯 곳(마라·엘림·만나·안식일·반석)의 관찰을 마치고 아직 한 장도 나누지 않은 기록으로 반석에서 연다 (3차 desert-correction과 같은 방법).
    await p.evaluate(age => {
      const app = BO.app2d, stageIds = BO.wildField.stages.map(s => s.id);
      app.state.tier = 't' + (age + 1);
      app.state.wilderness = {stageIds, mode:age, sound:false, stops:stageIds.map((id, i) => ({pos:7, phase:i < 5 ? 3 : 0, dial:2})),
        sorted:{}, index:4, desertIndex:4, earned:stageIds.map((_, i) => i < 5)};
      app.wilderness.open(() => {}, () => {}, false, false, 'rock', {note() {}, finish() { return true; }, next() {}, progress() { return '검사용 진도'; }});
    }, age);
    await p.getByRole('button', {name:age ? '광야 기록 견주기' : '광야 기록 비교하기', exact:true}).tap();
    await dialog.waitFor();
    const result = {name};
    if (age) {
      // 11~13세·14~19세: 예전 그대로
      const item = card('marah');
      await item.waitFor();
      assert.deepEqual(await golds(), [], name + ': 처음 금빛 없음');
      await choice('marah', 'food').tap();
      await p.waitForTimeout(250);
      assert.deepEqual(await golds(), [], name + ': 틀려도 금빛 없음');
      assert.equal(await dialog.locator('.wf-right').count(), 0, name + ': 맞는 칸 표시 없음');
      assert.equal(await item.locator('details[open]').count(), 1, name + ': 틀린 카드의 두 줄이 펼쳐짐');
      assert.deepEqual(await sorted(), {}, name + ': 기록 그대로');
      await shot(name + '-틀림.jpg');
      result.wrong = '금빛 없음, 두 줄 펼침';
      // 다섯 장을 다 맞게 놓아도 금빛은 없다 (고침 51은 8~10세만)
      for (const id of ['marah', 'elim', 'manna', 'sabbath', 'rock']) {
        await choice(id, KIND[id]).tap();
        await p.waitForTimeout(150);
      }
      await dialog.locator('#road-reward').waitFor();
      assert.deepEqual(await sorted(), KIND, name + ': 다섯 장 모두 맞게 놓음');
      assert.equal(await dialog.getByRole('button', {name:'시내산으로 떠나기', exact:true}).isVisible(), true);
      assert.deepEqual(await golds(), [], name + ': 다 놓은 뒤에도 금빛 없음 (예전 그대로)');
      result.wrong += ' · 다 놓은 뒤 금빛 없음';
      await p.waitForTimeout(200);
      assert.equal(await inDialog(leave), true, name + ': 다 놓은 그때 시내산으로 떠나기가 창 안에 보임 (고침 86)');
      await shot(name + '-다놓음.jpg');
    } else {
      const order = ['marah', 'elim', 'manna', 'sabbath', 'rock'];
      // 카드마다: 마라·만나·반석은 틀린 칸부터 (물·양식·물), 엘림·안식일은 바로 맞는 칸
      const missFirst = {marah:true, elim:false, manna:true, sabbath:false, rock:true};
      result.cards = [];
      for (const [i, id] of order.entries()) {
        await card(id).waitFor();
        assert.equal(await dialog.locator('.wf-compare-card').count(), 1, name + ': 카드는 한 장씩 (' + id + ')');
        assert.equal((await dialog.locator('.wf-compare-count').innerText()).trim(), '카드 ' + (i + 1) + ' / 5');
        assert.deepEqual(await golds(), [], name + ': ' + id + ' 처음에는 금빛 없음');
        if (i === 0) await shot(name + '-1-처음.jpg');
        const right = KIND[id];
        if (missFirst[id]) {
          const before = await sorted();
          await choice(id, wrong(right)).tap();
          await p.waitForTimeout(250);
          assert.deepEqual(await golds(), [right === 'water' ? WATER : FOOD], name + ': ' + id + ' 틀린 뒤 맞는 칸 하나만 금빛');
          assert.equal(await choice(id, right).getAttribute('class').then(c => /\bwf-right\b/.test(c || '')), true);
          assert.equal(await inView(choice(id, right)), true, name + ': ' + id + ' 금빛 칸이 화면 안');
          assert.deepEqual(await sorted(), before, name + ': ' + id + ' 틀린 칸은 기록하지 않음');
          assert.match(await dialog.locator('.wf-status').innerText(), /다시 읽어 봐요/);
          if (i === 0) await shot(name + '-2-틀린뒤.jpg');
          // 한 번 더 틀린 칸을 눌러도 금빛은 같은 한 칸
          await choice(id, wrong(right)).tap();
          await p.waitForTimeout(200);
          assert.deepEqual(await golds(), [right === 'water' ? WATER : FOOD], name + ': ' + id + ' 다시 틀려도 금빛 한 칸');
        }
        await choice(id, right).tap();
        await p.waitForTimeout(200);
        assert.equal((await sorted())[id], right, name + ': ' + id + ' 맞는 칸으로 놓음');
        result.cards.push(id + (missFirst[id] ? '(틀린 뒤 금빛)' : '(바로)'));
      }
      await dialog.locator('#road-reward').waitFor();
      assert.equal(await dialog.getByRole('button', {name:'시내산으로 떠나기', exact:true}).isVisible(), true);
      assert.deepEqual(await sorted(), KIND, name + ': 다섯 장 모두 맞게 놓음');
      // 고침 51: 다 놓으면 나가는 단추 하나만 금빛, 화면 안
      assert.deepEqual(await golds(), ['시내산으로 떠나기'], name + ': 다 놓은 뒤 나가는 단추만 금빛');
      assert.equal(await inView(dialog.getByRole('button', {name:'시내산으로 떠나기', exact:true})), true, name + ': 나가는 단추가 화면 안');
      assert.equal(await inDialog(leave), true, name + ': 나가는 단추가 창 안에 보임');
      await shot(name + '-3-다놓음.jpg');
    }
    // 고침 86: 다 놓은 창을 닫았다 다시 열어도 나가는 단추가 창 안에 보인다 (금빛은 8~10세만, 그대로)
    await dialog.getByRole('button', {name:'닫기', exact:true}).tap();
    await dialog.waitFor({state:'detached'});
    await p.getByRole('button', {name:age ? '광야 기록 견주기' : '광야 기록 비교하기', exact:true}).tap();
    await dialog.waitFor();
    await leave.waitFor();
    await p.waitForTimeout(200);
    assert.equal(await inDialog(leave), true, name + ': 다시 연 창에서도 시내산으로 떠나기가 보임 (고침 86)');
    assert.deepEqual(await golds(), age ? [] : ['시내산으로 떠나기'], name + ': 다시 연 창의 금빛');
    if (plan.shots) await shot(name + '-4-다시열기.jpg');
    result.reopen = '다시 연 창에서 나가는 단추 보임';
    assert.deepEqual(errors, [], name + ': page errors');
    return result;
  } catch (e) {
    await p.screenshot({path:path.join(out, name + '-실패.jpg'), quality:80}).catch(() => {});
    throw e;
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세-390', age:0, size:{width:390, height:844}, shots:true},
      {name:'8~10세-320', age:0, size:{width:320, height:568}, shots:true},
      {name:'11~13세-390', age:1, size:{width:390, height:844}, shots:true},
      {name:'14~19세-390', age:2, size:{width:390, height:844}},
    ];
    const results = [];
    for (const plan of plans) results.push(await play(browser, origin, plan));
    for (const r of results) console.log(r.name + ': ' + (r.cards ? r.cards.join(' → ') : r.wrong) + ' · ' + r.reopen);
    console.log('르비딤 광야 기록 비교하기 8~10세 틀린 뒤 맞는 칸만 금빛, 다 놓은 그때·다시 연 창에서 시내산으로 떠나기가 보임 (고침 86) · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
