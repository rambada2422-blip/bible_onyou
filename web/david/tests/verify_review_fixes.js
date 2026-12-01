#!/usr/bin/env node
/**
 * 다윗 새 글 확인(docs/인계/다윗_새글확인_Claude.md) 수정 회귀 검사
 * 실행: node web/david/tests/verify_review_fixes.js [dist/david.html 절대경로] [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'dist', 'david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function main() {
  assert(fs.existsSync(htmlArg), '오프라인 번들이 없습니다: ' + htmlArg);
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  const fileUrl = pathToFileURL(htmlArg).href;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload({ waitUntil: 'domcontentloaded' });

  // 1) data.js 내 pastorNote는 자료에 보존되어 있어야 함
  const dataCheck = await page.evaluate(() => {
    const scenes = window.BO_DAVID.data.scenes;
    return scenes.map((s) => ({
      id: s.id,
      teamNote: s.teamNote,
      guardianNote: s.guardianNote || null,
      hasPastorNote: !!s.pastorNote
    }));
  });
  const byId = Object.fromEntries(dataCheck.map((s) => [s.id, s]));
  for (const id of ['D02', 'D03', 'D04', 'D06', 'D08']) {
    assert(byId[id].hasPastorNote, id + ' pastorNote가 자료에 남아 있어야 합니다.');
  }
  assert.strictEqual(byId.D03.guardianNote, null, 'D03에는 부모·교사 안내 글이 없어야 합니다.');

  // 2) 부모·교사 안내 화면 검증 (360x640, 진행 전 + 일부 진행 후)
  await page.click('[data-action="guardian-guide"]');
  await page.waitForSelector('[data-guardian-summary="true"]');

  const guardianText = await page.evaluate(() => document.body.innerText);
  const forbiddenInGuardian = [
    '공통 규칙서',
    '목회자 감수',
    '부모·교사 참고:',
    '놀이 5',
    't1',
    't2',
    't3',
    'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09',
    '참수',
    '연령 적합성',
    '웃사 사건과 하나님의 거룩하심',
    '피와 같다는 비유'
  ];
  for (const bad of forbiddenInGuardian) {
    assert(!guardianText.includes(bad), '부모·교사 화면에 내부 표시가 남아 있습니다: ' + bad);
  }

  const expectedGuardianNotes = {
    D02: '17장 46-51절에는 싸움의 끝이 나옵니다. 아이와 함께 읽어 주세요. 게임은 시냇가에서 돌 다섯을 고르는 데까지만 다룹니다.',
    D04: '24장 4-7절에서 다윗이 사울을 해치지 않은 까닭을 함께 읽어 보세요.',
    D06: '6장 6-7절 (웃사의 일)은 게임에서 다루지 않습니다. 12절부터 읽습니다.',
    D08: '23장 17절에서 다윗이 물을 마시지 않은 까닭을 함께 읽어 보세요.'
  };
  for (const [id, expected] of Object.entries(expectedGuardianNotes)) {
    const txt = await page.locator(`[data-guardian-scene="${id}"]`).innerText();
    assert(txt.includes(expected), `${id} 부모·교사 안내 문구가 일치하지 않습니다: ${txt}`);
  }
  const d03FactCount = await page.locator('[data-guardian-scene="D03"] .journal-fact').count();
  assert.strictEqual(d03FactCount, 0, 'D03 부모·교사 화면에는 안내 문구가 없어야 합니다.');

  const guardianOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(guardianOverflow <= 1, '부모·교사 화면 가로 넘침: ' + guardianOverflow);
  if (shotDir) {
    await page.screenshot({ path: path.join(shotDir, '새글수정_부모교사.png'), fullPage: false });
  }

  // 3) D01~D09 각 장면 teamNote, 글씨 크기, 내용 검증
  for (const id of ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09']) {
    await page.evaluate((sceneId) => {
      const key = window.BO_DAVID.debug.storageKey;
      const st = window.BO_DAVID.debug.state();
      st.view = 'scene';
      st.sceneId = sceneId;
      st.step = 'ask';
      st.ageTier = 't1';
      localStorage.setItem(key, JSON.stringify(st));
    }, id);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const note = page.locator(`[data-team-note="${id}"]`);
    const text = await note.innerText();
    const fontSize = await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    assert(text.includes('『탐험대 이야기』'), id + ' teamNote에 탐험대 이야기 표시가 필요합니다.');
    assert(!text.includes(' · '), id + ' 8~10세 teamNote는 한 사람 한 문장으로 줄여야 합니다: ' + text);
    assert(fontSize >= 15, `${id} teamNote 글씨 크기가 15px 미만입니다: ${fontSize}px`);

    if (id === 'D02') {
      assert(!text.includes('매끄러운 돌') && !text.includes('다섯'), 'D02 teamNote가 답을 먼저 말합니다: ' + text);
    }
    if (id === 'D04') {
      assert(text.includes('다윗이 손에 든 옷자락을 보여 주고 있어.'), 'D04 teamNote 불일치: ' + text);
    }
    if (id === 'D06') {
      assert(text.includes('궤가 다윗 성으로 올라오고 있어!'), 'D06 teamNote 불일치: ' + text);
      assert(!text.includes('청색'), 'D06 teamNote에 청색 덮개 언급이 남았습니다: ' + text);
      const artNote = await page.locator('.subnote').first().innerText();
      assert(artNote.includes('민수기 4:5–6'), 'D06 그림 아래 artNote는 유지되어야 합니다.');
      // D06 수첩 1면 확인
      const arkPageBtn = page.locator('[data-d06-page="ark"]');
      if (await arkPageBtn.count()) {
        await arkPageBtn.click();
        const arkFact = await page.locator('[data-d06-board]').innerText();
        assert(!arkFact.includes('청색 천으로 덮인 하나님의 궤를'), 'D06 수첩 fact에 청색 천 표현이 남았습니다.');
      }
      if (shotDir) {
        await page.screenshot({ path: path.join(shotDir, '새글수정_D06.png'), fullPage: false });
      }
    }
    if (id === 'D08') {
      assert(text.includes('세 사람이 무언가를 들고 왔어!'), 'D08 teamNote 불일치: ' + text);
      assert(!text.includes('우물물'), 'D08 teamNote가 답을 먼저 말합니다: ' + text);
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 1, `${id} 화면 가로 넘침: ${overflow}`);
  }

  // 4) 진행 기록(완료·우회·telemetry)이 있을 때도 부모·교사 화면에 내부 표시가 나오지 않는지 확인
  await page.evaluate(() => {
    const key = window.BO_DAVID.debug.storageKey;
    const st = window.BO_DAVID.debug.state();
    st.view = 'guardian';
    st.journal = {
      D01: { ref: '삼상 16:11–13', clueIcon: 'horn' },
      D02: { ref: '삼상 17:38–40, 45', clueIcon: 'stone' }
    };
    st.detoursVisited = ['D01:jonathan-robe'];
    st.telemetry = { firstAction: 'D02:stone:1', replayCount: 2 };
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const guardianAfterText = await page.evaluate(() => document.body.innerText);
  for (const bad of ['D01', 'D02', 'D02:stone:1', 'jonathan-robe', '놀이 5', '공통 규칙서', 't1']) {
    assert(!guardianAfterText.includes(bad), '진행 후 부모·교사 화면에 내부 표시가 남았습니다: ' + bad);
  }
  assert(guardianAfterText.includes('양을 치던 다윗 (삼상 16:11–13)'), '찾은 구절에 장면 제목과 장절이 보여야 합니다.');
  assert(guardianAfterText.includes('다시 놀기 횟수: 2회'), '다시 놀기 횟수가 보여야 합니다.');

  // 5) 320x568 작은 화면에서 부모·교사 화면 가로 넘침 확인
  await page.setViewportSize({ width: 320, height: 568 });
  const smallOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(smallOverflow <= 1, '320x568 부모·교사 화면 가로 넘침: ' + smallOverflow);

  assert.strictEqual(errors.length, 0, '페이지 오류 발생: ' + errors.join('; '));
  await browser.close();
  console.log('VERIFY_REVIEW_FIXES_ALL_PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
