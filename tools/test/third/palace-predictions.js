// 8~10세 아홉째 첫 화면. 버튼을 누르거나 창을 내리기 전 두 선택지의 전체 면적과 실제 터치 중심을 확인한다.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const out=process.argv[2],before=process.argv.includes('--before');
async function visit(b,home,width,height,tier=0,tour=false){
  const page=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  const errors=[],name=width+'-'+height+'-t'+(tier+1)+(tour?'-원정':'');
  const q=s=>page.locator(s),key=k=>page.keyboard.press(k);
  const btn=name=>page.getByRole('button',{name,exact:true}),tap=name=>btn(name).tap();
  const shot=label=>out&&page.screenshot({path:path.join(out,name+'-'+label+'.jpg'),quality:92});
  const opts=q('.palace-option'),direct=q('.pf-direct-photo'),play=q('.palace-film-play'),mode=q('.palace-mode');
  const journal=q('.watch-journal-btn');
  const focused=n=>n.evaluate(el=>el===document.activeElement);
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).palace);
  page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(60000);
  page.on('pageerror',e=>errors.push(e.message));
  async function observe(label){
    await q('[data-darkness-view=sky] img').evaluate(n=>n.decode());
    await page.evaluate(()=>document.fonts.ready);
    const layout=await page.evaluate(()=>{
      const area=document.querySelector('.palace-scroll'),r=area.getBoundingClientRect();
      const rows=[...document.querySelectorAll('.palace-question,.palace-option,.pf-direct-photo,.palace-foot button,.watch-launch,.watch-journal-btn,.pf-music')].map(n=>{
        const b=n.getBoundingClientRect(),inside=area.contains(n),v=inside?r:{top:0,bottom:innerHeight};
        const disabledPrevious=n.matches('.palace-foot .plain:disabled');
        return {name:n.classList[0],disabledPrevious,y:Math.round(b.y),end:Math.round(b.bottom),height:Math.round(b.height),
          visible:b.width>0&&b.left>=0&&b.right<=innerWidth+.5&&b.y>=v.top-.5&&b.bottom<=v.bottom+.5&&
            // 원정 첫 장면의 이전만 disabled 및 pointer-events:none이다.
            (disabledPrevious||n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))};
      });
      return {start:area.scrollTop,height:Math.round(r.height),over:area.scrollHeight-area.clientHeight,
        overflow:Math.max(area.scrollWidth-area.clientWidth,document.scrollingElement.scrollWidth-innerWidth),rows};
    });
    console.log(name,label,JSON.stringify(layout));await shot(label);
    if(before)return;
    assert.equal(layout.overflow,0);
    assert.equal(layout.rows.filter(x=>x.name==='palace-option').length,2);
    if(!tier){
      assert.equal(layout.rows.filter(x=>x.disabledPrevious).length,tour?1:0);
      assert.equal(layout.start,0);assert.equal(layout.over,0);
      assert(layout.rows.every(x=>x.visible),JSON.stringify(layout.rows.filter(x=>!x.visible)));
      assert(layout.rows.filter(x=>x.name!=='palace-question').every(x=>x.height>=44));
      assert(layout.rows.filter(x=>x.name==='palace-option').every(x=>x.height>=46));
    }
  }
  try{
    await page.goto(home);
    if(tour){
      // 원정 검사만 앞선 여덟 장 완료를 준비한다. 아홉째의 예상·사진·탐험 기록은 비워 둔다.
      await page.evaluate(()=>{
        const done={blood:true,frogs:true,gnats:true,flies:true,livestock:true,boils:true,hail:true,locusts:true};
        localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:0,sound:false,slots:{0:{done,note:{},at:'darkness',departed:false}}}));
        const {id:tier,char}=BO.content.tiers[0];
        localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier,char,done:{},cards:[],notes:{},routed:false}));
      });
      await page.reload();await q('#campaign-open').tap();await q('#campaign-continue').tap();
      await observe('01-첫화면');assert.equal(await mode.count(),0);
      if(!before){
        await play.tap();assert(await focused(opts.first()));
        await opts.last().tap();await observe('02-고른뒤');
        await direct.tap();await q('[data-darkness-view=room]').waitFor();await q('.palace-foot .onpaper').tap();
        await q('.palace-tour-need').waitFor();assert(await q('[data-darkness-view=room]').isVisible());
        await shot('03-촬영전기다림');
      }
      assert.deepEqual(errors,[]);console.log(name,'원정 확인');return;
    }
    await tap('소리 끄기');await tap(['최온','휴','온우'][tier]+' 선택 화면 열기');
    await q('.tier').nth(tier).tap();await tap('출발 준비 완료');await q('.entry-kit-start').waitFor();
    await page.goto(home+'#palace-darkness');
    await observe('01-첫화면');
    if(!tier){
      await mode.tap();await observe('02-묶어읽기');
      if(width===320||width===360){
        // 단독 ‘글로 이어 보기’는 원정과 달리 왕궁 대화를 바로 연다.
        await tap('글로 이어 보기');
        const turns=q('.palace-turns button');
        for(const i of [0,1,2]){
          if(i)await turns.nth(i).tap();
          const report=await q('.young-line').evaluate(line=>{
            const list=['.palace-turns','.young-bar','.young-line','.young-bar button','.young-full summary'];
            const area=line.closest('.palace-scroll'),frame=area.getBoundingClientRect();
            return {top:area.scrollTop,over:area.scrollHeight-area.clientHeight,cut:list.filter(s=>{
              const n=area.querySelector(s),r=n.getBoundingClientRect();
              return r.top<frame.top-.5||r.bottom>frame.bottom+.5||r.right>innerWidth+.5||r.left<0;
            })};
          });
          console.log(name,'묶음',i,JSON.stringify(report));await shot('대화'+i);
          if(!before)assert.deepEqual(report.cut,[]);
        }
        await turns.first().tap();await q('.palace-foot .plain').tap();
        await opts.last().waitFor();
      }
      if(before)return;
      if(width===320||width===568){
        await q('.watch-launch').press('Enter');await q('.watch-spot').first().tap();
        await tap('다음 일 예상하기');await q('.watch-guess').first().tap();
        await tap('그 뒤의 기록');await tap('두 장면을 일지에 잇기');await key('Escape');
        await q('.watch-launch').filter({hasText:'발견 다시 보기'}).waitFor();
        await observe('02b-발견뒤');
      }
      await journal.press('Enter');await q('.watch-dialog[open]').waitFor();
      await key('Escape');await q('.watch-dialog[open]').waitFor({state:'detached'});assert(await focused(journal));
      await key('Tab');assert(await focused(q('.pf-music')));
      await key('Tab');assert(await focused(opts.first()));await key('Enter');assert(await focused(play));
      await opts.last().tap();assert.equal(await opts.last().getAttribute('aria-pressed'),'true');
      await observe('03-고른뒤');
      const s=await stored();assert.equal((s.darknessVisit||s).filmGuesses[8],1);
      await page.reload();await observe('04-복귀');
      assert.equal(await opts.last().getAttribute('aria-pressed'),'true');
      if(width===320||width===568)assert((await stored()).watchNotes[8].done);
      if(width===320){
        await play.tap();const v=q('.palace-picture video');await v.waitFor();
        await page.waitForFunction(()=>document.querySelector('.palace-picture video')?.currentTime>.1);
        assert(await v.evaluate(n=>n.muted&&n.controls&&n.duration>50));
        await shot('05-영상');await page.reload();await direct.waitFor();
      }
      await opts.last().focus();await key('Tab');assert(await focused(direct));await key('Enter');
      await q('[data-darkness-view=room]').waitFor();await shot('06-사진');
      assert(await focused(q('.palace-picture .pf-pin').first()));
      await key('Enter');await tap('사진 남기기');
      const marks=(await stored()).darknessMarks;assert.equal(marks.room.length,1);
      await page.reload();await q('[data-darkness-view=room]').waitFor();
      assert.deepEqual((await stored()).darknessMarks,marks);await shot('07-손저장');
    }else if(!before){
      assert.equal(await direct.count(),0);await opts.last().tap();await tap('두 거처 사진으로 살펴보기');
      await q('[data-darkness-view=room]').waitFor();
    }
    assert.deepEqual(errors,[]);console.log(name,'통과');
  }catch(e){
    await shot('중단');console.error(errors,(await q('body').innerText()).slice(-340));throw e;
  }finally{await page.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const url=process.env.PALACE_ORIGIN;
    const home=url?url.replace(/\/$/,'')+'/preview.html':(await gameOrigin(b))+'/index.html';
    for(const row of [[320,568,0,true],[320,568],[360,640],[390,844],[568,320],[320,568,1],[320,568,2]]){
      if(!process.env.PALACE_WIDTH||row[0]===+process.env.PALACE_WIDTH)await visit(b,home,...row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
