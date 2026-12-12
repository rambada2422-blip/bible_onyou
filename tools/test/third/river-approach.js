// node tools/test/third/river-approach.js [출력 폴더] [단일 HTML] [3d|map]
// 첫 검사는 실제 번들의 걸음 함수에 수치를 넣고, 다음 검사는 새 저장에서 키와 스틱으로 직접 걷는다.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/third-approach');
const file=path.resolve(process.argv[3]||'dist/river-quay.html');
const mode=process.argv[4]||'3d';
assert(['3d','map'].includes(mode));

async function checkSteps(page){
  const samples=await page.evaluate(()=>{
    const step=window.BO.quayControls.approachStep;
    const actor={x:-.5,z:0},target={x:0,z:0},long=3.8*.12;
    const unchanged=[
      step('3d',null,actor,target,1,0,long),step('map',0,actor,target,1,0,long),
      step('3d',0,actor,undefined,1,0,long),step('3d',0,actor,target,-1,0,long),
      step('3d',0,actor,target,0,1,long),step('3d',0,actor,target,0,0,long),
      step('3d',0,actor,{x:0,z:1},1,0,long),step('3d',0,actor,{x:2,z:0},1,0,long),
      step('3d',0,target,target,1,0,long),step('3d',0,target,actor,1,0,long)
    ];
    const crossing=[];
    for(const fps of [120,60,30,15,10,5]){
      const stride=3.8*Math.min(.12,1/fps);
      const travel=Array.from({length:101},(_,i)=>i/100*step('3d',0,actor,target,i/100,0,stride));
      let x=-5,n=0;
      while(x<1&&n<500){
        x+=step('3d',0,{x,z:0},target,1,0,stride);
        n++;
      }
      crossing.push({fps,stride,travel,n,plain:Math.ceil(6/stride),x});
    }
    const diagonal=step('3d',7,{x:.3,z:.4},target,-.6,-.8,long);
    return {long,unchanged,crossing,diagonal};
  });
  for(const value of samples.unchanged)assert.equal(value,samples.long);
  assert(samples.diagonal>0&&samples.diagonal<samples.long);
  for(const {fps,stride,travel,n,plain,x} of samples.crossing){
    assert.equal(travel[0],0);
    for(let i=1;i<travel.length;i++){
      assert(travel[i]>travel[i-1]&&travel[i]<=i/100*stride);
      if(fps>=60)assert.equal(travel[i],i/100*stride);
    }
    if(fps<=15)assert(travel[100]<stride);
    if(fps>=60)assert.equal(n,plain);
    assert(x>=1&&n>=plain&&n<=plain+5);
    console.log(fps,'fps · 걷기 계산 · 기본',plain,'조정',n,'중심 접근 1회',travel[100]);
  }
}

async function walk(page){
  await page.locator('#dustOpen').click();
  await page.locator('[data-dust-next]').click();
  const field=page.locator('#dustField');
  assert.equal(await field.getAttribute('data-renderer'),mode);
  const trace=await field.evaluateHandle(el=>{
    const frames=[];
    const observer=new MutationObserver(()=>{
      const {x,z,near,stage}=el.dataset;
      frames.push({t:performance.now(),x:Number(x),z:Number(z),near,stage});
    });
    observer.observe(el,{attributes:true,attributeFilter:['data-x','data-z']});
    return frames;
  });
  const wait=(axis,sign,value)=>page.waitForFunction(([axis,sign,value])=>
    sign*Number(document.querySelector('#dustField').dataset[axis])>=value,[axis,sign,value]);
  async function move(key,axis,sign,value){
    await page.keyboard.down(key);
    try{await wait(axis,sign,value);}finally{await page.keyboard.up(key);}
    console.log(key,await field.evaluate(el=>({...el.dataset})));
  }
  await move('ArrowUp','z',-1,.45);
  await move('ArrowRight','x',1,2);
  await page.screenshot({path:path.join(out,'키보드-통과.jpg'),quality:90});
  await move('a','x',-1,2);
  await page.screenshot({path:path.join(out,'키보드-복귀.jpg'),quality:90});
  const before=await trace.evaluate(list=>list.length);
  const b=await page.locator('#dustStick').boundingBox();
  await page.mouse.move(b.x+b.width*.91,b.y+b.height*.5);
  await page.mouse.down();
  try{await wait('x',1,2);}finally{await page.mouse.up();}
  await page.screenshot({path:path.join(out,'스틱-통과.jpg'),quality:90});
  const frames=await trace.jsonValue();
  await fs.writeFile(path.join(out,'이동.json'),JSON.stringify(frames,null,1));
  const steps=frames.slice(1).map((f,i)=>({...f,dx:f.x-frames[i].x,stick:i+1>=before}));
  for(const [stick,sign] of [[false,1],[false,-1],[true,1]]){
    const near=steps.filter(f=>f.stick===stick&&f.near==='soil'&&sign*f.dx>0);
    assert(near.length>0);
    console.log(stick?'스틱':'키보드',sign,'흙마당 통과',near.map(f=>[f.x,f.z,+f.dx.toFixed(2)]));
  }
  assert(frames.every(f=>f.stage==='search'));
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:[mode==='3d'?'--enable-unsafe-swiftshader':'--disable-webgl']});
  try{
    const ctx=await browser.newContext({viewport:{width:960,height:540},offline:true});
    const errors=watchOfflineRequests(ctx);
    ctx.on('weberror',e=>errors.push(e.error().message));
    const page=await openOfflineBundle(ctx,file,'?tier=middle&sound=off#dust8');
    await checkSteps(page);
    await walk(page);
    assert.deepEqual(errors,[]);
    console.log(mode,'키보드 왕복 및 스틱 통과 · 오류 없음');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
