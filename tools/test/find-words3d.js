// 2차-09: 3D 떨기나무 '글에서 찾기' 도우미. 지켜보기 창(.panel3)이나 샤론과 돌아보기(.overlay3)에
// 찾을 말이 남아 있으면 모두 누르고, 찾은 뒤의 화면 (찾을 말이 없는 화면)이 나올 때까지 기다린다.
// 지나간 찾기 화면 수를 돌려준다 (없으면 0).
async function passFind3d(page) {
  const live = page.locator(':is(.panel3:not([hidden]), .overlay3:not([hidden])) .findtext');
  let passed = 0;
  for (let guard = 0; guard < 10 && await live.count(); guard++) {
    const left = live.locator('.find-word:not(.found)');
    if (await left.count()) { await left.first().click(); continue; }
    await live.first().waitFor({ state: 'detached' });
    passed++;
  }
  return passed;
}

module.exports = { passFind3d };
