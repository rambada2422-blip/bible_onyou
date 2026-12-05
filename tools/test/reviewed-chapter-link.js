// 정식 본편 도메인으로 나가는 탐색만 검사한다. 외부 접속 없이 검사 후 원래 수첩으로 돌아간다.
const assert = require('node:assert/strict');

module.exports = async function checkReviewedLink(page, label, chapter, tier, muted) {
  const origin = 'https://bible-onyou-nile-quay.taupemast4.chatgpt.site';
  const match = origin + '/**';
  const source = page.url();
  const receive = route => route.fulfill({contentType:'text/html', body:'<!doctype html><title>QA</title>'});
  await page.route(match, receive);
  try {
    await page.getByRole('button', {name:label, exact:true}).tap();
    await page.waitForURL(match);
    const target = new URL(page.url());
    assert.equal(target.pathname, '/');
    assert.equal(target.hash, '#' + chapter);
    assert.deepEqual(Object.fromEntries(target.searchParams), {tier, sound:muted ? 'off' : 'on'});
    await page.goBack();
    await page.waitForURL(source);
  } finally {
    await page.unroute(match, receive);
  }
};
