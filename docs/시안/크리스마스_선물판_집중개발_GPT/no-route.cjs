// No route, cart coordinates, solver or saved state informs the choices.
// Use visible button colours on the young cart board and count only the end result.
const {chromium, firefox} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [url,output,engine='chromium'] = process.argv.slice(2);
(async()=>{
  assert(['chromium','firefox'].includes(engine),'Expected chromium or firefox');
  const browser = engine==='firefox'
    ? await firefox.launch({firefoxUserPrefs:{'webgl.disabled':true}})
    : await chromium.launch({args:['--disable-webgl']});
  const actions=[];
  try {
    const p = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(45000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.goto(url+'/index.html');
    assert.deepEqual(await p.evaluate(()=>['webgl','webgl2'].map(k=>!!document.createElement('canvas').getContext(k))),[false,false]);
    await p.locator('#title-main').tap();await p.locator('.tier').first().tap();await p.locator('.char').first().tap();
    await button('출발 준비 완료').tap();await p.locator('#hub-goshen').tap();
    await p.waitForFunction(()=>/3D|수첩/.test(document.querySelector('#rd-toast')?.textContent) && !document.querySelector('#village-shell')?.open);
    await p.locator('#rd-help').tap();await button('지도 돌아가기').tap();
    const cartState=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s);
    const paintedCart=()=>p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return document.querySelector('#rd-world').getAttribute('data-cart');
    });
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
        const before=await cartState();
        const pixels=await paintedCart();
        for (let i=0;i<3;i++) await p.locator('#rd-act').tap();
        assert.deepEqual(await cartState(),before);
        assert.equal(await paintedCart(),pixels);
        actions.push('ignore help, repeat blocked action three times');
      }
      actions.push(gold);await p.locator(gold).tap();
    }
    assert(delivered && ignored);
    const before=await cartState();
    assert.equal(before.delivered,true);
    await p.screenshot({path:output.replace(/\.json$/i,'.jpg'),type:'jpeg',quality:85});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.locator('#rd-act').waitFor();
    assert.deepEqual(await cartState(),before);
    assert.deepEqual(errors,[]);
    console.log(engine, actions.length, 'decisions: recovery after ignored hint, clay and delivery; same saved cart after reload · no errors');
  } finally {fs.writeFileSync(output,JSON.stringify(actions,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
