'use strict';
// 원배포와 통합판의 실제 입력을 센다. 새 브라우저 저장에서 시작한다.
// node tools/test/third/age-actions-palace.js 증거폴더 회차 [이전,이후] [열장,묶음,필수,선택,직전] [0,1,2]
// node tools/test/third/age-actions-palace.js 증거폴더 집계 회차이름 ...
// PALACE_PORT는 재검용 통합판 포트다. PALACE_PROBE=7~11은 부분 시험이라 집계에서 뺀다.
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const [out,run='run',sides='이전,이후',types='열장,묶음,필수,선택',tiers='0,1,2']=process.argv.slice(2);
if(!out)throw Error('증거 루트와 새 회차 이름을 지정하세요.');
const root='10팀-왕궁입력';
const port={이전:4182,이후:+(process.env.PALACE_PORT||4190)};
const actor=['최온','휴','온우'];
const progress='진행',hands='손과제',choice='선택',recovery='오류복구',other='기타';
const categories=[hands,choice,progress,recovery,other];
const folder=path.join(out,'자동검사기록',root,run);
fs.mkdirSync(folder,{recursive:true});
const save=(file,data)=>fs.writeFileSync(path.join(folder,file+'.json'),JSON.stringify(data,null,2));
function total(a){return {입력:a.length,...Object.fromEntries(categories.map(c=>[c,a.filter(x=>x.kind===c).length]))};}
async function one(browser,side,mode,age){
  const key=[side,mode,age].join('-');
  const url='http://127.0.0.1:'+port[side]+'/bible_onyou/preview.html';
  const dest=path.join(out,side==='이전'?'개선전증거':'개선후증거',root,run,mode+'-'+age);
  fs.mkdirSync(dest,{recursive:true});
  const ctx=await browser.newContext({viewport:{width:390,height:844},locale:'ko-KR',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const p=await ctx.newPage(), errors=[],log=[],pics=[],route=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(9000);p.setDefaultNavigationTimeout(65000);
  const newSite=side==='이후',all=mode==='선택',book=['열장','묶음','직전'].includes(mode);
  const button=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first();
  const visible=name=>button(name).isVisible();
  const next=p.locator('.palace-foot button.onpaper:visible').first();
  const options=p.locator('.palace-option:visible');
  let chapter='준비';
  const details=async()=>p.evaluate(()=>({
    text:document.body.innerText.replace(/\n+/g,' / ').slice(-720),
    actions:[...document.querySelectorAll('a,button,summary,input,[role=button]')].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden')
      .map(e=>(e.disabled?'!':'')+(e.getAttribute('aria-label')||e.innerText||e.title||e.type||e.textContent||'작업대').replace(/\s+/g,' ').slice(0,60)),
    overflow:document.documentElement.scrollWidth-innerWidth
  }));
  async function shot(name){
    const file=path.join(dest,name+'.jpg');
    await p.screenshot({path:file,quality:80,timeout:45000});
    pics.push({file:path.relative(out,file),at:log.length});
  }
  async function go(hash=''){
    if(p.url()!=='about:blank')await p.goto('about:blank');
    await p.goto(url+hash,{waitUntil:'domcontentloaded'});
    await p.locator('button:visible').first().waitFor({timeout:60000});
    await p.evaluate(()=>document.fonts.ready);
    route.push({at:log.length,url:p.url(),screen:await details()});
  }
  async function tap(which,kind=hands,tag='',gesture){
    const b=typeof which==='string'||which instanceof RegExp?button(which):which;
    await b.waitFor();
    const label=await b.evaluate(e=>(e.getAttribute('aria-label')||e.innerText||e.title||e.type||e.textContent||'작업대').replace(/\s+/g,' ').trim().slice(0,90));
    const v={id:log.length+1,chapter,kind,label,tag,action:gesture?'밀기':'터치'};
    if(gesture)await gesture(b);
    else if(chapter==='P10'&&!newSite&&kind===hands){
      // 이전 판의 관찰경에서는 보이는 그림이 타점 위에서 터치 이벤트를 받는다.
      const r=await b.boundingBox();
      v.point=[r.x+r.width/2,r.y+r.height/2];
      assert(v.point[0]>0&&v.point[0]<390&&v.point[1]>0&&v.point[1]<844);
      await p.touchscreen.tap(...v.point);
    } else await b.tap();
    log.push(v);
    v.after=await details();
    return v;
  }
  const turn=async()=>{
    if(await next.isDisabled()&&await visible(/^“/)){
      const lines=await p.getByRole('button',{name:/^“/}).allInnerTexts();
      for(const i of (mode==='필수'?[0,2,3]:[0,1,2,3])){
        const kind=i===2&&mode!=='필수'?recovery:hands;
        await tap(lines[i].trim(),kind,'말 조각');
        await tap(p.getByRole('button',{name:i<2?/^바로가 남기라고 한 것/:/^모세의 대답/}).last(),kind,'말 놓기');
      }
      await shot('P9-말조각');
    }
    return tap(next,progress);
  };
  async function read(){
    const seen=new Set();
    let finished=false;
    for(let k=0;k<70;k++){
      const n=+(await p.locator('.palace-chapter').innerText()).split('/')[0].trim();
      assert(n>=1&&n<=10);
      chapter='왕궁'+n;
      if(!seen.has(n)){
        seen.add(n);
        if(n===1&&mode==='묶음')await tap('묶어 읽기',other,'읽기 전환');
        if([1,6,9,10].includes(n))await shot('읽기-'+n);
      }
      if(await options.count()){
        if(await next.isDisabled()){
          // 직전 모드에서만 세 차례 모두 한 번 틀리는 경로를 재생한다.
          // 나머지는 첫째부터 시도하고 오답 뒤의 재입력은 복구로 센다.
          for(let i=0;i<await options.count()&&await next.isDisabled();i++){
            const index=mode==='직전'&&n!==2&&i<2?1-i:i;
            const row=await tap(options.nth(index),i?recovery:choice,'추리');
            row.result=await next.isDisabled()?'오답':'정답';
          }
        } else await tap(options.first(),choice,'예상');
      }
      const end=(await next.innerText()).trim()==='이야기 마치기';
      await turn();
      if(end){finished=true;break;}
    }
    assert(finished&&seen.size===10);
    if(mode==='직전')assert.equal(log.filter(a=>a.result==='오답').length,3);
    await shot('읽기-끝');
  }
  let exception;
  try {
    await go();
    if(await visible('소리 끄기'))await tap('소리 끄기',other);
    await tap(newSite?actor[age]+' 선택 화면 열기':'탐험 시작',other);
    await tap(p.locator('.tier').nth(age),other);
    if(!newSite)await tap(new RegExp('^'+actor[age]),other);
    await tap('출발 준비 완료',other);
    await shot('나이');
    if(book){await go('#palace');await read();}
    else await fields();
    assert.deepEqual(errors,[]);
  } catch(e){
    exception=e.message;
    await shot('중단').catch(()=>{});
    console.log('중단',key,chapter,exception.slice(0,240),(await details()).actions.join(' / '));
  } finally{
    const actions=log.filter(a=>a.chapter!=='준비');
    const report={side,mode,age,url,from:+(process.env.PALACE_PROBE||6),version:browser.version(),exception,errors,route,pics,log,total:total(actions),chapters:{}};
    for(const chapter of new Set(actions.map(a=>a.chapter)))report.chapters[chapter]=total(actions.filter(a=>a.chapter===chapter));
    save(key,report);
    await ctx.close();
    console.log(key,report.total);
  }
  if(exception)throw Error('중단 '+key);

  async function fields(){
    const enter=async n=>tap(n,choice,'활동 열기');
    const close=async n=>tap(n,other,'활동 닫기');
    const steps=async(...names)=>{for(const name of names)await tap(name);};
    const photo=async()=>{
      await tap(options.first(),choice,'예상');
      if(await visible(/사진으로 살펴보기/))await enter(/사진으로 살펴보기/);
      else {
        const row=await tap(/영상 보기 ·/,choice,'현장 영상');
        const start=Date.now();
        await p.waitForTimeout(1300);
        await shot(chapter+'-영상');
        const end={P7:/관측창 물방울 닦기|흔적 찍기/,P8:/서쪽으로 기록|한 칸 따라가기/,P9:/벽에 기댄 사람/};
        await button(end[chapter]).waitFor({timeout:135000});
        row.waitMs=Date.now()-start;
        row.arrived=await details();
      }
    };
    const skip=async n=>{for(let i=0;i<n;i++)await turn();};
    const check=async n=>{
      const ch=await p.locator('.palace-chapter').innerText();
      assert.equal(+ch.split('/')[0],n);
    };
    const openPhoto=async n=>{
      chapter='P'+n;await check(n);
      await shot(chapter+'-입구');
    };
    const drag=async (target,from,to,y=.5)=>{
      await tap(target,hands,'그림 안에서 밀기',async loc=>{
        await loc.scrollIntoViewIfNeeded();
        const r=await loc.boundingBox(),cdp=await ctx.newCDPSession(p);
        const send=(type,t)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{x:r.x+r.width*(from+(to-from)*t),y:r.y+r.height*y}]});
        await send('touchStart',0);
        for(let i=1;i<=8;i++)await send('touchMove',i/8);
        await send('touchEnd');await cdp.detach();
      });
    };
    const from=Number(process.env.PALACE_PROBE||6);
    if(from<=6){
      await go('#palace-kiln');
      await openPhoto(6);
      if(all){
        for(const item of [/재더미 확대/,/두 손.*확대/]){
          const zoom=p.locator('summary:visible').filter({hasText:item}).first();
          await tap(zoom,other,'확대 열기');
          await tap(zoom,other,'확대 닫기');
        }
        await photo();
        await tap('화덕 곁의 재더미');
        await tap('다음 사진',progress);
        await steps('팔을 감싸 쥔 사람','내려놓은 연장');
        await tap('다음 사진',progress);
        await tap('가축의 옆구리');await shot('P6-가축');
      }
      await turn();
      if(all)await tap('바로의 반응');
      await turn();
    }else if(from===7)await go('#palace-hail');
    if(from<=7){
      await openPhoto(7);
      if(all){
        await enter('문간의 가축 살펴보기');await close('닫기');
        await enter('작업대 살피기');
        if(newSite&&await p.locator('.hail-bench-svg').isVisible())await drag(p.locator('.hail-bench-svg'),.26,.70,.45);
        else await steps('접힌 천 집기','등불 둘레에 천 두르기');
        await shot('P7-천');await close('문간으로');
      }
      await turn();
      if(all){
        await photo();
        if(await visible('관측창 물방울 닦기'))await tap('관측창 물방울 닦기');
        for(let i=0;i<3;i++){
          if(i===2)await turn();
          await tap(/^(찾아 줘|단서 따라가기)$/,other,'위치 힌트');await tap('흔적 찍기',hands,'사진 촬영');
          if(i===0&&await visible('6초 영상')){
            await enter('6초 영상');
            await shot('P7-짧은영상');await close('장면 건너뛰기');
          }
        }
        await shot('P7-고센');
      }
      await skip(3);
      if(all&&await visible('바로 보기'))await tap('바로 보기');
      await turn();
    }else if(from===8)await go('#palace-locust');
    if(from<=8){
      await openPhoto(8);
      await skip(3);
      if(all){
        if(await visible('한 칸 따라가기'))for(let i=0;i<4;i++)await tap('한 칸 따라가기',hands,'방향 이동');
        await photo();
        if(await visible('서쪽으로 기록')){
          await tap('서쪽으로 기록');await turn();
        }
        for(const n of ['잎이 사라진 줄기','빈 수확 바구니']){
          await tap(n);await p.waitForTimeout(500);
          if(await visible('밭 전체 다시 보기'))await close('밭 전체 다시 보기');
        }
        await shot('P8-밭');await turn();
        if(await visible('동쪽으로 기록')){
          await tap('동쪽으로 기록');
          if(!await visible('바람 견주기'))await tap('동쪽으로 기록');
          await enter('바람 견주기');
          await shot('P8-대조');
          await wind();
        }
      }
      await turn();
      if(all&&await visible('바로 보기'))await tap('바로 보기');
      await turn();
    }else if(from===9)await go('#palace-darkness');
    if(from<=9){
      await openPhoto(9);
      if(all){
        await photo();
        await steps('벽에 기댄 사람','사진 남기기');await turn();
        await steps('아이를 바라보는 여인','사진 남기기');
        if(await visible('견주기')){
          await enter('견주기');await drag(p.getByRole('slider').last(),.15,.93);
        }
        if(await visible('사진으로 돌아가기')){await shot('P9-겹침');await close('사진으로 돌아가기');}
        await tap(/표식 놓기/);await shot('P9-두집');
      }
      await skip(3);
      await shot('P9-끝');
      await turn();await check(10);
      }
      if(from<=10){
      chapter='P10';
      await go('#passover-room');await shot('P10-입구');
      if(all||!(await visible(/관찰을 건너뛰고/)))await room();
      else await tap(/관찰을 건너뛰고/,progress);
      await shot('P10-밤');
    }
    chapter='P11';
    await go('#palace-midnight');
    await check(10);
    await shot('P11-입구');
    if(all)await steps('왼쪽 문설주의 표식','문 위의 표식','오른쪽 문설주의 표식');
    await turn();
    if(all){
      await photo();
      if(await visible(/친구들과 잠시 쉬기/)){
        await enter(/친구들과 잠시 쉬기/);
        await tap(age===2?'휴':'온우',choice);
        await drag(p.getByRole('slider').last(),.1,.85);
        await shot('P11-밤');await close('돌아가기');
      }
      await turn();
    }
    await turn();await turn();
    if(all)await tap(options.nth(1),choice,'추리');
    if(await next.isDisabled())await tap(options.first(),all?recovery:choice,'추리');
    await shot('P11-명령');
    if(all&&await visible('세 친구 짐 꾸리기')){
      await enter('세 친구 짐 꾸리기');
      await tap(p.locator('[data-pack-start]'),progress,'짐 묶기 시작');
      for(let i=0;i<6&&!await p.locator('[data-pack-route]').count();i++){
        const tie=p.locator('[data-pack-tie][data-pack-window="open"]');
        await tie.waitFor({timeout:25000});
        await tap(tie,hands,'신호에 맞추기');
        await p.waitForTimeout(350);
      }
      await p.locator('[data-pack-route]').first().waitFor();
      await shot('P11-짐');
    }
    await turn();
    if(all)await steps('사람들 곁의 가축','오른쪽 살피기','어른과 함께 걷는 아이들');
    await shot('P11-행렬');
    assert.match(await next.innerText(),/이야기 마치기|하던 재앙으로 돌아가기|탐험 입구/);
    await turn();
    await shot('끝');
    async function room(){
      await enter('왼쪽 단서 살펴보기');
      if(all&&await visible('자리 표시'))await tap('자리 표시',other,'위치 힌트');
      await tap('문 위쪽 살펴보기');if(all)await steps('왼쪽 기둥 살펴보기','오른쪽 기둥 살펴보기');
      await tap('식탁',choice);
      await tap('뒤쪽 접시 살펴보기');if(all)await steps('왼쪽 접시 살펴보기','오른쪽 그릇 살펴보기');
      await tap('떠날 차림',choice);
      await tap('오른발 살펴보기');if(all)await steps('손 살펴보기','허리 살펴보기','왼발 살펴보기');
      if(all&&await visible('휴와 차림 맞춰 보기')){
        await enter('휴와 차림 맞춰 보기');
        await steps('지팡이','손에 놓기','신','발에 놓기','띠','허리에 놓기');
        await shot('P10-차림');await close('관찰경으로');
      }
      await close('방 전체 보기');
      await shot('P10-완성');
      await tap(/그 밤의 기록|그날 밤|그 밤으로/,progress);
    }
    async function wind(){
      const cards=p.locator('.wind-card');
      await tap(cards.nth(0),choice,'첫 추정');
      if((await details()).text.includes('다시 찾아'))await tap(cards.nth(1),recovery,'방향 정정');
      await tap(cards.nth(0),choice,'두 번째 추정');
      await shot('P8-맞춤');await close('사진으로 돌아가기');
    }
  }

}
// 해당 회차 이름으로 시작하는 결과를 다시 모아 TSV로 낸다. 중단 및 부분 탐색은 제외한다.
function aggregate(){
  const tsv=rows=>rows.map(r=>r.map(v=>String(v??'').replace(/[\r\n\t]+/g,' ')).join('\t')).join('\n')+'\n';
  const table=[['회차','포트','판','읽기','나이','구간','입력',...categories]];
  const touches=[['회차','포트','판','읽기','나이','순번','구간','종류','조작','단추','설명','결과','동영상대기ms','증거 파일']];
  const files=[];
  const accepted=new Set(process.argv.slice(4));
  for(const name of fs.readdirSync(path.dirname(folder))){
    if(!accepted.has(name))continue;
    const dir=path.join(path.dirname(folder),name);
    for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){
      const trial=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
      if(trial.exception||trial.errors.length||trial.from>6||trial.route[1].url.endsWith('#passover-room'))continue;
      if(!trial.pics.every(x=>fs.existsSync(path.join(out,x.file))))throw Error('증거 부재 '+name);
      const tag=[name,new URL(trial.url).port,trial.side,trial.mode,['8~10','11~13','14~19'][trial.age]];
      const data=trial.log.filter(t=>t.chapter!=='준비');
      // 초기 ‘읽기2’ 측정에서 두 번째 말 조각 오답 뒤의 정정 한 쌍을 따로 식별했다.
      const q=data.filter(x=>x.tag==='말 조각'||x.tag==='말 놓기');
      if(q.length===8&&q[3].after.text.includes('앞부분에 있어요')){
        q[4].kind=recovery;q[5].kind=recovery;q[3].result='오답';q[5].result='정정';
      }
      for(const a of data){
        const file=trial.pics.find(pic=>pic.at===a.id)?.file||'';
        touches.push([...tag,a.id,a.chapter,a.kind,a.action,a.label,a.tag,a.result,a.waitMs,file]);
      }
      for(const chapter of ['전체',...Object.keys(trial.chapters)]){
        const nums=total(chapter==='전체'?data:data.filter(a=>a.chapter===chapter));
        assert.equal(nums.입력,categories.reduce((n,c)=>n+nums[c],0));
        table.push([...tag,chapter,nums.입력,...categories.map(c=>nums[c])]);
      }
      files.push(path.relative(out,path.join(dir,f)));
    }
  }
  for(const [label,data] of [['구간별',table],['입력별',touches]])fs.writeFileSync(path.join(folder,label+'.tsv'),'\ufeff'+tsv(data));
  save('집계대상',files);
  console.log(tsv(table.filter(x=>x[5]==='전체')));
}

(async()=>{
  if(run==='집계'){aggregate();return;}
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  try {
    for(const age of tiers.split(',').map(Number))for(const mode of types.split(','))for(const side of sides.split(',')){
      if(mode==='묶음'&&side==='이전')continue;
      await one(browser,side,mode,age);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
