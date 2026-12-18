// Verify the identity of the tile actually painted after the notebook reaches the Nile.
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {paperVillage} = require('../크리스마스_최종품질검증_GPT/native-photo-path.cjs');
const [origin, out] = process.argv.slice(2);
const root = path.resolve(__dirname,'../../..');

async function run() {
  const browser = await chromium.launch({args:['--disable-webgl']});
  try {
    await fs.mkdir(out,{recursive:true});
    const rows = [];
    for (const [i,id] of ['choeon','hyu','onwoo'].entries()) {
      const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      try {
        await ctx.addInitScript(() => {
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(image,...args) {
            const result = draw.call(this,image,...args);
            if (this.canvas.id==='rd-world' && image instanceof HTMLImageElement &&
                image.naturalWidth===480 && image.naturalHeight===384 && args.length===8) {
              window.trioBoardSheet = image.currentSrc;
            }
            return result;
          };
        });
        const p = await ctx.newPage();
        await p.goto(origin+'/index.html');
        await p.locator('#title-main').tap();
        await p.locator('.tier').first().tap();
        await p.locator('.char').nth(i).tap();
        await p.getByRole('button',{name:'출발 준비 완료'}).tap();
        await p.locator('#hub-goshen').tap();
        await paperVillage(p);
        await p.reload();
        await p.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();
        await p.locator('[data-go=e]').tap();
        const found = await p.waitForFunction(() => !!window.trioBoardSheet,null,{timeout:3500}).then(()=>true).catch(()=>false);
        const expected = createHash('sha256').update(await fs.readFile(path.join(root,'web/assets/char/nile-1213',id+'-walk.webp'))).digest('hex');
        const actual = found ? await p.evaluate(async () => {
          const buffer = await (await fetch(window.trioBoardSheet)).arrayBuffer();
          const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
          return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('');
        }) : null;
        await p.screenshot({path:path.join(out,id+'-reeds.jpg'),quality:88});
        rows.push({id,expected,actual,match:actual===expected});
      } finally { await ctx.close(); }
    }
    await fs.writeFile(path.join(out,'reeds.json'),JSON.stringify(rows,null,2));
    assert(rows.every(row=>row.match),'재접속한 강둑에서 수첩의 친구와 이동 그림이 일치해야 합니다.');
    console.log('고센→강둑 재접속 후 실제 이동 그림 3명 일치 · no errors');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
