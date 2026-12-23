// Compare the pixels' source in the actual title, selected profile and map against the committed model renders.
const fs = require('node:fs/promises'), path = require('node:path'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const { chromium } = require('playwright');
const {gameOrigin} = require('../game-server');
const root = path.resolve(__dirname,'../../..');
const [out = 'dist/check/first-companions', candidate] = process.argv.slice(2);
const ids = ['choeon','hyu','onwoo'], names = ['최온','휴','온우'];
async function actual(img) {
  return img.evaluate(async el=>{
    await el.decode();
    if(!el.naturalWidth || !el.getBoundingClientRect().width)throw Error('초상을 볼 수 없음');
    let response=await fetch(el.currentSrc);
    if (response.headers.get('content-type')?.includes('svg')) {
      const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
      const href=svg.querySelector('image')?.getAttribute('href');
      if(!href)throw Error('이전 벡터 초상이 보임');
      response=await fetch(href);
    }
    const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
    return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  });
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const expected={};
  for(const id of ids)for(const kind of ['avatar','full','walk']){
    const bytes=await fs.readFile(path.join(root,'web/assets/char/nile-1213',id+'-'+kind+'.webp'));
    expected[id+'-'+kind]=createHash('sha256').update(bytes).digest('hex');
  }
  const browser=await chromium.launch({args:['--disable-webgl']});
  try{
    const url=candidate||await gameOrigin(browser), rows=[];
    for(const [i,id] of ids.entries()){
      const context=await browser.newContext({viewport:{width:[320,390,412][i],height:[568,844,915][i]},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      try{
        const p=await context.newPage(),button=name=>p.getByRole('button',{name,exact:true});
        // Inspect the sprite actually painted into the board, including the WebGL-off route.
        await p.addInitScript(()=>{
          const draw=CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
            const result=draw.call(this,source,...args);
            if(this.canvas.id==='rd-world' && source instanceof HTMLImageElement &&
               source.naturalWidth===480 && source.naturalHeight===384 && args.length===8)
              window.boardActor={src:source.currentSrc,col:args[0]/96,row:args[1]/96};
            return result;
          };
        });
        await p.goto(url+'/index.html');
        const title=button(names[i]+' 선택 화면 열기');
        assert.equal(await actual(title.locator('img')),expected[id+'-full']);
        await title.tap();await p.locator('.tier').first().tap();
        const choice=p.locator('.char').nth(i);
        assert.equal(await actual(choice.locator('img')),expected[id+'-full']);
        await choice.tap();await button('출발 준비 완료').tap();
        assert.equal(await actual(p.locator('.hub-head img.avatar')),expected[id+'-avatar']);
        for(const emotion of ['neutral','surprised','smile']){
          // Render with the game's expression helper and inspect the resulting painted image.
          await p.evaluate(([who,feeling])=>{const el=BO.wildFeel.portrait(who,feeling);el.id='portrait-test';document.body.append(el);},[id,emotion]);
          assert.equal(await actual(p.locator('#portrait-test')),expected[id+'-avatar']);
          await p.evaluate(()=>document.getElementById('portrait-test').remove());
        }
        await p.locator('[data-place=egypt]').tap();const speaker=p.locator('.by-crew img');
        await speaker.waitFor();assert.equal(await actual(speaker),expected['choeon-avatar']);
        await p.screenshot({path:path.join(out,id+'-egypt.jpg'),quality:83});
        await p.goto(url+'/index.html');await p.locator('#title-main').tap();
        if(!await p.locator('#hub-goshen').count()){
          await p.goto(url+'/index.html#home');
        }
        assert.equal(await actual(p.locator('.hub-head img.avatar')),expected[id+'-avatar']);
        await p.locator('#hub-goshen').tap();await p.locator('#village-shell').waitFor({state:'hidden'});
        const face=p.locator('.rd-friend-face');await face.waitFor();
        assert.equal(await actual(face),expected[id+'-avatar']);
        await p.waitForFunction(()=>window.boardActor);
        const spriteHash=await p.evaluate(async()=>{
          const response=await fetch(window.boardActor.src);
          return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
        });
        assert.equal(spriteHash,expected[id+'-walk']);
        await p.screenshot({path:path.join(out,id+'-map.jpg'),quality:83});
        await p.reload();await face.waitFor();assert.equal(await actual(face),expected[id+'-avatar']);
        rows.push({id,width:p.viewportSize().width,title:expected[id+'-full'],companion:expected[id+'-avatar'],firstSpeaker:'choeon',walk:spriteHash,restored:true});
      }finally{await context.close();}
    }
    await fs.writeFile(path.join(out,'identities.json'),JSON.stringify(rows,null,2));
    console.log('세 친구의 전신·초상 원본, EX-00 화자, 세 표정, WebGL 실패와 재접속 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
