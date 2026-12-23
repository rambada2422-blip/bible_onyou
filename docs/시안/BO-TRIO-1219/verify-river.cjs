// Keep the selected companion and the NPC leading the first plague distinct.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const {observeActors}=require('./verify-field.cjs');
const [origin,out]=process.argv.slice(2);

async function run(){
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await p.addInitScript(observeActors);
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.goto(origin+'/index.html');await button('온우 선택 화면 열기').tap();
    await p.locator('.tier').first().tap();await button('출발 준비 완료').tap();
    await p.locator('#campaign-open').tap();await p.locator('#campaign-continue').tap();
    await p.waitForURL(/goshen\.html\?mission=riverbank/);
    await p.waitForFunction(()=>window.fieldActors && Object.keys(fieldActors).length===3);
    await p.locator('#gs-stick').waitFor();
    const actual=await p.evaluate(()=>({
      selected:OnyouCampaign.selectedFriend().id,
      saved:JSON.parse(localStorage.getItem('bo_demo_v1')).char,
      leader:document.querySelector('#gs-actor').textContent,
      party:Object.entries(fieldActors).map(([id,{group}])=>{
        const faces=[];
        group.traverse(mesh=>{if(mesh.material?.name?.startsWith('trio-face-'))faces.push(mesh.material.name);});
        return {id,scene:group.parent?.isScene,visible:group.visible,faces};
      })
    }));
    assert.equal(actual.selected,'onwoo');assert.equal(actual.saved,'onwoo');assert.match(actual.leader,/휴/);
    assert.deepEqual(actual.party.map(v=>v.id),['hyu','choeon','onwoo']);
    assert(actual.party.every(v=>v.visible && v.scene && v.faces.some(f=>f.startsWith('trio-face-'+v.id+'-'))));
    await p.screenshot({path:path.join(out,'river.jpg'),quality:88});
    await fs.writeFile(path.join(out,'river.json'),JSON.stringify(actual,null,2));
    console.log('첫째 재앙 실제 장면에서 온우 선택·휴 선두·3명 새 얼굴 유지 · no errors');
  } finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
