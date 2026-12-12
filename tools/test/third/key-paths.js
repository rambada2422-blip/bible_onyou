// 키보드 전용 독립 관찰. P4Off만 WebGL과 2D 그리기를 모두 쓸 수 없는 경우를 추가로 재현한다.
// P4는 WebGL만 끈 실제 그림 지도를 사용한다. 직접 입구, S에서 시내산→성막 주소 전환, 창 크기 변경 외에는 키보드만 사용한다.
// node tools/test/third/key-paths.js <웹 주소> <사진 폴더> <기록 폴더> [범위...]
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const [base,out,log,...requested]=process.argv.slice(2);
const focusChecks={
  S:['07b-홈후','15a-사진첩후','15d-닫기단추','16-연구실닫기'],
  R:['04-닫기','07-돌아옴','15-닫기후','16-복귀Tab'],
  R13:['08-관찰경','09-진영'],R14:['04a-연결','09-복귀','10-진영'],
  P4:['03-시선','04-첫Tab','06b-복귀','08-사진','10-고센'],
  P4Off:['06b-복귀','08-사진','10-고센'],B7:['08-닫기'],B9:['02-어둠','07-닫기'],B10:['07-사진','12-복귀후'],
  Y7:['03-직행'],Y8:['03-직행'],Y9:['03-직행']
};
// 화면 밖 중심점은 사진 판독 대상으로 따로 표시한다. 초점이 없거나 단추를 누르지 못한 경우와 구분한다.
function describe(id,entries) {
  const shots=entries.filter(e=>e.file);
  const inspectFocus=shots.filter(e=>!e.active.hit&&e.active.tag!=='BODY').map(e=>e.file);
  const missed=(focusChecks[id]||[]).filter(label=>{
    const active=shots.find(e=>e.file===id+'-'+label+'.jpg')?.active;
    return !active||active.tag==='BODY'||!active.hit;
  });
  return {
    keys:entries.filter(e=>e.press||e.hold).length,
    tabs:entries.filter(e=>e.press==='Tab'||e.press==='Shift+Tab').length,
    interrupted:entries.find(e=>e.interrupted)?.interrupted,
    inspectFocus,missed
  };
}

