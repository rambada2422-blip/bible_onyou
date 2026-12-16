// node tools/test/third/tabernacle-observe.js <로컬 /bible_onyou/ 주소> <화면 폴더> [--before]
// 연령·소리·표식·수첩을 실제 입력으로 고른다. 원본 두 장은 drawMap 해시와 저장 화면에서 비교한다.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [site,out,mode]=process.argv.slice(2),before=mode==='--before';
assert(['localhost','127.0.0.1'].includes(new URL(site).hostname));
fs.mkdirSync(out,{recursive:true});
async function run(browser,age,width,height,reduced=false){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<1000,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});
  const id='t'+(age+1)+'-'+width,errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8500);p.setDefaultNavigationTimeout(35000);
  const node=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true}),tap=name=>btn(name).tap();
  const moments=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord);
  const card=node('.tent-packing'),summary=card.locator('summary');
  const ready=btn(age?'타임머신 귀환 준비':'타임머신 타고 돌아갈 준비');
  const capture=async name=>{
    await p.waitForTimeout(150);
    await p.screenshot({path:path.join(out,id+'-'+name+'.png')});
    const v=await p.evaluate(()=>{
      const q=document.querySelector('.xt-scroll'),r=q?.querySelector('summary')?.getBoundingClientRect();
      return [q?q.scrollWidth-q.clientWidth:0,document.documentElement.scrollWidth-innerWidth,r&&Math.round(r.y)];
    });
    assert(v[0]<=1&&v[1]<=1);
    console.log(id,name,v);
  };
  async function compare(){
    const hashes=await p.evaluate(async()=>{
      const result=[];
      for(const c of document.querySelectorAll('.tent-map canvas')){
        const buf=await crypto.subtle.digest('SHA-256',c.getContext('2d').getImageData(0,0,c.width,c.height).data);
        result.push([...new Uint8Array(buf)].map(a=>a.toString(16).padStart(2,'0')).join(''));
      }
      return result;
    });
    assert.equal(hashes.length,2);assert.notEqual(hashes[0],hashes[1]);
    return hashes;
  }
  try{
    await p.goto(site+'preview.html');await tap('소리 끄기');await tap('탐험 시작');
    await node('.tier').nth(age).tap();await tap('출발 준비 완료');await node('.entry-kit-start').waitFor();
    await p.goto(site+'preview.html#tabernacle');await node('.tent-map').waitFor();
    const original=await compare();console.log(id,original.join(' '));
    assert.equal(await ready.isVisible(),false);await capture('01-처음');
    if(!before){
      assert(await summary.isVisible());
      const r=await summary.boundingBox();assert(r.y>=0&&r.y+r.height<=height);
      await explore();
      assert.equal(await ready.isVisible(),false);
      const pair=async(key,wrong,correct)=>{
        await node('[data-sample='+key+']').tap();
        await tap(wrong);assert.match(await node('.tent-match').innerText(),/다시/);
        assert(!((await moments()).pairs||{})[key]);assert.equal(await ready.isVisible(),false);
        await tap(correct);assert.equal((await moments()).pairs[key],true);
        await capture('06-짝-'+key);await tap('그림 고르기');
      };
      await pair('camp','떠난 때','머문 때');await pair('road','머문 때','떠난 때');
      await summary.tap();await tap('머문 때');
    }
    if(age===1){
      await tap('떠난 때');await tap('길 위의 행렬에 표식 찍기');assert.equal(await ready.isVisible(),false);
      await tap('머문 때');await tap('머문 진영에 표식 찍기');
    }else{
      await tap('머문 진영에 표식 찍기');assert.equal(await ready.isVisible(),false);
      await tap('떠난 때');await tap('길 위의 행렬에 표식 찍기');
    }
    await capture('07-표식');assert(await ready.isVisible());assert.equal(await node('.tent-print:visible').count(),2);
    if(before){await summary.tap();await tap('돗자리 펴 두기');await tap('돗자리 말아 메기');await tap('돗자리 펴 두기');await capture('08-선택');}
    else{
      await p.reload();await node('.tent-map').waitFor();
      assert(await ready.isVisible());assert.match(await summary.innerText(),/2\/2/);
      assert.deepEqual(await compare(),original);assert.deepEqual((await moments()).people,{road:true,camp:true});assert.deepEqual((await moments()).pairs,{camp:true,road:true});
      await summary.tap();await capture('08-다시보기');
      await tap('한 번 더');assert.match(await summary.innerText(),/0\/2/);
      await tap('돗자리 펴 두기');
      await node('.tent-roll').evaluate(r=>{
        const monitor=new MutationObserver(()=>{
          const at=performance.now(),value=Number(r.value);
          window.changes.push({at,value});
        });
        window.changes=[];
        monitor.observe(r,{attributes:true,attributeFilter:['aria-valuetext']});
      });
      await tap('돗자리 말아 메기');
      await p.waitForFunction(()=>window.changes.some(s=>s.value===100));
      await tap('돗자리 펴 두기');
      await p.waitForFunction(()=>window.changes.some(s=>s.value===0&&s.at>window.changes.find(z=>z.value===100).at));
      const times=await p.evaluate(()=>{
        const a=window.changes.findIndex(z=>z.value===100);
        const b=window.changes.findIndex((z,i)=>i>a&&z.value<100);
        return [window.changes[a].at-window.changes[0].at,window.changes.at(-1).at-window.changes[b].at,window.changes.length];
      });
      console.log(id,'손잡이 위치 변화(ms,횟수)',times);
      if(reduced)assert.equal(times[2],2);
      await capture('09-단추');
    }
    assert.equal((await moments()).cases,2);assert.deepEqual(await compare(),original);
    await ready.tap();await btn('최온의 톱니바퀴').waitFor();await capture('10-조립');
    assert.deepEqual(errors,[]);console.log(id,'완료');
  }catch(e){console.error(id,errors);await p.screenshot({path:path.join(out,id+'-중단.png')});throw e;}
  finally{await p.close();}
  async function explore(){
    await summary.tap();await capture('02-떠남');
    for(const n of [node('.tent-look'),node('.tent-roll'),btn('돗자리 말아 메기'),btn('돗자리 펴 두기')]){
      const r=await n.boundingBox();
      assert(r.y>=0&&r.y+r.height<=height&&r.height>=43.9);
      assert(await n.evaluate(a=>{const b=a.getBoundingClientRect();return a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));}));
    }
    const roll=node('.tent-roll'),look=node('.tent-look');
    await look.tap();assert.equal((await moments()).people.road,true);
    await tap('돗자리 펴 두기');assert.equal((await moments()).cases||0,0);
    assert.match(await card.locator('.tent-caption').innerText(),/길 위/);
    const cdp=await p.context().newCDPSession(p);
    async function slide(from,to,end='touchEnd'){
      await roll.scrollIntoViewIfNeeded();
      const box=await roll.boundingBox();
      for(let i=0;i<=6;i++){
        await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
          touchPoints:[{x:box.x+box.width*(from+(to-from)*i/6),y:box.y+box.height/2}]});
        if(i===3&&end==='touchEnd'&&from<to)await capture('03-말기');
      }
      await cdp.send('Input.dispatchTouchEvent',{type:end,touchPoints:[]});
    }
    if(width===1366)await roll.press('ArrowRight');
    else{
      await slide(.09,.93,'touchCancel');assert.equal((await moments()).cases||0,0);
      await p.waitForTimeout(850);
      await slide(.09,.96);
    }
    await p.waitForTimeout(850);assert.equal((await moments()).cases,1);
    await capture('04-머묾');
    await p.reload();await summary.waitFor();assert.match(await summary.innerText(),/1\/2/);await summary.tap();
    await look.tap();assert.equal((await moments()).people.camp,true);await capture('05-살피기');
    if(width===1366)await roll.press('ArrowLeft');else await slide(.91,.04);
    await p.waitForTimeout(850);assert.equal((await moments()).cases,2);
    await capture('06-두그림');
    assert.equal(await node('.tent-album canvas').count(),2);
    await cdp.detach();
  }
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const spec of [[0,320,568,true],[1,390,844],[2,1366,768],[0,568,320]]){
      if(process.env.TENT_WIDTH&&!process.env.TENT_WIDTH.split(',').includes(String(spec[1])))continue;
      await run(b,...spec);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
