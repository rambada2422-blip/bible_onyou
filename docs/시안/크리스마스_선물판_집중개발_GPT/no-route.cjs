// No route, cart coordinates, solver or saved state informs the choices.
// Use visible button colours on the young cart board and count only the end result.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [url,output] = process.argv.slice(2);
(async()=>{
  const browser = await chromium.launch({args:['--disable-webgl']});
  const actions=[];
  try {
    const p = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.goto(url+'/index.html');
    await p.locator('#title-main').tap();await p.locator('.tier').first().tap();await p.locator('.char').first().tap();
    await button('출발 준비 완료').tap();await p.locator('#hub-goshen').tap();
    await p.waitForFunction(()=>/3D|수첩/.test(document.querySelector('#rd-toast')?.textContent) && !document.querySelector('#village-shell')?.open);
    await p.locator('#rd-help').tap();await button('지도 돌아가기').tap();
    let ignored=false, delivered=false;
    for (let step=0; step<65; step++) {
      const sign = await p.locator('#rd-toast').innerText();
      if (sign.includes('말림터에 도착')) { delivered=true;break; }
      const clay=p.locator('.rd-clay-mold button:enabled');
      if (await clay.count()) {
        actions.push('press visible clay');await clay.last().tap();
        continue;
      }
      if (await p.locator('#rd-dialog[open]').isVisible()) {
        const primary=p.locator('#rd-dialog .rd-opts button:not(.minor)').first();
        actions.push('press highlighted dialog button');await primary.tap();
        continue;
      }
      const gold = await p.locator('.rd-controls button').evaluateAll(buttons=>{
        const b=buttons.find(b=>b.getClientRects().length && !b.disabled && getComputedStyle(b).backgroundColor==='rgb(236, 199, 131)');
        return b && (b.id ? '#'+b.id : '[data-go="'+b.dataset.go+'"]');
      });
      assert(gold,'no visible action cue at step '+step);
      if (!ignored && gold==='#rd-hint') {
        ignored=true;
        const before=await p.locator('#rd-world').getAttribute('data-cart');
        for (let i=0;i<3;i++) await p.locator('#rd-act').tap();
        assert.equal(await p.locator('#rd-world').getAttribute('data-cart'),before);
        actions.push('ignore help, repeat blocked action three times');
      }
      actions.push(gold);await p.locator(gold).tap();
    }
    assert(delivered && ignored);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s.delivered),true);
    assert.deepEqual(errors,[]);
    console.log('Ignored the hint and tapped the blocked action three times; followed visible cues to delivery:',actions.length,'decisions · no errors');
  } finally {fs.writeFileSync(output,JSON.stringify(actions,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
