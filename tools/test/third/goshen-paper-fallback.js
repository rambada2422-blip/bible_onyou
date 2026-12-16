// 저메모리 상황을 흉내 내어 지도용 2D 문맥을 한 번 못 얻어도 사진·기존 입체 지도에 도달하는지 검사한다.
// 실제 기기에서 메모리를 소진하지 않는다. 시험 창에서 그리기 요청 한 건만 null로 돌려준다.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const [url,out]=process.argv.slice(2);
async function inspect(kind){
  const three=kind==='switch';
  const browser=await chromium.launch({args:three?
    ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']:['--disable-webgl']});
  try{
    const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors=[];
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(kind=>{
      const real=HTMLCanvasElement.prototype.getContext;
      let next=false,blocked=false;
      HTMLCanvasElement.prototype.getContext=function(type,...opts){
        if(!blocked&&type==='2d'){
          const isMap=this.classList.contains('gs-paper');
          if(kind==='background'?next:isMap){
            blocked=true;
            console.info('모의 실험 · 2D 문맥 없음 · '+kind);
            return null;
          }
          next=isMap;
        }
        return real.call(this,type,...opts);
      };
    },kind);
    let count=0;p.on('console',m=>{if(m.text().startsWith('모의 실험 · 2D 문맥 없음'))count++;});
    await p.goto(url,{waitUntil:'domcontentloaded'});
    const tap=name=>p.getByRole('button',{name,exact:true}).tap();
    const shot=name=>p.screenshot({path:path.join(out,kind+'-'+name+'.jpg'),quality:88});
    await tap('소리 끄기');await tap('8~10세');
    if(three){
      await p.locator('#gs-action').waitFor();await shot('01-입체');
      await p.locator('#gs-notes').tap();await tap('가벼운 그림 지도');
      await p.getByText('지도를 바꿀 수 없어요',{exact:true}).waitFor();
      await shot('02-안내');await tap('돌아가기');
      await p.locator('#gs-action').waitFor();await shot('03-계속');
      assert.equal(new URL(p.url()).searchParams.has('view'),false);
      assert.equal(await p.locator('canvas.gs-paper').count(),0);
      await p.locator('#gs-notes').tap();await tap('가벼운 그림 지도');
      await p.locator('canvas.gs-paper').waitFor();await p.locator('#gs-action').waitFor();
      await shot('04-재시도');
      assert.equal(new URL(p.url()).searchParams.get('view'),'map');
    }else{
      await p.getByRole('button',{name:'두 장소 사진 보기'}).waitFor();
      assert.equal(await p.locator('canvas.gs-paper').count(),0);
      await shot('01-다른길');
      await tap('두 장소 사진 보기');
      await p.getByRole('button',{name:'고센의 마을',exact:true}).waitFor();
      await shot('02-왕궁');
    }
    assert.equal(count,1);assert.deepEqual(errors,[]);
    console.log(kind,count,'회 2D 확보 실패 후 복귀, 스크립트 오류 없음');
  }finally{await browser.close();}
}
(async()=>{
  assert(url&&out,'고센 주소와 화면 저장 폴더 필요');
  await fs.mkdir(out,{recursive:true});
  for(const option of ['layer','background','switch'])await inspect(option);
})().catch(e=>{console.error(e);process.exitCode=1;});
