// node tools/test/third/entry-relay.js <증거 폴더> [웹 주소|local] [before|young|middle|older]
// 손으로 모은 두 시험표에서 출발한다. 원정 기록과 개인 시험표를 읽어서 대조하며 주입은 하지 않는다.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const { chromium }=require('playwright');
const { gameOrigin,proxy }=require('../game-server');
const [out,site='local',age='middle']=process.argv.slice(2);
const tier=['young','middle','older'].indexOf(age);
const before=age==='before';
const size=tier===0?{width:320,height:568}:tier===1?{width:390,height:844}:{width:1366,height:768};
(async()=>{
  const b=await chromium.launch({proxy,args:['--disable-webgl']});
  const log=[],errors=[];
  await fs.mkdir(out,{recursive:true});
  const c=await b.newContext({viewport:size,isMobile:tier>=0&&tier!==2,hasTouch:true,reducedMotion:tier===0?'reduce':'no-preference'});
  const p=await c.newPage();
  p.setDefaultTimeout(14000);
  p.setDefaultNavigationTimeout(45000);
  p.on('pageerror',e=>errors.push(e.message));
  const query=s=>p.locator(s),by=name=>p.getByRole('button',{name,exact:true});
  const push=async n=>{
    const v=typeof n==='string'?by(n):n;
    if(tier===2)await v.press(log.length%2?'Space':'Enter');else await v.tap();
    log.push(typeof n==='string'?n:v.toString());
  };
  const play=async(...args)=>{for(const n of args)await push(n);};
  const lab=()=>push(query('[data-place="lab"]'));
  const trial=()=>push(query('.entry-kit-start'));
  const part=i=>push(query('.lab-part').nth(i));
  const shot=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    const d=await p.evaluate(()=>{
      const dialog=document.querySelector('dialog[open]');
      const outside=[];
      for(const b of dialog?.querySelectorAll('button,input,select')||[]){
        const r=b.getBoundingClientRect();
        if(r.width<43.9||r.height<43.9||r.x<0||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1)
          outside.push([b.getAttribute('aria-label')||b.textContent,r.x,r.y,r.width,r.height]);
      }
      return {width:innerWidth,height:innerHeight,outside,dx:document.documentElement.scrollWidth-innerWidth,
        panel:dialog?[dialog.scrollWidth-dialog.clientWidth,dialog.scrollHeight-dialog.clientHeight]:[0,0]};
    });
    await p.screenshot({path:path.join(out,name+'.jpg'),quality:85,timeout:45000});
    console.log(name,JSON.stringify(d));
    assert.equal(d.dx,0);assert.deepEqual(d.outside,[]);assert.deepEqual(d.panel,[0,0]);
  };
  const records=()=>p.evaluate(()=>{
    const store=JSON.parse(localStorage.getItem('bo_demo_v1'));
    return {done:store.done,cards:store.cards,notes:store.notes,kit:store.kitCards};
  });
  try{
    await p.goto(site==='local'?(await gameOrigin(b))+'/index.html':site);
    await push('탐험 시작');await push(query('.tier').nth(before?2:tier));await push('출발 준비 완료');
    await lab();await part(0);
    for(let k=0;k<(before?3:1);k++){
      await trial();
      await query('#kit-stop').selectOption('desert');
      await shot('01-'+k+'-광야');
      await play('7개','홈 7개에 끼우기','시험표 보기');
    }
    await shot('02-개인');
    assert.equal(await query('.entry-relay').count(),0);
    await part(1);await trial();await play('왼쪽','왼쪽','신호 보내기','시험표 보기');
    await shot('03-두친구');
    const previous=await records();
    if(before){
      assert.equal(await query('.entry-relay').count(),0);
      assert.equal(previous.kit.t3.choeon,'desert');
      assert.equal(previous.kit.t3.hyu,'horeb');
      await push('돌아가기');
      await p.reload();await push('이어서 탐험하기');await shot('04-재개');
      await lab();await part(0);await trial();
      await shot('05-다시광야');
      console.log('광야 세 번과 재접속 뒤 7개 홈·같은 보기, 개인 두 곳 저장·연결 없음');
    }else{
      const relay=query('.entry-relay'), reply=query('.entry-kit-reply'), slider=p.getByRole('slider');
      const plate=query('.relay-plate.lit i'), n=tier===0?3:6;
      async function aim(goal) {
        if(tier===2){
          await slider.press('Home');
          for(let i=0;i<goal;i++)await slider.press('ArrowRight');
        }else{
          const r=await query('.relay-sky').boundingBox();
          const session=await c.newCDPSession(p);
          for(let i=0;i<=10;i++)await session.send('Input.dispatchTouchEvent',{
            type:i?'touchMove':'touchStart',
            touchPoints:[{x:r.x+r.width*(.1+i*goal/50),y:r.y+r.height/2}]
          });
          await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await session.detach();
        }
        log.push('등불 위치 '+(goal+1));
      }
      await push(relay);await shot('04-시험표');
      assert.equal(await query('.relay-list button').count(),2);
      await play('최온의 신호 · 광야','방향 보내기');
      assert.match(await reply.innerText(),/돌려/);await shot('05-다른방향');
      await p.setViewportSize({width:568,height:320});
      await push('왼쪽');if(tier!==0)await push('왼쪽');
      await shot('06-회전');
      await play('방향 보내기','홈 보내기');
      assert.match(await reply.innerText(),/어두워/);await shot('07-빛찾기');
      await p.setViewportSize(size);
      await aim(3);await shot('08-등불');
      assert.equal(await plate.count(),n);
      await push('닫기');await push('돌아가기');
      await p.reload();await push('이어서 탐험하기');
      assert.equal(await query('.entry-target').getAttribute('data-place'),'horeb');
      await push(relay);assert.equal(await plate.count(),n);await shot('09-등불복원');
      await play('홈 보내기',(n-1)+'개');assert.match(await reply.innerText(),/빈 홈/);
      await shot('10-작은바퀴');
      if(tier!==0){
        await push((n+1)+'개');assert.match(await reply.innerText(),/톱니가 걸려/);
        await shot('10b-큰바퀴');
      }
      if(tier===2){
        assert.equal(await plate.count(),0);
        await push('다시 비추기');assert.equal(await plate.count(),n);await shot('11-다시비추기');
      }
      await p.setViewportSize({width:568,height:320});await shot('12-가로바퀴');
      await push(n+'개');await shot('13-도착');
      await play('다른 신호 잇기','최온의 신호 · 광야','광야 쪽 가리키기','방향 보내기');
      await aim(2);assert.equal(await plate.count(),n+1);await shot('14-다른수');
      await push('홈 보내기');await push((n+1)+'개');
      await p.setViewportSize(size);await shot('15-두번째완성');
      await play('다른 신호 잇기','휴의 신호 · 호렙','호렙 쪽 가리키기','방향 보내기');
      await aim(3);await play('홈 보내기',(n+1)+'개','연결판 닫기');
      await play('단계',query('.tier').nth((tier+1)%3),'출발 준비 완료');
      assert.equal(await relay.count(),0);
      await play('단계',query('.tier').nth(tier),'출발 준비 완료');
      await lab();
      assert.deepEqual(await query('.lab-amount').allTextContents(),['0/3','0/3','0/4']);
      await push(relay);assert.match(await query('.kit-task').innerText(),/휴의 신호 · 호렙/);
      await shot('16-바꾼기록');
      await p.setViewportSize({width:568,height:320});
      await push('다른 신호 잇기');await shot('17-가로시험표');
      console.log('원정 조각 0/10, 개인 두 곳과 연령별 마지막 연결판 보존, 광야 두 번과 호렙 한 번 완료');
    }
    assert.deepEqual(await records(),previous);
    assert.deepEqual(errors,[]);
  } catch (e) {
    console.error((await query('body').innerText()).slice(-380));
    await p.screenshot({path:path.join(out,'중단.jpg')});
    throw e;
  } finally {
    await fs.writeFile(path.join(out,'실제입력.json'),JSON.stringify({site,age,log,errors},null,2));
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
