/* 예전 판이 실제로 남긴 원정 저장(onyou.exodus.road.v1)을 만든다 (최종판 P2, 12-16).
 * 쓰는 법: git worktree add --detach <폴더> <커밋> 으로 예전 판을 꺼낸 뒤
 *   node tools/test/stress/make-old-road-saves.js <커밋> <예전 판 폴더> [저장할 json]
 * 예전 판의 web/expedition.html을 그대로(묶지 않고) 열어 그 판의 화면을 누른다.
 *   kiln-loaded: 수레를 작업대에 대고 흙을 다져 벽돌을 실은 뒤 한 걸음 (되돌리기 기록 포함)
 *   reeds-flag:  배달 → 여분 물병 → 갈대밭에서 상자 자리를 기록한 뒤
 * 결과는 tools/test/fixtures/road-saves-old.json에 커밋별로 더한다. 시험(save-protect.js)은 이 원문만 읽는다. */
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const [commit, dir, outFile = path.resolve(__dirname, '../fixtures/road-saves-old.json')] = process.argv.slice(2);
if (!commit || !dir) throw Error('쓰는 법: node make-old-road-saves.js <커밋> <예전 판 폴더>');
(async () => {
  const browser = await chromium.launch();
  const result = {};
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, offline: true, reducedMotion: 'reduce' });
    context.setDefaultTimeout(6000);
    const p = await context.newPage();
    await p.goto(pathToFileURL(path.join(dir, 'web/expedition.html')).href + '#road');
    await p.locator('#rd-act').waitFor();
    const raw = () => p.evaluate(() => localStorage.getItem('onyou.exodus.road.v1'));
    const st = async () => JSON.parse(await raw());
    const click = async (name) => {
      const d = p.locator('#rd-dialog');
      return ((await d.isVisible()) ? d : p).getByRole('button', { name, exact: true }).click();
    };
    const act = () => p.locator('#rd-act').click();
    const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
    const walk = async (str) => { for (const d of str) { await p.keyboard.press(keyDir[d]); await p.waitForTimeout(40); } };
    await walk('e');
    await act();
    await p.getByRole('button', { name: '다지기 시작', exact: true }).press('Space', { delay: 220 });
    await p.locator('#rd-dialog').getByText(/차지 않았다/).waitFor();
    await click('손으로 고르게 누르기');
    for (let j = 0; j < 3; j++) await click('흙을 한 겹 누르기');
    if (!(await st()).s.loaded) throw Error('벽돌을 싣지 못함');
    await walk('e');
    result['kiln-loaded'] = await raw();
    await walk('senwnee');
    if (!(await st()).s.delivered) throw Error('배달하지 못함');
    await act();
    await click('여분 물병');
    await click('다음 현장으로');
    const rows = await p.evaluate(() => roadMaps[1].rows);
    const ty = rows.findIndex((row) => row.includes('J')), tx = rows[ty].indexOf('J');
    const q = [[(await st()).s.x, (await st()).s.y, '']], seen = new Set();
    let route = null;
    for (let i = 0; i < q.length && route === null; i++) {
      const [x, y, r] = q[i];
      if (Math.abs(x - tx) + Math.abs(y - ty) <= 0) route = r;
      for (const [d, dx, dy] of [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]]) {
        const a = x + dx, b = y + dy, k = a + ',' + b;
        if (seen.has(k) || '#P^~Br'.includes(rows[b]?.[a] ?? '#')) continue;
        seen.add(k);
        q.push([a, b, r + d]);
      }
    }
    if (route === null) throw Error('갈대밭 J에 닿지 못함');
    await walk(route);
    await act();
    if (!(await st()).s.flags.J) throw Error('J를 기록하지 못함');
    result['reeds-flag'] = await raw();
  } finally {
    await browser.close();
  }
  const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
  all[commit] = result;
  fs.writeFileSync(outFile, JSON.stringify(all, null, 1) + '\n');
  console.log(commit, Object.keys(result).join(', '), '→', outFile);
})().catch((e) => { console.error(e); process.exitCode = 1; });
