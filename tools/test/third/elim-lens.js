// 세 친구의 그늘에서 시작해 기호를 짚고 출 15:27 및 다른 수첩에서 대조한다.
// 입력은 터치와 키보드, 판정과 저장에는 접근하지 않는다.
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs/promises');
const path=require('node:path'),assert=require('node:assert/strict');
const [url,out,...modes]=process.argv.slice(2);
const sizes={영점:[320,568,0],좁은폭:[320,568,1],터치:[360,740,1],세로:[390,844,2],키보드:[1366,768,2]};
async function run(b,mode){
  const [width,height,k]=sizes[mode],keys=mode==='키보드';
  const p=await b.newPage({viewport:{width,height},hasTouch:!keys,isMobile:!keys,reducedMotion:k?'no-preference':'reduce'});
  p.setDefaultTimeout(18000);
  const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  const hit=el=>keys?el.press('Enter'):el.tap();
  const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:typeof name==='string'}),act=name=>hit(btn(name));
  const board=q('.el-map'),count=q('.el-total'),status=q('.el-status');
  async function enter(){
    await hit(q('.wf-tool [data-water=elim]'));
    await q('.water-lines input').first().waitFor();
  }
  async function shot(id){
    await p.waitForTimeout(130);
    await p.screenshot({path:path.join(out,mode+'-'+id+'.jpg'),quality:91});
    const data=await p.locator('dialog[open]').last().evaluate(d=>{
      const buttons=[...d.querySelectorAll('button,input,summary')].filter(b=>b.offsetWidth);
      const metrics=buttons.map(n=>n.getBoundingClientRect());
      return {chars:d.innerText.replace(/\s/g,'').length,n:buttons.length,extra:d.scrollWidth-d.clientWidth,
        outside:metrics.some(r=>r.top<0||r.bottom>innerHeight+.2||r.left<0||r.right>innerWidth+.2),
        small:metrics.filter(r=>r.width<43.98||r.height<43.98).length};
    });
    console.log(mode,id,JSON.stringify(data));
    if((!id.startsWith('수첩')||!k)&&id!=='본문'){
      assert(!data.small&&!data.extra&&!data.outside,'화면 배치');
      if(!k)assert(data.n<=5&&data.chars<=120,'어린이 입력·분량');
    }
  }
  async function tapCell(i,drag){
    if(keys){
      await board.press('Home');for(let n=0;n<i;n++)await board.press('ArrowRight');
      await board.press('Enter');return;
    }
    const r=await board.boundingBox();
    const x=r.x+r.width*((i%5)*2+1)/10,y=r.y+r.height*(i<5?.25:.75);
    if(!drag){await p.touchscreen.tap(x,y);return;}
    const c=await p.context().newCDPSession(p);
    const move=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    await move('touchStart',[{x:r.x+.9*r.width,y:r.y+.8*r.height}]);
    await move('touchMove',[{x,y}]);await move('touchEnd',[]);await c.detach();
  }
  async function fill(i){
    await tapCell(i,i===0);
    const clue=await board.getAttribute('aria-valuetext');
    assert(clue.startsWith((i+1)+'번째'),clue);
    if(!k)return;
    const answer=k===1?clue.match(/물샘|종려나무/)[0]:clue.match(/4곳|10그루/)[0];
    if(i===0){
      const wrong=q('.el-pick').filter({hasNotText:answer});
      await hit(wrong);await shot('02-틀림');
      assert.equal(await count.innerText(),'물샘 0곳 · 종려나무 0그루');
    }
    await hit(q('.el-choices').getByRole('button',{name:answer,exact:true}));
  }
  async function book(){
    await p.goto(url+'#elim-record');
    await act('물결이 보이는 샘 짚기');
    await p.getByRole('slider',{name:'두 풍경 겹쳐 보기'}).press('End');
    await act('물가의 장막 짚기');await hit(q('.elim-groups summary'));
    const load=p.getByRole('button',{name:'그늘막에서 센 묶음 옮기기',exact:true,includeHidden:true});
    if(!k)await shot('수첩-하나');
    await hit(q('.elim-row').first());
    if(!k){
      await p.setViewportSize({width:568,height:320});await shot('수첩-가로');
      await p.setViewportSize({width,height});
    }
    await act('그늘막에서 센 묶음 옮기기');
    assert(await load.isDisabled());
    async function visibleAction(h=height){
      const r=await btn('기록 대조').evaluate(e=>{
        const rect=e.getBoundingClientRect();
        return {focused:e===document.activeElement,top:rect.top,bottom:rect.bottom};
      });
      console.log('대조 단추',mode,r);
      assert(r.focused&&r.top>=0&&r.bottom<=h);
    }
    await shot('수첩-합산');await visibleAction();
    if(mode==='좁은폭'){
      await p.setViewportSize({width:568,height:320});await shot('수첩-회전대조');await visibleAction(320);
      await p.setViewportSize({width,height});await shot('수첩-회전복귀');await visibleAction();
    }
    assert.equal(await q('.elim-row[aria-pressed=true]').count(),10);
    await act('기록 대조');await shot('수첩-모음');await visibleAction();
    assert.match(await q('.elim-count').innerText(),/물샘 · 12[\s\S]*종려나무 · 70/);
    await p.reload();await hit(q('.elim-groups summary'));await shot('수첩-복원');
    assert.equal(await q('.elim-row[aria-pressed=true]').count(),10);
    if(!k){
      await act('다시 세기');await shot('수첩-다시');
      assert.match(await q('.el-sheet [role=status]').innerText(),/맨 위 물샘/);
      const next=q('.elim-row:visible');
      for(let i=0;i<10;i++){
        assert.equal(await next.count(),1);
        assert.equal(await next.getAttribute('aria-label'),i<3?'물샘 '+(i+1)+'번째 묶음 · 4개':'종려나무 '+(i-2)+'번째 묶음 · 10개');
        await hit(next);
      }
      assert.equal(await next.count(),0);
      await act('기록 대조');await shot('수첩-혼자셈');
      assert.match(await q('.elim-count').innerText(),/물샘 · 12[\s\S]*종려나무 · 70/);
    }
  }
  try{
    await p.goto(url+'#pillar');await hit(q('.tier').nth(k));await act('출발 준비 완료');
    await p.goto(url+'#elim');if(k)await hit(q('.wf-role').first());await hit(q('.wf-pin'));await enter();
    const controls=q('.water-lines input');
    await controls.first().press('Home');
    if(k)await controls.last().press('End');else for(let x=0;x<15;x++)await controls.first().press('ArrowRight');
    assert.equal(await q('.water-friend.cool').count(),3);
    await shot('00-세친구');await hit(q('.el-open'));await shot('01-돋보기');
    await fill(0);
    const one=await count.innerText();
    assert.notEqual(one,'물샘 0곳 · 종려나무 0그루');await tapCell(0);assert.equal(await count.innerText(),one);
    await act('온우와 대조');assert.match(await status.innerText(),/점선/);await shot('03-빠짐');
    await p.reload();await enter();await hit(q('.el-open'));assert.equal(await count.innerText(),one);await shot('04-복귀');
    await p.setViewportSize({width:568,height:320});await shot('05-가로');
    await tapCell(1);await shot('06-고르기');
    await p.setViewportSize({width,height});
    for(let i=1;i<10;i++)await fill(i);
    assert.equal(await count.innerText(),'물샘 12곳 · 종려나무 70그루');
    await shot('07-다셈');await act('온우와 대조');await q('.by-scroll').waitFor();await shot('본문');
    await hit(q('.by-scroll header button'));await act('그늘막으로');
    await shot('08-그늘');await hit(q('.el-open'));await act('새 그림으로');await shot('09-다른배치');
    assert.equal(await count.innerText(),'물샘 0곳 · 종려나무 0그루');
    await hit(q('.wf-dialog header button'));await book();
    assert.deepEqual(errors,[]);console.log(mode,'재개·회전·본문·다른 배치·수첩 중복 방지 확인');
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{for(const mode of modes.length?modes:Object.keys(sizes))await run(b,mode);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
