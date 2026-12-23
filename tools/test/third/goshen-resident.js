// 집과 밭을 어느 쪽부터 보아도 주민의 통역과 지도의 길 안내가 서로 맞아야 한다.
// 실행 중인 좌표와 지도의 목적지만 기록한다. 조작은 화면 단추와 이동 막대를 사용한다.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {joystick,walkTo}=require('../mobile-stick');
const [url,out]=process.argv.slice(2);

async function test(b,first){
  const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  await p.addInitScript(()=>{
    const probe=window.borderProbe={frame:null,points:[]};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(world){
      const create=world.create;
      Object.defineProperty(window,'GoshenWorld',{configurable:true,writable:true,value:{...world,
        create(canvas,options){
          const original=options.onFrame;
          const game=create(canvas,{...options,onFrame(frame){probe.frame=frame;return original(frame);}});
          const pointTo=game.pointTo;
          game.pointTo=function(target,...args){probe.points.push(target.label);return pointTo.call(this,target,...args);};
          return game;
        }
      }});
    }});
  });
  const shot=label=>p.screenshot({path:path.join(out,first+'-'+label+'.jpg'),quality:90});
  const tap=name=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.bo_goshen_v1).run);
  const act=p.locator('#gs-action'),stick=await joystick(p);
  const positions={house:[-4.8,0],field:[4.5,0],resident:[2.2,-1.8],pack:[0,1.4]};
  async function visit(where){
    const [x,z]=positions[where];
    await walkTo(p,stick,x,z);
    const label=await act.textContent();
    assert.match(label,{house:/집 살펴/,field:/밭 살펴/,resident:/주민의 손짓/,pack:/짐 들어/}[where]);
    await act.tap();console.log(first,where,label);
  }
  async function ask(expected,text){
    await visit('resident');await p.getByText('담 끝의 갈림길').waitFor();
    await p.getByText(text).waitFor();await shot('주민-'+expected);await tap('다시 걷기');
    assert.equal(await p.evaluate(()=>borderProbe.points.at(-1)),expected);
    await p.waitForTimeout(180);await shot('안내-'+expected);
  }
  try{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await tap('소리 끄기');await tap('가벼운 그림 지도');await tap(/11.*13세/);
    await act.filter({hasText:'집 살펴보기'}).waitFor();
    const field=first==='field',other=field?'house':'field';
    await visit(first);assert((await saved()).seen[first]);
    await ask(field?'집':'밭',field?/이번에는 집을/:/밭으로 이어지는/);
    await p.reload({waitUntil:'domcontentloaded'});await p.locator('.gs-paper').waitFor();
    await p.waitForFunction(()=>window.borderProbe.frame);
    const progress=await saved();
    assert(progress.translated&&progress.seen[first]&&!progress.seen[other]);
    await visit(other);assert.equal((await saved()).phase,'load');
    await ask('가방',/이제 담길의 가방/);
    await visit('pack');await p.locator('#gs-timing').waitFor();
    await shot('짐');assert.deepEqual(errors,[]);
  }finally{await stick.dispose();await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--disable-webgl']});
  try{for(const first of ['field','house'])await test(b,first);}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