function inspect(){
  const name=n=>(n.getAttribute('aria-label')||n.innerText||n.title||'').trim().replace(/\s+/g,' ').slice(0,70);
  const active=document.activeElement;
  const modal=[...document.querySelectorAll('dialog[open]')].at(-1);
  const style=getComputedStyle(active);
  const r=active.getBoundingClientRect();
  const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  const labels=[...document.querySelectorAll('button,a,input,select,summary,[tabindex]')].filter(n=>n.getClientRects().length&&!n.disabled&&(!modal||modal.contains(n)));
  const items=labels.map(n=>[n.tagName,n.id,name(n),n.tabIndex,n.className?.baseVal||n.className||'']);
  return {
    viewport:[innerWidth,innerHeight],
    videos:[...document.querySelectorAll('video')].filter(v=>v.getClientRects().length).map(v=>({
      time:v.currentTime,paused:v.paused,muted:v.muted,frames:v.getVideoPlaybackQuality?.().totalVideoFrames
    })),
    active:{tag:active.tagName,id:active.id,name:name(active),index:labels.indexOf(active),cls:active.className,visible:active.matches(':focus-visible'),hit:!!hit&&active.contains(hit),
      rect:[r.left,r.top,r.width,r.height].map(Math.round),outline:style.outline,shadow:style.boxShadow},
    modal:modal?.getAttribute('aria-label')||modal?.id||modal?.className,
    route:location.pathname+location.hash,
    controls:labels.filter(n=>n.matches('input,select')).map(n=>[n.id,n.value,n.min,n.max,n.step]),
    width:document.documentElement.scrollWidth-innerWidth,
    scene:[...document.querySelectorAll('[data-renderer]')].filter(x=>x.getClientRects().length).map(x=>[x.id,x.dataset.renderer,x.dataset.stage]),
    items, text:(modal||document.body).innerText.slice(-860)
  };
}
async function test(browser,id,url,route){
  const viewport={width:568,height:320};
  const p=await browser.newPage({viewport,reducedMotion:'reduce'});
  const entries=[],errors=[];
  if(id==='P4Off'){
    // 사진 경로의 보조 시험에서만 그리기 문맥을 잃은 기기를 모의한다. 저장·게임 논리는 건드리지 않는다.
    await p.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...opts){
        if(kind==='2d'&&this.classList.contains('gs-paper'))return null;
        return original.call(this,kind,...opts);
      };
    });
  }
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(9000);
  const wait=t=>p.waitForTimeout(t);
  const read=()=>p.evaluate(inspect);
  const key=k=>{entries.push({press:k});return p.keyboard.press(k);};
  const align=async(mode)=>{
    await p.setViewportSize(mode==='wide'?viewport:mode==='full'?{width:1240,height:720}:{width:360,height:740});await wait(200);
  };
  const shot=async label=>{
    await wait(180);
    const row=await read();
    const file=id+'-'+label+'.jpg';
    entries.push({file,...row});
    console.log(id,label,row.active.tag,row.active.id||row.active.name.slice(0,22),row.active.hit,'메뉴',row.items.map(it=>it[1]||it[2].slice(0,11)).join(' ').slice(0,208));
    await p.screenshot({path:path.join(out,file),quality:81});
    return row;
  };
  async function find(target,back=false) {
    const match=typeof target==='string'?it=>target[0]==='#'?it[1]===target.slice(1):it[2]===target:
      target instanceof RegExp?it=>target.test(it[2]):target;
    const list=[];
    for(let cycle=0;cycle<65;cycle++){
      const row=await read();
      const f=row.active;
      if(!cycle&&!row.items.some(match)){
        await wait(250);if(!(await read()).items.some(match))throw Error('활성 화면에 없음 '+target);
        continue;
      }
      if(f.index!==-1&&match(row.items[f.index])){
        entries.push({found:String(target),tabs:list,back,focus:f});
        return f;
      }
      // 브라우저 내장 재생 단추 사이에서는 문서에 같은 VIDEO만 초점 대상으로 노출된다.
      if(f.tag!=='BODY'&&list.filter(a=>a.index===f.index&&a.id===f.id&&a.name===f.name).length>(f.tag==='VIDEO'?16:1))break;
      list.push(f);
      await key(back?'Shift+Tab':'Tab');
    }
    entries.push({miss:String(target),tabs:list});
    throw Error('Tab 진입 실패 '+target);
  }
  const act=async (target,k='Enter')=>{
    const f=await find(target);
    await key(k);await wait(90);
    const row=await read().catch(async e=>{
      if(!e.message.includes('Execution context was destroyed'))throw e;
      await p.waitForLoadState();return read();
    });
    entries.push({key:k,from:f,after:row.active});
  };
  const seq=async (...items)=>{for(const n of items)await act(n);};
  const hold=async(k,t)=>{entries.push({hold:k,ms:t});await p.keyboard.down(k);await wait(t);await p.keyboard.up(k);await wait(130);};
  const file=path.join(log,id+'.json');
  try{
    await p.goto(base+url,{timeout:50000});await wait(340);
    await route({p,wait,shot,read,find,key,act,seq,align,entries,hold});
  }catch(e){
    entries.push({interrupted:e.message});
    console.log(id,'중단',e.message.slice(-205));await shot('중단').catch(()=>{});
  }finally{
    const report=describe(id,entries);
    console.log(id,'요약',JSON.stringify({errors,...report}));
    if(errors.length||report.interrupted||report.missed.length)process.exitCode=1;
    await fs.writeFile(file,JSON.stringify({base,url,report,errors,entries},null,2));await p.close();
  }
}
const routes={};
const fields=[
  ['P1','quay','enter',''],
  ['P2','frogs','frogsOpen','frog'],
  ['P3','dust8','dustOpen','dust'],
  ['P4','goshen','',''],
  ['P4Off','goshen','',''],
  ['P5','pasture9','pastureOpen','pasture']
];
for(const [id,hash,selector,keyName] of fields){
  const goshen=id==='P4'||id==='P4Off';
  routes[id]=[goshen?'goshen.html':'river-quay.html#'+hash,async({p,shot,seq,find,key,act,align,wait,hold})=>{
    await shot('01-시작');
    if(goshen){
      await act('소리 끄기');await act('8~10세');
    }else{
      await act('#age0','Space');
      await find('#'+selector);await shot('02-입구');await key('Enter');
    }
    await wait(480);await shot('03-시선');
    await key('Tab');await shot('04-첫Tab');
    if(goshen){
      if(id==='P4'){
        // 입체 화면을 쓰지 못해도 그림 지도로 계속 걷는다. 사진은 왕궁으로 돌아가서 살핀다.
        await p.locator('canvas.gs-paper').waitFor({state:'visible'});
        await find('#gs-stick',true);await hold('ArrowRight',400);await shot('04a-이동');
        await act('왕궁으로 돌아가기');
      }else{
        await act('두 장소 사진 보기');
      }
      await wait(1250);await shot('05-사진');
      await key('Tab');await shot('06-사진Tab');
      await act('고센의 마을');await shot('06a-마을');await key('Escape');await shot('06b-복귀');
      await act(/^현장으로 · /);await shot('07-가족');
      await act('두 곳 사진으로 살펴보기');await shot('08-사진');
      await key('Tab');await shot('08a-사진Tab');
      await act('음식을 덮는 천');await find('애굽 집과 고센 밭 비교');
      await key('End');await shot('09-비교');await align('tall');
      await find('고센의 밭',true);await key('Space');await shot('10-고센');
      await act('왕궁으로 가기');await shot('11-왕궁');
      return;
    }
    await act('현장으로');
    await shot('05-지도');
    const field=k=>'#'+(keyName?keyName+k:k.toLowerCase());
    await find(field('Stick'));await shot('05a-방향');
    await hold('ArrowRight',880);await shot('06-이동');
    await align('tall');await key('Tab');await shot('07-세로');
    await key('h');await shot('08-숨기');await key('h');
    await act(field('Pause'));await shot('09-중단');
    await act(/^소리 (켜기|끄기)/);await shot('10-소리');
    await key('Tab');await shot('10a-소리Tab');
    await key('Escape');let s=await shot('11-닫기');
    if(s.modal)await act('계속 탐험');
    await act(field('Bag'));await shot('12-가방');
    await key('Escape');await shot('13-복귀');
    await align('wide');
    const [x,y]={P1:[0,690],P2:[0,930],P3:[970,550],P5:[0,380]}[id];
    if(x)await hold('ArrowRight',x);await hold('ArrowUp',y);
    await shot('14-물건');await key('e');await shot('15-살피기');await key('Tab');await shot('16-둘러보기');
  }];
}
routes.R=['preview.html#tabernacle',async({shot,seq,find,key,act,align,wait})=>{
  await shot('01-처음');await act(/^선택 · 돗자리/);await find('돗자리 끝 움직이기');
  await key('End');await shot('01a-돗자리');await key('Home');await shot('01b-돗자리');
  await act('머문 진영에 표식 찍기');
  await act('두 돌판 살펴보기');await shot('02-돌판');
  await seq('두 돌판','두 돌판 수첩에 찍기');await shot('03-표시');
  await key('Escape');await shot('04-닫기');
  await act('성막 천 살펴보기');await act('고리 있는 가장자리 확대');await shot('05-천');
  await align('small');await shot('06-천세로');
  await find('오른쪽 확대 기록 높이');for(let i=0;i<4;i++)await key('ArrowDown');await shot('06a-이동');
  await act('금 갈고리');await shot('06b-연결');await act('구름 기록으로');await shot('07-돌아옴');
  await seq('떠난 때','길 위의 행렬에 표식 찍기');await shot('08-떠남');
  await act('타임머신 귀환 준비');await shot('09-귀환');
  await seq('최온의 톱니바퀴','톱니바퀴 홈','휴의 나침반 바늘','나침반 바늘 홈','온우의 등불 유리','등불 유리 홈');
  await shot('10-부품');
  await seq('기다리는 사람들에 초점 맞추기','사진 찍고 귀환하기');await shot('11-사진');
  await align('wide');await seq('휴와 촬영 위치 찾기','온우와 촬영 위치 찾기');await shot('12-힌트');
  await seq('위 왼쪽 · 촬영 위치 짚기','한가운데 · 촬영 위치 짚기','최현 박사에게 사진 건네기');
  await shot('13-전달');await key('Escape');await shot('14-닫기');
  await wait(1650);await shot('15-닫기후');await key('Tab');await shot('16-복귀Tab');
}];
routes.R13=['preview.html#tabernacle',async({shot,seq,find,key,act,align})=>{
  await act('두 돌판 살펴보기');await shot('01-돌판');
  await seq('모세의 얼굴','모세의 얼굴 수첩에 찍기','산 아래 백성','산 아래 백성 수첩에 찍기','두 돌판','두 돌판 수첩에 찍기');
  await shot('02-세장');await act('백성의 눈길 따라가기');await shot('03-눈길');
  await act(/^온우의 빈칸/);await shot('04-빈칸');
  await seq('두 돌판 사진 고르기',/^어디에서 빛이/);await shot('05-틀림');
  await seq('두 돌판 사진 고르기',/^모세의 손에/);await shot('06-손');
  await seq('모세의 얼굴 사진 고르기',/^어디에서 빛이/);await align('tall');
  await seq('산 아래 백성 사진 고르기',/^누가 모세를/);await shot('07-완료');
  await key('Escape');await shot('08-관찰경');await key('Escape');await shot('09-진영');
}];
routes.R14=['preview.html#tabernacle',async({shot,seq,find,key,act,align})=>{
  await seq('성막 천 살펴보기','고리 있는 가장자리 확대');await shot('01-확대');
  await find('오른쪽 확대 기록 높이');await key('End');await shot('02-끝');await key('Home');await shot('03-처음');
  await key('End');for(let i=0;i<5;i++)await key('ArrowUp');await shot('04-조절');
  await act('금 갈고리');await shot('04a-연결');await act('위아래 고리도 걸어 보기');await shot('05-위고리');
  await act('위 고리 걸기');await shot('06-아래고리');await act('아래 고리 걸기');await shot('07-세곳');
  await act(/^말씀 펼치기/);await shot('08-말씀');await align('tall');await key('Escape');await shot('09-복귀');
  await key('Escape');await shot('10-진영');
}];
routes.B=['preview.html#palace',async({act,shot,key})=>{
  await act('묶어 읽기');await shot('01-입구');await key('Tab');await shot('02-첫Tab');
  await act('읽어 줘');await shot('03-읽기');
  await act(/(소리|음악) 끄기/);await shot('04-무음');
  await act('장면 펼치기');await shot('05-장면');await key('Escape');await shot('06-닫기');
}];
routes.B7=['preview.html#palace-hail',async({act,seq,shot,key,align,wait})=>{
  await shot('01-입구');await act(/^현장으로 · /);await shot('02-현장');
  await seq('들판과 고센 사진으로 살펴보기','관측창 물방울 닦기');await shot('03-물방울');
  await key('ArrowLeft');await key('ArrowLeft');for(let i=0;i<5;i++)await key('ArrowUp');
  await key('Enter');await shot('04-사진');await seq('글로 장면 읽기','읽어 줘');await shot('05-낭독');
  await act(/(소리|음악) 끄기/);await shot('06-중단');
  await act('6초 영상');await wait(640);await shot('07-영상');
  await act('재생');await wait(850);await shot('07a-재생');await act('잠깐 멈춤');await shot('07b-멈춤');
  await align('tall');await key('Escape');await shot('08-닫기');
}];
for(const [id,chapter] of [['Y7','hail'],['Y8','locust'],['Y9','darkness']]){
  routes[id]=['preview.html',async({p,act,seq,shot,key,align,wait,read})=>{
    await seq('소리 끄기','최온 선택 화면 열기',/^8~10세/,'출발 준비 완료');
    await p.goto(base+'preview.html#palace-'+chapter);await wait(410);await shot('01-입구');
    for(let i=0;i<5;i++){
      if((await read()).items.some(it=>it[2]==='사진으로 살펴보기'))break;
      await act(it=>it[4].includes('onpaper'));
    }
    await shot('02-사진');await act('사진으로 살펴보기');await shot('03-직행');
    await key('Tab');await shot('04-다음');await align('tall');await key('Shift+Tab');await shot('05-세로');
  }];
}
routes.B9=['preview.html#palace-darkness',async({act,seq,shot,key,align,find})=>{
  await shot('01-입구');
  await act('두 거처 사진으로 살펴보기');await shot('02-어둠');
  await seq('웅크리고 앉은 아이','사진 남기기');await shot('03-아이');
  await act(it=>it[4].includes('onpaper'));await seq('아이를 바라보는 여인','사진 남기기');await shot('04-거처');
  await act('견주기');await find(it=>it[0]==='INPUT');await key('Home');await shot('05-밝은쪽');
  await align('tall');await key('End');await shot('06-어두운쪽');await key('Escape');await shot('07-닫기');
}];
routes.B10=['preview.html#passover-room',async({p,act,seq,shot,key,align,wait,find})=>{
  await seq('왼쪽 단서 살펴보기','자리 표시');await shot('01-단서');
  await seq('문 위쪽 살펴보기','왼쪽 기둥 살펴보기','오른쪽 기둥 살펴보기','식탁');
  await seq('뒤쪽 접시 살펴보기','왼쪽 접시 살펴보기','오른쪽 그릇 살펴보기','떠날 차림','오른발 살펴보기');
  await shot('02-발');await seq('휴와 차림 맞춰 보기','지팡이','발에 놓기');await shot('03-다시');
  await seq('지팡이','손에 놓기','신','발에 놓기','띠');await align('tall');await act('허리에 놓기','Space');
  await shot('04-완성');await key('Escape');await shot('05-관찰경');await act('방 전체 보기');
  await p.goto(base+'preview.html#palace-midnight');await wait(380);await shot('06-마지막밤');
  await seq('왼쪽 문설주의 표식','문 위의 표식','오른쪽 문설주의 표식');await act(it=>it[4].includes('onpaper'));
  await act(it=>it[4].includes('palace-option'));await act('마지막 밤 사진으로 살펴보기');await shot('07-사진');
  await act(/친구들과 잠시 쉬기$/);await shot('08-쉼');
  await find(it=>it[0]==='INPUT');await key('Home');await shot('09-시작');
  await align('wide');await key('End');await shot('10-끝');await act('돌아가기');await shot('11-돌아옴');
  await wait(1200);await shot('12-복귀후');await key('Tab');await shot('13-복귀Tab');
}];
routes.G=['expedition.html#guided',async({act,seq,shot,key,align,wait,read})=>{
  await seq('소리 켜기','소리 끄기','8~10세',/^애굽 일터로 출발/);await shot('01-입구');
  await seq('짚단','흙더미');await shot('02-흙');await align('tall');
  await seq('반죽','이기기','이긴 흙','나무틀');await shot('03-틀');
  await seq('나무틀 기울이기','맨땅','나무틀 기울이기','친구 손','벽돌','말림터');await shot('04-벽돌');
  await seq(/^다음 현장 · /,'누이 곁','갈대 틈');await shot('05-갈대');
  await seq(/^(관찰창|갈대)$/,'왼쪽 틈','굽은 길','그늘길','누이 곁','궁의 신하','누이가 데려온 어머니','바로의 딸');
  await shot('06-누이');await align('wide');await seq(/^다음 현장 · /,'떨기 곁에서 듣기','모세가 돌아간 애굽으로');
  await shot('07-관찰');await act('한 동작씩');await act('사진 찍기');await shot('08-촬영');
  await align('tall');
  for(const [name,steps] of [['왼쪽',7],['가운데',2],['오른쪽',4]]){
    for(let i=0;i<steps;i++)await act('한 동작씩');
    await seq(name,'사진 찍기');await shot('09-'+name);
  }
  const next=/^다음 현장 · /;
  await seq('강가 사진','마당 사진','부엌 사진',next,'집 안에서 기다리기','일행과 출발','뒤쪽 진영','바람 부는 물가');
  await align('wide');await seq('발자국 1','발자국 2','발자국 3');await shot('10-발걸음');
  await act('소고 치기');await wait(220);await act('소고 치기');await wait(540);await act('소고 치기');await shot('11-장단');
  await seq('2번 간격 바꾸기','1번 간격 바꾸기','내 장단 듣기');await wait(1800);
  await seq('친구에게 답장단 보내기','내 소고 가락 다시 치기');await wait(1600);await shot('12-답장단');
  await seq(next,'햇볕 길 두 걸음','햇볕 길 두 걸음','물통','햇볕','물통','친구 곁','모래 고개');
  await seq('그늘 샛길','그늘 길 한 걸음','햇볕 길 두 걸음','그늘 길 한 걸음','햇볕 길 두 걸음','샘 사진','엘림');
  await shot('13-샘');await align('tall');
  await seq(next,'산 아래 진영으로','금고리','금고리','진영','산길','조사 메모','산길','조사 메모','금고리');
  await seq('성막 지을 천을 모아 달라','앞서 인도할 신을 만들어 달라');await shot('14-조사');
  await seq(next,'하나님이 말씀하신 까닭','모세가 한 말 듣기','모세의 첫 간구','산 아래로 내려가기','먼 진영 소리 듣기');
  await seq('능선에서 듣기','내 추측 남기기','노랫소리 같다','진영을 내려다보기','떠드는 소리','눈으로 봄','떠드는 소리','귀로 들음');
  await seq('송아지와 춤추는 사람들','이튿날의 산길','다시 올라간 이유 기록');await shot('15-진영');
  await seq(next,'하늘 높이');let home='',camps=0;
  for(let i=0;i<9;i++){
    const scene=await read();if(scene.items.some(it=>next.test(it[2])))break;
    const up=scene.text.includes('떠오른다');
    if(home){
      await act(home);
      if(up){await seq('짐','길');home='';}
    }else{
      await act(up?'하늘 높이':'장막 위');
      home=camps++?'달 장막':'해 장막';await seq('짐',home);
    }
  }
  await shot('16-구름');await act(next);
  for(let i=1;i<=12;i++){
    await act(/^(그늘 길 한 걸음|일행과 천천히)$/);
    if(i===3)await act('벽돌 기록');
    if(i===6)await act('마당 사진');
    if(i===9){
      await act('야영 수첩 보기');const rhythm=await shot('17-야영');
      const pair=rhythm.text.match(/(짧게|길게) → (짧게|길게)/);await seq(pair[1],pair[2]);
    }
    if(i===12)await seq('짐','달 장막');
  }
  await shot('18-결과');
}];
routes.A=['preview.html',async({shot,key,act,seq,align,find})=>{
  await shot('01-시작');await key('Tab');await shot('02-초점');
  await seq('소리 끄기','온우 선택 화면 열기');await shot('03-온우');
  await act(/^8~10세/);await shot('04-연령');await act(/^휴 13살/,'Space');await shot('05-휴');
  await seq(/^온우 16살/,'출발 준비 완료');await shot('06-지도');
  await act(it=>it[4].includes('entry-kit-start'));await shot('07-등불');
  await find('#kit-stop');await key('End');await shot('08-끝');
  await align('tall');await find(it=>it[0]==='INPUT');await key('Home');await key('ArrowRight');await key('ArrowRight');
  await shot('09-등불세로');await act('등불 켜기');await shot('10-신호');
  await act('지도에서 확인');await shot('11-지도');
  await act('#campaign-open');await shot('12-원정');await key('Escape');await shot('13-닫기');
  await act('부품과 도감 보기');await shot('14-도감');await key('Escape');await shot('15-도감닫기');
  await act('돌아가기');await shot('16-돌아가기');
}];
routes.S=['preview.html#sinai',async({p,shot,key,seq,align,wait,act,find})=>{
  await shot('01-시작');await key('Tab');await shot('02-초점');
  const arrows=async(name,side,n,d)=>{
    await find(name);for(let i=0;i<n;i++)await key(side);
    for(let i=0;i<d;i++)await key('ArrowDown');
    await key('Enter');await wait(330);
  };
  await arrows(/^현장 카메라/,'ArrowLeft',7,3);await shot('03-장막');
  await wait(1300);await shot('03a-장막후');await key('Tab');await shot('03b-장막Tab');
  await arrows(/^필름 정렬/,'ArrowLeft',7,0);await shot('04-정렬');
  await arrows(/^현장 카메라/,'ArrowRight',7,5);await shot('05-백성');
  await act('멀리 선 백성 사진 붙이기');await shot('06-저장');
  await p.goto(base+'preview.html#tabernacle');await wait(460);await shot('07-성막');
  await seq('머문 진영에 표식 찍기','떠난 때','길 위의 행렬에 표식 찍기','타임머신 귀환 준비');
  await seq('최온의 톱니바퀴','톱니바퀴 홈','휴의 나침반 바늘','나침반 바늘 홈','온우의 등불 유리');
  await find('등불 유리 홈');await shot('07a-홈');await wait(1000);await shot('07b-홈후');
  await act('등불 유리 홈');
  await shot('08-사진');
  await act(/^시내산에서 찍은 내 사진/);await shot('09-사진첩');await align('tall');
  await seq('휴와 촬영 위치 찾기','온우와 촬영 위치 찾기');await shot('10-힌트');
  await seq('아래 오른쪽 · 촬영 위치 짚기','최현 박사에게 사진 건네기');await shot('11-전달');
  await act(/사진첩 열기$/);await shot('12-열기');await align('wide');
  await seq('온우','위 왼쪽에 장비 놓기','사진에 도장 찍기');await shot('13-빗나감');
  await seq('휴','아래 오른쪽에 장비 놓기','사진에 도장 찍기');await shot('14-도장');
  await key('Escape');await shot('15-사진첩닫기');await wait(1000);await shot('15a-사진첩후');
  await act(/사진첩 열기$/);await shot('15b-다시열기');
  await seq(/^내 수첩 산 앞/,'최온','가운데 왼쪽에 장비 놓기','사진에 도장 찍기');await shot('15c-두도장');
  await act('사진첩 닫기');await shot('15d-닫기단추');await key('Escape');await shot('16-연구실닫기');
}];
(async()=>{
  if(!base||!out||!log||requested.some(id=>!Object.hasOwn(routes,id)))
    throw Error('웹 주소 / 사진 폴더 / 기록 폴더 / 선택 범위 '+Object.keys(routes).join(' '));
  await fs.mkdir(out,{recursive:true});await fs.mkdir(log,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-webgl']});
  try{
    for(const id of requested.length?requested:Object.keys(routes))await test(browser,id,...routes[id]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
