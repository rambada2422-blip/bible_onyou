'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = function observePublicGame(context, root, output) {
  const base = new URL(root);
  const responses = new Map(), documents = new Set(), failures = [], cancelled = [];
  const match = href => {
    const url = new URL(href);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname);
  };
  context.on('response', response => {
    const href = response.url();
    if (!match(href)) return;
    const req = response.request(), url = new URL(href);
    const key = url.pathname.slice(base.pathname.length);
    if (!responses.has(key)) responses.set(key,new Set());
    responses.get(key).add(response.status());
    if (response.status() >= 400) failures.push({href, status:response.status()});
    if (req.isNavigationRequest()) documents.add(url.href);
  });
  context.on('requestfailed', req => {
    if (!match(req.url())) return;
    const message = req.failure()?.errorText || 'unknown';
    const record = {href:req.url(), type:req.resourceType(), error:message};
    if (message === 'net::ERR_ABORTED') cancelled.push(record);
    else failures.push(record);
  });
  return { async finish() {
    const paths = Object.fromEntries([...responses].map(([name,status]) => [name,[...status].sort()]));
    const report = {familyURL:base.href, documents:[...documents], resourcePaths:paths, failures, cancelled};
    await fs.writeFile(path.join(output,'public-network.json'), JSON.stringify(report,null,2));
    console.log('공개 경로 수',responses.size,'문서 탐색',documents.size,'HTTP 및 전송 오류',failures.length,'브라우저 요청 취소',cancelled.length);
    assert.equal(failures.length,0,JSON.stringify(failures));
    assert.ok(documents.has(base.href),'가족 첫 주소 방문');
    assert.ok([...documents].some(href => new URL(href).pathname.endsWith('/goshen.html')), '고센 실제 공개 문서 방문');
    assert.ok([...documents].some(href => new URL(href).pathname.endsWith('/expedition.html')), '원정 실제 공개 문서 방문');
  }};
};
