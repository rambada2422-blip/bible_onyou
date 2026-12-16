// 방향 선택과 기기 회전·멈춤·단계별 약속. node tools/test/third/crossing-turn.js <출력폴더>
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin,proxy} = require('../game-server');
const out=process.argv[2];
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try {
    const origin=await gameOrigin(browser);
    for (const [age,route,name] of [[0,'shelf','바위 그늘길'],[2,'open','트인 모랫길']]) {
      const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      const p=await ctx.newPage(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(7000);
      p.setDefaultNavigationTimeout(30000);
      await p.goto(origin+'/expedition.html');
      const by=id=>p.locator('#cx-'+id);
      const tap=name=>p.getByRole('button',{name,exact:true}).tap();
      const shot=async label=>{
        const clips=await p.evaluate(()=>{
          const controls=[...document.querySelectorAll('#cx-cover button,#cx-cover a,#cx-cover select,.cx-bar button,#cx-play button')]
            .filter(el=>el.offsetWidth&&el.offsetHeight);
          return controls.filter((b,i)=>{
            const r=b.getBoundingClientRect();
            return r.x<0||r.y<0||r.bottom>innerHeight+1||r.right>innerWidth+1||r.width<44||r.height<44||
              controls.slice(i+1).some(el=>{
                const q=el.getBoundingClientRect();
                return Math.min(q.right,r.right)>Math.max(q.left,r.left)+1&&Math.min(q.bottom,r.bottom)>Math.max(q.top,r.top)+1;
              });
          }).map(el=>el.textContent);
        });
        await p.screenshot({path:path.join(out,age+'-'+label+'.jpg'),quality:90});
        assert.deepEqual(clips,[],age+' '+label+' 잘림·겹침·44px 미만 '+clips.join('/'));
      };
      const rotate=async(width,height)=>{
        await p.setViewportSize({width,height});
        await p.waitForTimeout(200);
      };
      await p.evaluate(()=>document.fonts.ready);
      await p.locator('.cx-person').selectOption(String(age));
      await shot('01-세로입구');
      await rotate(568,320);
      await shot('02-가로입구');
      if (!age) await rotate(320,568);
      await by('sound').tap();
      await by('start').tap();
      await p.waitForFunction(()=>parseInt(document.querySelector('#cx-metres').textContent,10)<127,null,{timeout:14000});
      await p.keyboard.down('a');
      await p.waitForTimeout(1200);
      await p.keyboard.up('a');
      await shot('03-첫걸음');
      if (age===2) {
        await p.keyboard.press('q');
        await by('view').tap({position:{x:10,y:170}});
        await p.waitForTimeout(1900);
        await shot('04-관찰');
        await p.keyboard.press('q');
      }
      await p.getByRole('button',{name:'등불에 답하기'}).tap({timeout:16000});
      const fork=p.locator('.cx-branch.'+route);
      await fork.tap();
      await p.locator('.cx-branch[aria-pressed=true]').waitFor();
      await shot('05-갈림길');
      assert.equal(await fork.getAttribute('aria-pressed'),'true');
      await p.waitForFunction(label=>document.querySelector('#cx-place').textContent===label,name,{timeout:18000});
      await by('pause').tap();
      await tap('걸어온 길 보기');
      await shot('06-걸음');
      await tap('멈춘 길로 돌아가기');
      await tap('계속 걷기');
      await by('pause').tap();
      await rotate(820,1180);
      await shot('07-회전');
      const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.crossing.v1')));
      assert.equal(state.route,route);
      assert.equal(state.friend,age);
      assert(state.light);
      assert(!state.sound);
      if (age===2) assert(state.school);
      await p.reload();
      assert.equal(await p.locator('.cx-person').count(),0);
      await by('start').tap();
      assert.equal(await by('place').innerText(),name);
      await shot('08-이어걷기');
      assert.deepEqual(errors,[]);
      console.log(age,route,'회전·44px·등불·갈림길 직접 선택·잠시 멈춘 지도·복귀·동작 줄이기 합격');
      await ctx.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
