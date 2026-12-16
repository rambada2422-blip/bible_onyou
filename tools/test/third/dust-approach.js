// node tools/test/third/dust-approach.js [출력 폴더] [단일 HTML] [3d|map]
// 느린 3D의 마지막 이동과, 360×740 실제 새 게임에서 관찰 단추를 한 번씩 누르는 경로.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests}=require('../game-server');
const {dust}=require('../campaign/scenes');
const mode=process.argv[4]||'3d';
const out=path.resolve(process.argv[2]||'dist/check/third-dust-'+mode);
const file=path.resolve(process.argv[3]||'dist/river-quay.html');
assert(['3d','map'].includes(mode));

async function slowFrames(page){
  const sample=await page.evaluate(()=>{
    const step=BO.quayControls.approachStep;
    const start={x:4.72,z:-.50},goal={x:5.2,z:-1.4};
    // 관찰이 열리지 않은 실행의 마지막 스틱 방향과 세기. 당시 남은 열 프레임을 최대 dt로 재생한다.
    function distance(ease){
      const actor={...start},dx=.442,dz=-.834,result=[];
      for(let i=0;i<14;i++){
        const d=step('3d',6,actor,goal,dx,dz,3.8*.12,ease);
        actor.x+=dx*d;actor.z=Math.max(-3,actor.z+dz*d);
        result.push(Math.hypot(actor.x-goal.x,actor.z-goal.z));
      }
      return result;
    }
    const slow=3.8*.12,actor={x:-.5,z:0},target={x:0,z:0};
    const plain=[
      step('3d',null,actor,target,1,0,slow,true),step('map',0,actor,target,1,0,slow,true),
      step('3d',0,actor,undefined,1,0,slow,true),step('3d',0,actor,{x:2,z:0},1,0,slow,true),
      step('3d',0,actor,{x:0,z:1},1,0,slow,true),step('3d',0,actor,target,-1,0,slow,true),
      step('3d',0,actor,target,0,1,slow,true),step('3d',0,target,target,1,0,slow,true)
    ];
    const walk=[120,60,30,20,15,10,5].map(fps=>{
      const stride=3.8*Math.min(.12,1/fps);
      const travel=ease=>Array.from({length:101},(_,i)=>i/100*step('3d',0,actor,target,i/100,0,stride,ease));
      let x=-5,count=0;
      while(x<1&&count<500){x+=step('3d',0,{x,z:0},target,1,0,stride,true);count++;}
      return {fps,stride,regular:travel(false),dust:travel(true),x,count};
    });
    return {control:distance(false),guarded:distance(true),plain,slow,walk};
  });
  await fs.writeFile(path.join(out,'걸음.json'),JSON.stringify(sample));
  const {control,guarded}=sample;
  console.log('느린 입력 10프레임 뒤 돌계단까지 거리',control[9],guarded[9]);
  assert(control[9]>1.45,'기존 걸음으로 현상을 재현해야 함');
  assert(guarded[9]<1.45,'스틱을 놓는 순간 원래 관찰 반경 안에 있어야 함');
  assert(guarded[13]>1.45,'계속 밀면 돌계단을 지나갈 수 있어야 함');
  for(const stride of sample.plain)assert.equal(stride,sample.slow);
  for(const {fps,stride,regular,dust,x,count} of sample.walk){
    if(fps>=20)assert.deepEqual(dust,regular);
    if(fps<=15)assert(dust[100]<regular[100]);
    for(let i=1;i<dust.length;i++)assert(dust[i]>dust[i-1]&&dust[i]<=regular[i]);
    const base=Math.ceil(6/stride);
    assert(x>=1&&count>=base&&count<=base+5);
  }
}

async function observe(page){
  await page.locator('#dustOpen').tap();
  const field=page.locator('#dustField');
  await field.waitFor();
  assert.equal(await field.getAttribute('data-renderer'),mode);
  const records=await field.evaluateHandle(el=>{
    const rows=[];
    function record(event){
      const {stage,near,x,z}=el.dataset;
      if(!['worker','stairs'].includes(stage))return;
      const id=event.target.closest('#dustStick,#dustAct')?.id;
      if(!id)return;
      rows.push({type:event.type,id,stage,near,x:+x,z:+z,trusted:event.isTrusted,ms:Math.round(event.timeStamp)});
    }
    for(const type of ['pointerdown','pointerup','pointercancel','click'])el.addEventListener(type,record,true);
    return rows;
  });
  const cdp=await page.context().newCDPSession(page);
  try{
    await dust(page,cdp,2,{lamp:false});
    assert.equal(await field.getAttribute('data-stage'),'family');
    await page.screenshot({path:path.join(out,'가족.jpg'),quality:85});
    const rows=await records.jsonValue();
    const clicks=rows.filter(e=>e.id==='dustAct'&&e.type==='click');
    assert.deepEqual(clicks.map(e=>e.stage),['worker','stairs']);
    for(const click of clicks){
      const events=rows.filter(e=>e.stage===click.stage);
      const release=events.find(e=>e.id==='dustStick'&&e.type==='pointerup');
      assert.equal(release?.near,click.stage);
      assert.equal(click.near,click.stage);
      assert.deepEqual([release.x,release.z],[click.x,click.z]);
      assert.deepEqual(events.filter(e=>e.id==='dustAct').map(e=>e.type),['pointerdown','pointerup','click']);
      assert(events.every(e=>e.trusted));
      console.log(mode,click.stage,'스틱 놓기',release.x,release.z,'한 번 눌러 통과',click.x,click.z);
    }
  }finally{
    await fs.writeFile(path.join(out,'입력.json'),JSON.stringify(await records.jsonValue(),null,2));
    await records.dispose();
  }
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:[mode==='3d'?'--enable-unsafe-swiftshader':'--disable-webgl']});
  try{
    const ctx=await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:1,hasTouch:true,isMobile:true,offline:true});
    const errors=watchOfflineRequests(ctx);
    ctx.on('weberror',e=>errors.push(e.error().message));
    const page=await openOfflineBundle(ctx,file,'?tier=older&sound=off#dust8');
    await slowFrames(page);
    try{await observe(page);}
    catch(e){await page.screenshot({path:path.join(out,'실패.jpg'),quality:85});throw e;}
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
