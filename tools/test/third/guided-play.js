// 아홉 현장 화면만으로 진행. node tools/test/third/guided-play.js <증거 폴더> [판 HTML] [before|free|young|middle|older] [영상 폴더]
// GUIDE_STAND=1은 받침을 만들고 활용한다. GUIDE_SHORT=1은 G1, G2와 G3 입구(선택 시 받침 확인)까지만 측정한다.
// GUIDE_RIDGE=song|fight|skip은 산길에서 노랫소리·싸움·추측 건너뛰기와 그림 되짚기를 확인한다.
// GUIDE_KNOT=1은 11세 이상에서 마지막 짐 끈 선택·무늬 대조·등불·재방문을 확인한다.
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, watchOfflineRequests } = require('../game-server');
const [out, file = 'dist/expedition.html', age = 'free', video] = process.argv.slice(2);
const touch = age !== 'older', before = age === 'before';
const level = Math.max(0,['free','young','middle','older'].indexOf(age));
const stand=level && process.env.GUIDE_STAND==='1';
const quick=process.env.GUIDE_SHORT==='1';
const ridge=level && process.env.GUIDE_RIDGE;
const knot=level>1 && process.env.GUIDE_KNOT==='1';
const pattern=level===2?'네모':'원 다음 마름모';
const sign=level===2?'■':'●◆';
const ear=ridge && ridge!=='skip' && level>1 ? level===2?1:0 : -1;
const extra=Number(ear>=0);
const position=['왼쪽','오른쪽','가운데'][level-1];
const viewport = age === 'young' ? {width:320,height:568}
  : age === 'older' ? {width:1366,height:768} : {width:390,height:844};
