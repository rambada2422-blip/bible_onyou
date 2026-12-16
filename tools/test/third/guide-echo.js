// node tools/test/third/guide-echo.js <증거 폴더> [판 HTML] [before|after|upgrade] [young|middle|older|all] [이전 HTML]
// 화면에서 세 홈과 장단·물통을 바꿔 가며 G1~6을 연결한다. 정답 저장이나 시간 변경은 없다.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, watchOfflineRequests, gameOrigin } = require('../game-server');
const [out, file='dist/expedition.html', mode='after', age, oldFile] = process.argv.slice(2);
const upgrade=mode==='upgrade', after=mode==='after';
assert(['before','after','upgrade'].includes(mode));
if(upgrade) assert(oldFile && fs.existsSync(oldFile),'교체 전 HTML이 필요하다.');
const views=[[],[]];
async function run(browser, age) {
  const level=['young','middle','older'].indexOf(age);
  const practice=upgrade && level===0;
  const notch=['왼쪽','가운데','오른쪽'][level];
  const viewport=[{width:320,height:568},{width:390,height:844},{width:568,height:320}][level];
  const ctx=await browser.newContext({offline:!upgrade,viewport,hasTouch:true,isMobile:true,reducedMotion:level===1?'no-preference':'reduce'});
  const errors=[],log=[];
  const requests=watchOfflineRequests(ctx);
  ctx.on('weberror',e=>errors.push(e.error().message));
  ctx.setDefaultTimeout(7000);
  ctx.setDefaultNavigationTimeout(30000);
  const root=path.join(out,age);
  fs.mkdirSync(root,{recursive:true});
  // 같은 URL에서 HTML만 새 판으로 바꾼다. 파일 크기에 관계없이 저장소를 내보내거나 쓰지 않는다.
  let page, served=oldFile;
  if(upgrade){
    const origin=await gameOrigin(browser,(req,res)=>{
      if(req.url!=='/expedition.html')return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      fs.createReadStream(served).pipe(res);
    });
    const url=origin+'/expedition.html';
    await ctx.route('**/*',route=>route.request().url()===url?route.continue():route.abort());
    page=await ctx.newPage();
    await page.goto(url+'#guided');
  } else page=await openOfflineBundle(ctx,file,'#guided');
  const at=sel=>page.locator(sel);
  const button=name=>page.getByRole('button',{name,exact:typeof name==='string'});
  const shot=async name=>{
    await page.waitForTimeout(110);
    await page.screenshot({path:path.join(root,name+'.jpg'),quality:90,timeout:30000});
    const data=await page.evaluate(()=>{
      const scene=document.querySelector('.stage');
      const bounds=el=>{
        const r=el.getBoundingClientRect();
        return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];
      };
      return {overflow:document.documentElement.scrollWidth-innerWidth,
        title:document.querySelector('#game h1')?.textContent,stage:scene && bounds(scene),
        seen:[...document.querySelectorAll('.pin,.meter,.notice,.feedback-row,.guide-window,.action,.guide-view-card,.guide-echo')].filter(el=>el.offsetHeight).map(el=>[el.innerText,...bounds(el)]),
        words:document.querySelector('#game').innerText};
    });
    log.push({name,...data});
    assert(data.overflow<=0, name+' 가로 넘침');
  };
  const act=async name=>{
    const b=button(name);
    if(level===2){await b.focus(); await page.keyboard.press('Enter');}
    else await b.tap();
    log.push({action:String(name),at:Date.now()});
  };
  const steps=async(...seq)=>{for(const n of seq)await act(n);};
  const next=async n=>{
    assert.equal(await at('#count').innerText(),n+'/9');
    await act(/^다음 현장/);
  };
  const visible=async selector=>{
    const box=await at(selector).boundingBox();
    assert(box && box.x>=0 && box.y>=0 && box.x+box.width<=viewport.width && box.y+box.height<=viewport.height,selector+' 가려짐 '+JSON.stringify(box));
  };
  const records=()=>page.evaluate(()=>{
    const archive=JSON.parse(localStorage.getItem('onyou.exodus.expedition.v1'));
    return archive.guides[archive.route].records;
  });
  const checkPlate=async i=>{
    const sel='.guide-view-card .guide-plate svg';
    const crop=await at(sel).getAttribute('viewBox');
    views[i].push(crop);
    if(!after){assert.equal(crop,'0 0 140 82');return;}
    assert.notEqual(crop,'0 0 140 82');
    // 뒷그림의 같은 지점이 확대창의 모서리에 닿아야 한다.
    const [x,y,w,h]=crop.split(' ').map(Number);
    // 움직이는 카드의 두 사각형은 같은 프레임에서 측정한다.
    const [plate,back]=await at('.guide-view-card .guide-plate').evaluate(el=>
      [el,el.querySelector('.guide-focus-back')].map(node=>node.getBoundingClientRect().toJSON()));
    const delta=[back.width*w/140-plate.width,back.height*h/82-plate.height,
      back.x+back.width*x/140-plate.x,back.y+back.height*y/82-plate.y];
    log.push({crop,delta});
    assert(delta.every(d=>Math.abs(d)<1),JSON.stringify({plate,back,crop,delta}));
    await act('전체 그림 보기');
    assert.equal(await at(sel).getAttribute('viewBox'),'0 0 140 82');
    assert.equal(await at('.guide-focus-box').count(),1);
    await shot('G2-원경'+(i+1));
    await act(/확대$/);
    assert.equal(await at(sel).getAttribute('viewBox'),crop);
  };
  const compose=async long=>{
    await steps('집 안에서 기다리기','일행과 출발','바람 부는 물가','발자국 1','발자국 2','발자국 3','소고 치기','소고 치기','소고 치기');
    for(const [i,tag] of (await at('.meter').innerText()).split('내 소고').at(-1).match(/짧게|길게/g).entries()){
      if((i===long)===(tag==='짧게'))await act((i+1)+'번 간격 바꾸기');
    }
  };
  const water=[1,2,0][level];
  const checkWater=async name=>{
    await visible('.guide-flask');
    await act(new RegExp('^내 물통 엘림 '+water+'/2'));
    assert.match(await at('.guide-flask').innerText(),/출발 2\/2/);
    await shot(name+'-출발');
    await act(/^내 물통 출발/);
    assert((await at('.guide-flask').innerText()).includes('엘림 '+water+'/2'));
    await shot(name+'-잔량');
  };
  const resume=async()=>{await page.reload();await act('떠난 현장 이어가기 →');};
  try {
    await steps(['8~10세','11~13세','14~19세'][level],'애굽 일터로 출발 →','짚단','흙더미','반죽','이기기','이긴 흙','나무틀','나무틀 기울이기','맨땅');
    await shot('G1-01기울임');
    await steps('나무틀 기울이기','친구 손');
    if(!practice){
      await act('강가에서 쓸 홈 파기');
      await shot('G1-선택');
      await steps('짚대',notch);
    }
    await shot('G1-02홈');
    await steps('벽돌','말림터');
    await next(1);
    await steps('갈대 틈','관찰창','왼쪽 틈',practice?'받침으로 크게 보기':'내 벽돌로 크게 보기','관찰대 다리',practice?'가운데':notch);
    await shot('G2-01갈대');
    await checkPlate(0);
    await steps('강둑 길로 돌아가기','강둑','높은 둑','망원경','발걸음');
    if(practice)await steps('받침으로 크게 보기','관찰대 다리','가운데');
    else await act(notch+' 홈으로 바로 보기');
    await shot('G2-02높은둑');
    await checkPlate(1);
    await steps('강둑 길로 돌아가기','굽은 길','그늘길','누이 곁','누이가 데려온 어머니','바로의 딸');
    await shot('G2-03기록');
    assert.deepEqual(await at('.guide-bank-record svg').evaluateAll(els=>els.map(el=>el.getAttribute('viewBox'))),views.map(a=>a.at(-1)));
    await next(2);
    await steps('떨기 곁에서 듣기','모세가 돌아간 애굽으로');
    if(after){
      await act('강가 받침에 관찰창 놓기');
      assert.equal(await at('.guide-compare svg').getAttribute('viewBox'),views[0].at(-1));
      await shot('G3-01보조');
    }
    for(const [i,n] of [8,2,4].entries()){
      await at('.backdrop').evaluate(el=>el.decode());
      for(let j=0;j<n;j++)await act('한 동작씩');
      await steps(['왼쪽','가운데','오른쪽'][i],'사진 찍기');
    }
    await steps('강가 사진','마당 사진','부엌 사진');await next(3);
    await compose(level);
    await shot('G4-01편집');
    await act('내 장단 듣기');
    await page.waitForTimeout(360);
    await shot('G4-02내음');
    if(after){
      await visible('.guide-song-lights');
      await visible('.guide-audition + .action:not(.guide-audition)');
      assert.match(await at('.guide-song-lights').innerText(),/^소고 /);
      assert.match(await at('.guide-rhythm').getAttribute('data-beat'),/^[012]$/);
    }
    await act('친구에게 답장단 보내기');
    await shot('G4-03친구');
    await next(4);
    await shot('G5-01출발');
    if(after) {
      let distance=0, heat=0;
      for(const i of [0,1]){
        const fast=i===level;
        await visible('.guide-pace');
        await act(new RegExp('^내 소고 '+(i+1)+'번 '+(fast?'길게':'짧게')));
        distance+=fast?2:1;
        heat=Math.max(0,heat+(fast?2:-1));
        await shot('G5-장단'+(i+1));
        assert((await at('.feedback-row').innerText()).includes(distance+' / 7걸음'));
        assert((await at('.meter').innerText()).includes('열기 '+heat+'/5'));
        if(!i)await resume();
      }
      while(distance++<4)await act('그늘 길 한 걸음');
    } else await steps('햇볕 길 두 걸음','햇볕 길 두 걸음');
    await steps('물통','햇볕');
    await shot('G5-02볕');
    if(level===0)await steps('물통','친구 곁','모래 고개');
    else await act('나란히 그늘에서 쉬기');
    await shot('G5-03갈림');
    await act(level===2?'모래 고개':'그늘 샛길');
    if(after && level===0){
      await steps('햇볕 길 두 걸음','햇볕 길 두 걸음',/^내 소고 1번 길게/);
      assert.match(await at('.notice').innerText(),/그늘에서/);
      assert.match(await at('.feedback-row').innerText(),/8 \/ 9걸음/);
      assert.match(await at('.place-tag').innerText(),/그늘/);
      await shot('G5-열기');
      await act('그늘 길 한 걸음');
    } else {
      if(level!==2)await steps('그늘 길 한 걸음','햇볕 길 두 걸음');
      await steps('그늘 길 한 걸음','햇볕 길 두 걸음');
    }
    await steps('샘 사진','마라');
    await shot('G5-04마라');
    if(after)await checkWater('G5');
    await steps('샘 사진','엘림');
    await shot('G5-05엘림');
    const old=await records();
    assert.equal(old[4].waterLeft,after?water:undefined);
    if(practice)assert.equal(old[1].bankFits,undefined);
    await next(5);
    served=file;
    await resume();
    assert.deepEqual(await records(),old);
    await shot('G6-01재개');
    if(after)await checkWater('G6');
    else assert.equal(await at('.guide-flask').count(),0);
    if(upgrade){
      await act(/^탐험 수첩/);
      const saved=at('#records .guide-bank-record svg');
      assert.equal(await saved.count(),2);
      await saved.first().scrollIntoViewIfNeeded();
      await shot('G6-이전수첩');
      for(const pic of await saved.all())assert.equal((await pic.getAttribute('viewBox'))==='0 0 140 82',practice);
      await page.keyboard.press('Escape');
      assert.deepEqual(await records(),old);
    }
    if(after && level===0){
      // 스스로 기록 교체를 고를 때까지 먼저 붙인 그림과 장단, 남은 물은 그대로다.
      const update='이번 탐험으로 이 장 바꾸기',back='원정길로 돌아가기';
      await steps('원정 첫 화면',/흙을 빚는 손/,'짚단','흙더미','반죽','이기기','이긴 흙','나무틀',
        '나무틀 기울이기','친구 손','강가에서 쓸 홈 파기','짚대','오른쪽','벽돌','말림터');
      assert.deepEqual(await records(),old);
      await steps(update,back,/갈대 사이의 바구니/,'갈대 틈','관찰창','왼쪽 틈','내 벽돌로 크게 보기','관찰대 다리','오른쪽');
      await shot('다시-1오른쪽홈');
      assert.notEqual(await at('.guide-view-card svg').getAttribute('viewBox'),views[0].at(-1));
      await act(/^탐험 수첩/);
      const saved=at('#records .guide-bank-record svg').first();
      assert.equal(await saved.getAttribute('viewBox'),views[0].at(-1));
      await saved.scrollIntoViewIfNeeded();
      await shot('다시-2지난왼쪽');
      await steps('닫기','원정 첫 화면',/바다 사이의 길/);
      await compose(1);
      await act('친구에게 답장단 보내기');
      assert.deepEqual((await records())[3],old[3]);
      await steps(update,back,/그늘까지 한 걸음/);
      await shot('다시-3다른소고');
      await steps(/^내 소고 1번 짧게/,/^내 소고 2번 길게/,'그늘 길 한 걸음','나란히 그늘에서 쉬기','모래 고개',
        '그늘 길 한 걸음','햇볕 길 두 걸음','샘 사진','엘림');
      assert.deepEqual((await records())[4],old[4]);
      await steps(update,back,'떠난 현장 이어가기 →');
      assert.match(await at('.guide-flask').innerText(),/엘림 0\/2/);
      assert.equal(await at('#count').innerText(),'5/9');
      await shot('다시-4다른물');
    }
    await act('산 아래 진영으로');await shot('G6-02진영');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log(mode,age,practice?'연습용':notch,log.filter(x=>x.action).length,'입력 완료');
  } catch(e) {await shot('실패'); console.error(log.at(-1).words.slice(0,550),log.filter(x=>x.action).at(-1),errors);throw e;}
  finally {fs.writeFileSync(path.join(root,'화면.json'),JSON.stringify(log,null,2));await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-webgl']});
 try{
   const ages=age && age!=='all'?[age]:['young','middle','older'];
   for(const tier of ages)await run(browser,tier);
   if(after)for(const crops of views)assert.equal(new Set(crops).size,ages.length);
 }
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
