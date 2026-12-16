'use strict';
// 보조 회귀. 앞 두 칸만 뒤집었던 실제 기록을 재현한 뒤 나머지 네 칸이 보존되는지 확인한다.
// node tools/test/third/order-place.js http://127.0.0.1:.../bible_onyou/ 증거폴더 [journal|touch|keys|3d|before]
const {chromium} = require('playwright');
const fs = require('node:fs/promises'), path = require('node:path');
const assert = require('node:assert/strict');
const [site, out, ...filter] = process.argv.slice(2);
const only = name => !filter.length || filter.includes(name);
const before = filter.includes('before');
const key = 'bo_demo_v1';
const text = '세 친구가 만든 벽돌을 함께 세어 봤어요.';
const errors = [];
async function session(browser, label, width, height, three=false) {
  const desktop = width > 1000;
  const page = await browser.newPage({viewport:{width,height},hasTouch:!desktop,isMobile:!desktop,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const shot = name => page.screenshot({path:path.join(out,label+'-'+name+'.jpg'),quality:85});
  const button = name => page.getByRole('button',{name,exact:true});
  const act = what => desktop ? what.press('Enter') : what.tap();
  const url = site + (three?'preview3d.html':'preview.html');
  await page.goto(url);
  return {page,act,shot,button,url};
}
async function journal(browser) {
  for (const [n,code] of ['t1','t2','t3'].entries()) {
    const {page:p,act,shot,button,url} = await session(browser,'journal-'+code,360,740);
    await act(button('탐험 시작'));
    await act(p.locator('.tier').nth(n)); await act(button('출발 준비 완료'));
    await act(p.locator('.pillbtn').filter({hasText:'일지'}));
    await p.locator('.journal-cards').waitFor();
    const empty = await p.locator('.page-body').innerText();
    assert.equal(/14~19세 단계에서/.test(empty), code==='t3'||(before&&code==='t2'));
    assert.equal(await p.locator('.notes').count(),code==='t3'||(before&&code==='t2')?1:0);
    await shot('빈일지');
    // 이전 나이가 직접 쓴 기록이 남아 있는 보조 저장 사본. 다시 시작해도 기록을 바꾸지 않는다.
    await p.evaluate(({key,text})=>{
      const state=JSON.parse(localStorage.getItem(key));
      state.notes={'EX-00':text};
      localStorage.setItem(key,JSON.stringify(state));
    },{key,text});
    await p.goto('about:blank'); await p.goto(url+'#home');
    await act(p.locator('.pillbtn').filter({hasText:'일지'}));
    await p.locator('.notes').waitFor();
    assert((await p.locator('.notes').innerText()).includes(text));
    assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).notes['EX-00'],key),text);
    await shot('쓴기록');
    console.log(code,'빈 일지의 14~19세 글쓰기 안내',/14~19세 단계에서/.test(empty),'이전 글 보존');
    await p.close();
  }
}
async function order(browser,mode,w,h) {
  const is3d=mode==='3d';
  const {page:p,act,shot,button} = await session(browser,mode,w,h,is3d);
  await p.evaluate(({is3d,key})=>{
    const state=is3d?{stage:'gates',tier:'t2',ch:'hyu',route:'EX-01',parts:3,dex:{},clues:{},muted:true}
      :{v:1,tier:'t2',char:'hyu',routed:true,cards:[],done:{},notes:{},journey:{id:'EX-01',tier:'t2',step:'gate-0'}};
    localStorage.setItem(is3d?'bo3d.save.v1':key,JSON.stringify(state));
  },{is3d,key});
  await p.reload();await act(button('이어서 탐험하기'));
  const rows = p.locator('.opt');
  const pick = re => rows.filter({hasText:re});
  const initial = [/불이 붙었으나/,/양 떼를 치다가/,/모세를 부르셨다/,/신을 벗으라는/,/얼굴을 가렸다/,/보내겠다는/];
  const orderNow = async () => Promise.all(initial.map(re=>pick(re).locator('.num').innerText()));
  for (const item of initial) await act(pick(item));
  await p.locator('.note.look').waitFor();
  const next=button('다음 관문');
  assert(await next.isDisabled());
  assert.deepEqual(await orderNow(),['1','2','3','4','5','6']);
  await shot('01-첫두장');
  await act(pick(initial[1]));
  const slots=p.locator('.order-places button');
  assert.deepEqual(await orderNow(),['1','','2','3','4','5']);
  if(before) {
    assert.equal(await slots.count(),0); await act(pick(initial[1]));
    assert.deepEqual(await orderNow(),['1','6','2','3','4','5']);
    await shot('02-맨끝');
    console.log(mode,'기존 첫 두 칸 뒤바뀜',await orderNow());
  } else {
    assert.equal(await slots.count(),6);
    const boxes=await slots.evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height,r.left,r.right,r.top];}));
    assert(boxes.every(([width,height,l,r])=>width>=44&&height>=44&&l>=0&&r<=w+1));
    if(w<=400){
      assert.equal(boxes.filter(b=>b[4]===boxes[0][4]).length,3);
      assert.equal(boxes.filter(b=>b[4]===boxes[5][4]).length,3);
    }
    await shot('02-번호');
    if(mode==='keys'){
      await p.keyboard.press('Tab');
      assert(await slots.first().evaluate(e=>e===document.activeElement));
      await p.keyboard.press('Enter');
    } else await act(slots.first());
    await p.locator('.note.good').waitFor();
    assert.deepEqual(await orderNow(),['2','1','3','4','5','6']);
    assert.equal(await slots.count(),0);assert(!(await next.isDisabled()));
    await shot('03-고침');
    console.log(mode,'한 장을 빼고 첫 자리로 옮김',await orderNow(),'남은 네 칸 보존',Math.min(...boxes.map(b=>Math.min(b[0],b[1]))));
    await act(next); await p.getByRole('button',{name:'찾아서 읽었어요'}).waitFor();
  }
  await p.close();
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    if(only('journal'))await journal(browser);
    if(only('touch'))await order(browser,'touch',320,568);
    if(only('keys'))await order(browser,'keys',1366,768);
    if(only('3d'))await order(browser,'3d',390,844);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e,errors);process.exitCode=1;});