const log = [], errors = [];
(async () => {
  fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({offline:true, viewport, hasTouch:touch, isMobile:touch,
      reducedMotion:age === 'young' ? 'reduce' : 'no-preference',
      recordVideo:video ? {dir:video, size:viewport} : undefined});
    const requests = watchOfflineRequests(ctx);
    ctx.on('weberror', e => errors.push(e.error().message));
    ctx.setDefaultTimeout(5500);
    ctx.setDefaultNavigationTimeout(30000);
    const p = await openOfflineBundle(ctx, file, '#guided');
    const session = age==='middle' ? await ctx.newCDPSession(p) : null;
    const by = name => p.getByRole('button', {name, exact:true});
    let chapter = 0, time = Date.now();
    const record = async name => {
      const state = await p.evaluate(() => ({
        title:document.querySelector('#game h1')?.textContent,
        hint:document.querySelector('.notice')?.textContent,
        task:document.querySelector('.panel h2')?.textContent,
        goal:document.querySelector('.meter')?.textContent,
        count:document.getElementById('count').textContent,
        overflow:document.documentElement.scrollWidth - innerWidth,
        collisions:[...document.querySelectorAll('.stage .pin')].flatMap((el,i,list)=>{
          const a=el.getBoundingClientRect(), area=el.closest('.stage').getBoundingClientRect();
          const issue = a.left < area.left || a.right > area.right || a.top < area.top || a.bottom > area.bottom;
          return (issue?[el.textContent+' 잘림']:[]).concat(list.slice(i+1).filter(other=>{
            const b=other.getBoundingClientRect();
            return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 &&
              Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
          }).map(other=>el.textContent+'+'+other.textContent));
        })
      }));
      log.push({chapter, ms:Date.now()-time, name, ...state});
      if (!before) assert(state.overflow <= 0, '가로 넘침 ' + name);
    };
    const choose = async name => {
      const b = by(name);
      if (session) {
        // 11~13세 터치의 탭과 끌기를 하나의 입력 세션으로 보낸다.
        await b.scrollIntoViewIfNeeded();
        const r = await b.boundingBox();
        const point = {x:r.x+r.width/2, y:r.y+r.height/2};
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        await p.waitForTimeout(80);
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await p.waitForTimeout(80);
      }
      else if (touch) await b.tap();
      else { await b.focus(); await p.keyboard.press(log.length % 2 ? 'Enter' : 'Space'); }
      await record(String(name));
    };
    const steps = async (...names) => { for (const name of names) await choose(name); };
    const pair = async (from,to,art=false) => {
      if (!session) return steps(from,to);
      const a = art?by(from).locator('svg'):by(from), b = art===true?by(to).locator('svg'):by(to);
      await a.scrollIntoViewIfNeeded();
      const [r,s]=await Promise.all([a.boundingBox(),b.boundingBox()]);
      const swipe = (type,t) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints:t==null?[]:[{x:(r.x+r.width/2)*(1-t)+(s.x+s.width/2)*t,
          y:(r.y+r.height/2)*(1-t)+(s.y+s.height/2)*t}]
      });
      await swipe('touchStart',0);
      for (let i=1;i<=8;i++) await swipe('touchMove',i/8);
      await swipe('touchEnd',null);
      await p.waitForTimeout(410);
      await record(from+' 끌기 → '+to);
    };
    const shot = async name => {
      if(ridge && chapter!==7 && name!=='산길수첩') return;
      if(knot && chapter<8) return;
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({path:path.join(out,'G'+chapter+'-'+name+'.png'),fullPage:true,timeout:30000});
    };
    const next = async () => {
      if (chapter) {
        assert.equal(await p.locator('#count').innerText(),chapter+'/9');
        await shot('기록');
      }
      console.log('G'+chapter,log.filter(e=>e.chapter===chapter).length,'입력',log.at(-1)?.title||'');
      chapter++;
      if (chapter === 1) await choose('애굽 일터로 출발 →');
      else await choose(/^다음 현장/);
      await shot('시작');
    };
    await shot('원정길');
    if (level) {
      await choose(['','8~10세','11~13세','14~19세'][level]);
      await shot('나이');
    }
    await next();
    if (stand || quick) {
      await choose('흙더미');
      if (stand) await pair('짚단','흙더미',true);
      else await steps('짚단','흙더미');
      await shot('반죽');
      if (stand) await pair('반죽','이기기',true);
      else await steps('반죽','이기기');
      await shot('채움');
      if (stand) await pair('이긴 흙','나무틀',true);
      else await steps('이긴 흙','나무틀');
    } else await steps('흙더미','짚단','흙더미','반죽','이기기','이긴 흙','나무틀');
    await shot('말림터');
    if (level) {
      await steps('나무틀 기울이기','맨땅');
      await shot('한쪽받침');
      await pair('나무틀 기울이기','친구 손',stand?'source':false);
      if (stand) {
        await shot('두손');
        await choose('강가에서 쓸 홈 파기');
        await shot('홈');
        await pair('짚대',position);
        assert(log.at(-1).hint.startsWith(position));
        await shot('받침');
      }
    }
    if (stand) await pair('벽돌','말림터',true);
    else await steps('벽돌','말림터');
    await next();
    await steps('누이 곁','갈대 틈');
    if (level) {
      await shot('관찰창');
      if (stand && !session) {
        await choose('관찰창');
        await shot('관찰중');
        await choose('왼쪽 틈');
      } else await pair('관찰창','왼쪽 틈');
      assert.match(log.at(-1).hint,/갈대 틈으로 상자가 보였다/);
      await shot('갈대');
      if (stand) {
        await choose('내 벽돌로 크게 보기');
        await shot('관찰대');
        await steps('관찰대 다리',level===1?'오른쪽':'왼쪽');
        assert(log.at(-1).hint.includes(position+' 홈'));
        await shot('미끄러짐');
        await p.reload();
        await choose('떠난 현장 이어가기 →');
        await pair('관찰대 다리',position);
        await shot('상자그림');
        await choose('강둑 길로 돌아가기');
        await steps('관찰 그림 다시 보기','강둑 길로 돌아가기');
      }
      if (level>1) {
        await steps('강둑','높은 둑','망원경','발걸음');
        await shot('높은둑');
        if (stand) {
          await choose('내 벽돌로 크게 보기');
          await pair('관찰대 다리',position);
          await shot('발걸음그림');
          await choose('강둑 길로 돌아가기');
        }
      }
    }
    await choose('굽은 길');
    await p.reload();
    await choose('떠난 현장 이어가기 →');
    await shot('강둑복귀');
    await steps('그늘길','누이 곁','궁의 신하','누이가 데려온 어머니','바로의 딸');
    await next();
    if (quick && !stand) {
      assert.equal(await p.locator('#count').innerText(),'2/9');
      assert.equal(await p.locator('.stage').getAttribute('data-field'),'frogs');
      assert.deepEqual(log.flatMap(s=>s.collisions),[]);
      assert.deepEqual(errors,[]);
      assert.deepEqual(requests,[]);
      console.log('G1~2 기본 경로 완료, G3 입구와 겹침 없음');
      return;
    }
    await steps('떨기 곁에서 듣기','모세가 돌아간 애굽으로');
    if (stand) {
      await choose('강가 받침에 관찰창 놓기');
      assert.equal(await p.locator('.guide-compare .reeds').count(),1);
      assert.match(await p.locator('.meter').innerText(),/왼쪽/);
      await shot('받침재사용');
      if (quick) {
        await p.locator('#journal').click();
        assert.equal(await p.locator('.entry .guide-bank-record figure').count(),level===1?1:2);
        assert.match(await p.locator('.entry .guide-model-record').innerText(),new RegExp(position+' 홈'));
        assert.deepEqual(log.flatMap(s=>s.collisions),[]);
        assert.deepEqual(errors,[]);
        assert.deepEqual(requests,[]);
        console.log('G1~2 모형과 관찰 그림, G3 받침 복원, 조작 겹침 없음');
        return;
      }
    }
    for (let i = 0; i < 3; i++) {
      await p.locator('.backdrop').evaluate(img => img.decode());
      if (level) {
        for (let j=0;j<[8,2,4][i];j++) await choose('한 동작씩');
      } else await steps('한 동작씩','한 동작씩');
      if (!i && touch) {
        await p.locator('.stage').tap({position:{x:14,y:45}});
        await choose('사진 찍기');
        assert.match(log.at(-1).hint,/벗어났다/);
      }
      await choose(level ? ['왼쪽','가운데','오른쪽'][i] : '가운데');
      await shot('사진'+(i+1));
      await choose('사진 찍기');
    }
    if (level) {
      await choose('부엌 사진');
      await shot('이동선');
      await steps('강가 사진','마당 사진','부엌 사진');
    }
    await next();
    await steps('집 안에서 기다리기','일행과 출발','뒤쪽 진영','바람 부는 물가','발자국 3','발자국 1','발자국 2','발자국 3');
    await shot('장단');
    if (level) { await choose('발걸음 다시 듣기'); await p.waitForTimeout(1100); }
    await steps('소고 치기','소고 치기','소고 치기');
    let savedSong, savedTent;
    if (level) {
      const beatMark=await p.locator('.meter').innerText();
      await steps('1번 간격 바꾸기','내 장단 듣기');
      assert.notEqual(await p.locator('.meter').innerText(),beatMark);
      savedSong=(await p.locator('.meter').innerText()).split('내 소고').at(-1).match(/짧게|길게/g);
      await shot('장단편집');
      await choose('친구에게 답장단 보내기');
    }
    await choose('내 소고 가락 다시 치기');
    await p.waitForTimeout(900);
    await next();
    await steps('햇볕 길 두 걸음','햇볕 길 두 걸음');
    if (!level) await choose('햇볕 길 두 걸음');
    await shot('열기');
    if (level) {
      await steps('물통','햇볕');
      if (level===3) await choose('나란히 그늘에서 쉬기');
      else await pair('물통','친구 곁');
    } else await choose('물을 나누고 쉬기');
    if (level) {
      await choose('모래 고개');
      if (level<3) {
        await shot('갈림길');
        await steps('그늘 샛길','그늘 길 한 걸음','햇볕 길 두 걸음');
      }
    }
    await steps('그늘 길 한 걸음','햇볕 길 두 걸음');
    if (level) {
      await steps('샘 사진','마라');
      await shot('엘림');
      await pair('샘 사진','엘림');
    }
    await next();
    await steps('산 아래 진영으로','진영','금고리','산길');
    if (level) {
      await steps('조사 메모','산길');
      await shot('그림자');
      await pair('조사 메모','금고리');
      if (level>=2) {
        await steps('이 기록을 금고리 앞에 붙이기','뒤 기록');
        await shot('산길기록');
        await choose('이 기록을 금고리 앞에 붙이기');
      }
      if (level===3) {
        await steps('진영','산길','금고리');
        await shot('시간표');
        await choose('진영');
      }
    }
    await choose('성막 지을 천을 모아 달라');
    await shot('조사');
    await choose('앞서 인도할 신을 만들어 달라');
    await next();
    await steps('하나님이 말씀하신 까닭','모세가 한 말 듣기','모세의 첫 간구','산 아래로 내려가기',
      '먼 진영 소리 듣기');
    if (ridge) await shot('능선');
    if (level) await choose('능선에서 듣기');
    if (extra) {
      const mark=ear?'능선 담기':'먼 자리 담기';
      await steps(mark,mark);
      assert.equal(await by(mark).getAttribute('aria-pressed'),'false');
      await choose(mark);
      assert.equal(await by(mark).getAttribute('aria-pressed'),'true');
      await shot('소리표식');
    }
    if (ridge!=='skip') await steps('내 추측 남기기',ridge==='fight'?'싸움 소리 같다':'노랫소리 같다');
    await choose('진영을 내려다보기');
    if (level) {
      await steps('떠드는 소리','눈으로 봄');
      await shot('두칸');
      for (const cards of [['떠드는 소리','귀로 들음'],['송아지와 춤','눈으로 봄'],['싸움이라는 추측','추측']].slice(0,level))
        await pair(...cards);
    }
    if (ridge) {
      const slider=p.getByRole('slider',{name:'산길 그림 앞뒤로 움직이기'}), report=p.locator('.ridge-kit [role=status]');
      assert.equal(await slider.inputValue(),String(3+extra));
      await shot('산길');
      if (level<=2) {
        await p.setViewportSize({width:568,height:320});
        await p.keyboard.press('Control+Home');
        await p.waitForFunction(()=>scrollY===0);
        const picker=await by('이 그림 담기').boundingBox();
        assert(picker.height>=44&&picker.y>=0&&picker.y+picker.height<=320,'가로 첫 화면에서 담기 단추가 잘림');
        await choose('이 그림 담기');
        assert.match(await report.innerText(),/직접 본 모습이에요. 앞서 소리를 들은 자리로/);
        const tip=await report.boundingBox();
        assert(tip.y+tip.height<=320,'가로 첫 화면에서 오답 단서가 잘림');
        await shot('가로오답');
        await p.setViewportSize(viewport);
      }
      const go=async target=>{
        const start=Number(await slider.inputValue());
        if(level===1){
          for(let i=0;i<Math.abs(start-target);i++) await choose(target>start?'뒤 그림':'앞 그림');
        } else if (level===2) {
          await slider.scrollIntoViewIfNeeded();
          const r=await slider.boundingBox();
          const move=(type,t)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{
            x:r.x+r.width*.05+17+(r.width*.90-34)*(start+t*(target-start))/(3+extra),y:r.y+r.height/2
          }]});
          await move('touchStart',0);
          for(let i=1;i<=8;i++) await move('touchMove',i/8);
          await move('touchEnd',null);
          await record('손잡이 밀기 → '+target);
        } else {
          await slider.press('Home');
          for(let i=0;i<target;i++) await slider.press('ArrowRight');
          await record('Home과 방향키 → '+target);
        }
        assert.equal(await slider.inputValue(),String(target));
        assert.ok((await slider.getAttribute('aria-valuetext')).startsWith(target+1+' / '+(4+extra)));
      };
      const matching=ridge==='fight'?1:2;
      const order=level===1?[0,3]:level===2?[0,matching,3]:ridge==='skip'?[3,1,2,0]:[3,matching,3-matching,0];
      await go(extra+(level===3?1:2));
      await choose('이 그림 담기');
      assert.match(await report.innerText(),level===3?/눈으로 보았어요/:/말을 나누기 전에 소리를 들은 자리/);
      assert.equal(await p.locator('.ridge-strip li').count(),0);
      await shot('엇갈림');
      for(const [n,scene] of order.entries()) {
        const target=extra && scene===0?ear:scene+extra;
        if(extra && scene===0) {
          await go(1-ear);
          await choose('이 그림 담기');
          assert.match(await report.innerText(),ear?/더 큰 소리 표식/:/더 작은 소리 표식/);
          await shot('다른자리');
        }
        if(n===1&&level>1&&ridge!=='skip'){
          assert.match(await p.locator('.ridge-kit strong').innerText(),/내 추측과 가까운 말/);
          await go(3-scene+extra);
          await choose('이 그림 담기');
          assert.match(await report.innerText(),scene===1?/여호수아가 먼저/:/대답한 사람/);
          await shot('다른말');
        }
        await go(target);
        await choose('이 그림 담기');
        assert.equal(await p.locator('.ridge-strip li').count(),n+1);
        await shot('조각'+n);
        if(!n){
          await p.reload();
          await choose('떠난 현장 이어가기 →');
          assert.equal(await slider.inputValue(),String(target));
          assert.equal(await p.locator('.ridge-strip li').count(),1);
          await shot('산길복원');
        }
      }
      assert.match(await p.locator('.ridge-kit strong').innerText(),/완성/);
      assert.deepEqual(await p.locator('.ridge-strip li span').allTextContents(),[...order].sort().map(i=>
        ['떠드는 소리','여호수아의 말','모세의 대답','직접 본 모습'][i]));
      assert.deepEqual(await p.locator('.ridge-strip li small').allTextContents(),[...order].sort().map(i=>
        ['출 32:17','출 32:17','출 32:18','출 32:19'][i]));
      await choose('돌판까지 넓게 보기');
      assert.equal(await slider.inputValue(),String(3+extra));
      await choose('진영 가까이 보기');
      await choose('문제로 바로 가기');
      assert.match(await p.locator('.feedback-row:focus').innerText(),/모세가 돌판을 깨뜨리기/);
    }
    await choose('싸우는 군대');
    await shot('분류');
    await steps('송아지와 춤추는 사람들','이튿날의 산길','다시 올라간 이유 기록');
    if(knot && session) await p.setViewportSize({width:320,height:568});
    await next();
    if (level) {
      await choose('하늘 높이');
      let home='', camps=0;
      for (let i=0;i<8 && await p.locator('.meter').count();i++) {
        const lifted = (await p.locator('.meter').innerText()).includes('떠오른다');
        if (home) {
          if (i===1) {
            await p.reload();
            await choose('떠난 현장 이어가기 →');
            await choose(knot?'해 장막':'달 장막');
            assert.match(log.at(-1).hint,/우리 짐이 없다/);
            await shot('첫표식');
          }
          if(knot && camps===2){
            await choose('달 장막');
            assert.doesNotMatch(log.at(-1).hint,/별 장막/);
            assert.ok(log.at(-1).hint.includes(pattern));
            await shot('지난자리');
            if(session) await pair('등불',home);
            else {
              await by('등불').press('ArrowRight');
              await record('등불 오른쪽');
            }
            assert.equal(await by(home).getAttribute('data-flag'),sign);
            await shot('등불');
          }
          if (level>1) {
            await choose('지난 야영 수첩 보기');
            if(knot) assert.ok(log.at(-1).hint.includes(home));
          }
          await choose(home);
          if (lifted) {
            await pair('짐','길');
            home='';
          }
          continue;
        }
        await choose(lifted ? '하늘 높이' : '장막 위');
        assert.match(log.at(-1).hint,/높이를 기록했다/);
        if (!i) { await steps('짐','길'); await shot('야영'); }
        home=knot ? (camps?'별 장막':'달 장막') : (camps?'달 장막':'해 장막');
        camps++;
        if(knot && camps===2){
          await choose('끈 무늬 바꾸기');
          await p.reload();await choose('떠난 현장 이어가기 →');
          assert.equal(await by('짐').locator('.guide-knot').innerText(),sign);
          await shot('끈고르기');
        }
        savedTent=home;
        await pair('짐',home);
      }
    } else {
      await steps('짐을 꾸려 떠나기','진을 치고 머물기','짐을 꾸려 떠나기');
      await shot('야영');
      await steps('진을 치고 머물기','짐을 꾸려 떠나기');
    }
    await next();
    for (let i = 0; i < 12; i++) {
      await choose(/^(그늘 길 한 걸음|일행과 천천히)$/);
      if (i === 2) await shot('첫야영');
      if (level && i%3===2) {
        if (i===2) {
          await choose('개구리 기록');
          await p.reload();
          await choose('떠난 현장 이어가기 →');
        }
        await shot('야영'+(i+1)/3);
        if(knot && i===11) {
          const note=await p.locator('.panel .feedback-row').innerText();
          assert.ok(note.includes(pattern));
          assert.doesNotMatch(note,/별 장막/);
          assert.equal(await by('짐').locator('.guide-knot').innerText(),sign);
          await pair('짐','달 장막');
          assert.doesNotMatch(log.at(-1).hint,/별 장막/);
          await shot('짐다른곳');
          await p.setViewportSize({width:568,height:320});
          if(session) await pair('등불',savedTent);
          else await choose('등불');
          assert.equal(await by(savedTent).getAttribute('data-flag'),sign);
          const hint=await by('야영 수첩 보기').boundingBox();
          assert(hint.y>=0 && hint.y+hint.height<=320,'가로 수첩 노출');
          await shot('짐비추기');
          await p.setViewportSize(viewport);
        }
        await choose('야영 수첩 보기');
        if(knot && i===11) assert.ok(log.at(-1).hint.includes('별'));
        if (i===2 && stand) assert.equal(await by('벽돌 기록').locator('.guide-model').count(),1);
        if (i===2) await choose('벽돌 기록');
        if (i===5) {
          await choose('강가 사진');
          if (level===3) await choose('부엌 사진');
          await choose('마당 사진');
          if (level>1) await choose('강가 사진');
        }
        if (i===8) {
          await choose('장단 들어 보기');
          await p.waitForTimeout(600);
          await choose(savedSong[0]==='짧게'?'길게':'짧게');
          await choose(savedSong[0]);
          await p.reload();
          await choose('떠난 현장 이어가기 →');
          await shot('장단재개');
          await choose(savedSong[1]);
        }
        if (i===11) {
          await pair('짐',savedTent==='해 장막'?'달 장막':'해 장막');
          await pair('짐',savedTent);
        }
      }
    }
    await shot('기록');
    await p.reload();
    await choose('완성한 수첩 열기');
    assert.equal(await p.locator('.entry').count(),9);
    assert.equal(await p.locator('.entry .photo-strip img').count(),3);
    if (level) {
      assert.equal(await p.locator('.entry .guide-stamp').count(),9);
      assert.equal(await p.locator('.entry .guide-sky img').count(),4);
      if(ridge){
        const book=p.locator('.entry').nth(6);
        assert.equal(await book.locator('.ridge-strip li').count(),level+1);
        if(extra) assert.equal(await book.locator('.ridge-place').innerText(),'내 소리 표식 · '+(ear?'능선':'먼 자리'));
        if(ridge==='skip') assert.doesNotMatch(await book.innerText(),/내 추측/);
        else assert.match(await book.innerText(),ridge==='fight'?/싸움 소리 같다/:/노랫소리 같다/);
        await book.scrollIntoViewIfNeeded();
        await shot('산길수첩');
      }
      if (stand) {
        assert.equal(await p.locator('.entry .guide-sky .guide-model').count(),1);
        assert.equal(await p.locator('.entry .guide-bank-record figure').count(),level===1?1:2);
      }
      const picture = p.locator('.entry .photo-strip img').first();
      assert.equal(await p.locator('.entry .guide-sky img').nth(1).getAttribute('src'),await picture.getAttribute('src'));
      const notes=await p.locator('.entry .guide-recall li').allTextContents();
      assert.equal(notes.length,4);
      assert.match(notes[0],/말림터/);
      assert.match(notes[1],/마당/);
      assert.ok(notes[2].includes(savedSong.join(' → ')));
      assert.ok(notes[3].endsWith(savedTent));
      if(knot) {
        assert.ok(notes[3].includes(pattern));
        assert.ok((await p.locator('.entry').nth(7).innerText()).includes(pattern));
      }
    }
    await p.locator('.entry').last().scrollIntoViewIfNeeded();
    await shot('수첩');
    await choose('닫기');
    if(knot) {
      await choose(/구름 아래 장막/);
      await steps('장막 위','끈 무늬 바꾸기','원정 첫 화면');
      await choose('완성한 수첩 열기');
      assert.ok((await p.locator('.entry').nth(7).innerText()).includes(pattern));
      assert.ok((await p.locator('.entry').nth(8).innerText()).includes(pattern));
      await choose('닫기');
    }
    await choose(/흙을 빚는 손/);
    await choose('원정 첫 화면');
    if (level) {
      await choose('자유');
      assert.equal(await p.locator('#count').innerText(),'0/9');
      await choose(['','8~10세','11~13세','14~19세'][level]);
    }
    await choose('완성한 수첩 열기');
    assert.equal(await p.locator('.entry').count(),9);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    const collisions = [...new Set(log.flatMap(s=>s.collisions))];
    console.log('G9 수첩 9장·사진 3장·재방문·오프라인,',log.length,'입력, 가로 넘침 최대',Math.max(...log.map(s=>s.overflow)),
      '무대 단추 겹침·잘림', collisions);
    if (!before) assert.deepEqual(collisions,[]);
    await ctx.close();
    if (video) await p.video().saveAs(path.join(video,'아홉현장-'+age+'.webm'));
  } finally {
    fs.writeFileSync(path.join(out,'조작기록.json'),JSON.stringify({viewport,age,errors,log},null,2));
    await browser.close();
  }
})().catch(e => {console.error(e);process.exitCode=1;});
