// 왕궁 9장. 첫 화면에 조각이 없을 때에도 아래쪽 도움으로 찾아가고, 필요한 개수를 확인한다.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const [home,dir]=process.argv.slice(2);
async function check(b,width,height,grouped){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  const loc=s=>p.locator(s),tap=name=>p.getByRole('button',{name,exact:true}).tap();
  const mode=width+'x'+height+(grouped?'-묶음':'-하나씩');
  const photo=name=>dir?p.screenshot({path:path.join(dir,mode+'-'+name+'.jpg'),quality:90}):null;
  const next=loc('.palace-foot .onpaper'),jump=loc('.darkness-help');
  async function verify(n,m){
    await loc('.darkness-sort').waitFor();
    assert.deepEqual(await loc('.darkness-count').allTextContents(),[n+'/1',m+'/2']);
    assert.equal(await next.innerText(),'그 뒤의 기록 읽기');
    assert.equal(await next.isDisabled(),n+m<3);
    if(n+m<3){
      assert.equal(await jump.innerText(),'말 조각 '+(n+m)+'/3');
      const rect=await jump.boundingBox();
      assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1&&rect.height>=44);
    }else assert.equal(await jump.count(),0);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  async function place(id,col){
    await jump.tap();
    assert(await p.evaluate(()=>document.activeElement.matches('[data-sort-piece]')));
    const chip=loc('[data-sort-piece='+id+']'),target=loc('[data-sort-col='+col+']');
    const visible=await p.evaluate(()=>{
      const area=document.querySelector('.palace-scroll').getBoundingClientRect();
      return [...document.querySelectorAll('[data-sort-col]')].every(e=>{
        const rect=e.getBoundingClientRect();return rect.top>=area.top&&rect.bottom<=area.bottom;
      });
    });
    const before=await target.boundingBox();
    await chip.tap();
    const after=await target.boundingBox();
    if(visible){
      console.log(mode,id,'보이는 칸 이동',Math.abs(before.y-after.y));
      assert(Math.abs(before.y-after.y)<=1);
    }
    assert(await p.evaluate(()=>document.activeElement.matches('[data-sort-col]')));
    await loc('[data-sort-col='+col+']').tap();
  }
  try{
    await p.goto(home);await tap('소리 끄기');await tap('온우 선택 화면 열기');
    await loc('.tier').nth(2).tap();await tap('출발 준비 완료');
    await loc('.entry-kit-start').waitFor();
    await p.goto(home+'#palace-darkness');
    if(grouped)await tap('묶어 읽기');
    await loc('.palace-option').first().tap();await tap('글로 이어 보기');await tap('모세의 말 읽기');
    await verify(0,0);await photo('01-입장');await place('young','keep');await verify(0,0);
    assert.match(await loc('.pf-feedback').innerText(),/함께 가도/);await photo('02-다시');
    await place('flock','keep');await verify(1,0);
    await p.evaluate(()=>{
      const s=JSON.parse(localStorage.bo_demo_v1);
      s.palace.darknessMarks.sorted.push('face','flock','old');
      localStorage.bo_demo_v1=JSON.stringify(s);
    });
    await p.reload();await verify(1,0);
    await tap(grouped?'하나씩 읽기':'묶어 읽기');await verify(1,0);
    await place('herd','reply');await verify(1,1);await photo('03-한개더');
    await place('unknown','reply');await verify(1,2);await photo('04-열림');
    await tap('그 뒤의 기록 읽기');await tap('이전');await verify(1,2);
    await p.reload();await verify(1,2);assert.deepEqual(errors,[]);
    console.log(mode,'진입·바로가기·오답·두 칸·불완전한 저장·복귀 통과');
  }catch(e){await photo('중단');console.log(mode,errors);throw e;}
  finally{await p.close();}
}
(async()=>{
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const b=await chromium.launch();
  try{for(const args of [[360,640,true],[320,568,false],[568,320,true],[390,844,false],[1366,768,true]])await check(b,...args);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
