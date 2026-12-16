// 세 나이별 실제 버튼과 터치로 소고 장단을 남겨 본다. 저장과 게임 시계는 바꾸지 않는다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const path=require('node:path');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try {
    const origin=process.env.SEA_ORIGIN||await gameOrigin(b),url=origin+'/preview.html#';
    console.log('장단 수첩',origin,b.version());
    const specifications=[[390,844,3],[320,568,5],[1024,700,7]];
    for(const [age,[width,height,n]] of specifications.entries()){
      if(process.argv[2]&&Number(process.argv[2])!==age)continue;
      const p=await b.newPage({viewport:{width,height},hasTouch:true,reducedMotion:age===1?'reduce':'no-preference'});
      p.setDefaultTimeout(16000);
      // 실제 Web Audio 발진기의 시작 횟수만 센다. 타이밍, 음량, 재생은 건드리지 않는다.
      await p.addInitScript(()=>{
        const start=OscillatorNode.prototype.start;window.shoreHits=0;
        OscillatorNode.prototype.start=function(...args){window.shoreHits++;return start.apply(this,args);};
      });
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      const btn=name=>p.getByRole('button',{name,exact:true});
      const hit=async name=>age===2?btn(name).press('Enter'):btn(name).tap();
      const shot=async label=>{
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'장단-'+width+'-'+label+'.jpg'),quality:88});
        assert.equal(await p.locator('.rs-songbook').evaluateAll(ds=>ds.some(d=>d.scrollWidth>d.clientWidth+1)),false);
      };
      const labels=['둥 가운데','챙 가장자리','쉼 한 박 쉬기'];
      const line=[0,2,1,0,1,2,0].slice(0,n);
      const key=i=>hit(labels[i]);
      const saved=p.locator('.rs-song-row .ink');
      const modal=p.locator('.rs-songbook');
      const leave=async()=>{await modal.getByRole('button',{name:'닫기'}).tap();await modal.waitFor({state:'detached'});};
      await p.goto(url+'pillar');await p.locator('.tier').nth(age).tap();await hit('출발 준비 완료');
      await p.goto(url+'redsea-drum');
      const mute=p.locator('.rs-nav [data-muted]').first();
      if(age!==0){
        if(await mute.innerText()==='음악 듣기')await mute.tap();
        if(await mute.getAttribute('data-muted')==='false')await btn('음악 끄기').tap();
        assert.equal(await mute.getAttribute('data-muted'),'true');
      }
      console.log(width,height,'무음',await mute.getAttribute('data-muted'));
      for(const name of ['가운데 치기','가장자리 치기','가운데 치기'])await hit(name);
      await btn('내 장단 만들기').scrollIntoViewIfNeeded();await shot('01-진입');await hit('내 장단 만들기');
      assert.equal(await p.locator('.rs-song-row span').count(),n);
      await key(1);await hit('한 박 지우기');assert.equal(await saved.count(),0);
      await key(0);await shot('02-첫박');await leave();await p.reload();
      await hit('내 장단 이어 만들기');assert.equal(await saved.count(),1);
      for(const k of line.slice(1))await key(k);
      await hit('사진 바꾸기');await shot('03-쓰기');await hit('사진에 장단 남기기');
      await p.locator('.rs-song-row .lit').waitFor();await shot('04-화답');
      await hit('친구 따라 치기');await btn('한 번 더 듣기').waitFor();
      await key(1);assert.match(await p.locator('.rs-song-hint').innerText(),/둥/);
      assert.equal(await saved.count(),0);await shot('05-재도전');
      for(const k of line)await key(k);
      await btn('장단 재생').waitFor();
      const hits=await p.evaluate(()=>window.shoreHits);
      console.log('다시 열고 장단 만들기·화답 중 악기 발진기 시작',hits);
      if(age===0)assert(hits>0);else assert.equal(hits,0);
      await shot('06-완료');await leave();
      assert.equal(await p.locator('.rs-beats .struck').count(),3);
      await hit('홍해 탐험 일지 열기');await p.reload();await hit('내 장단 다시 열기');
      assert.equal(await saved.count(),n);assert.match(await modal.innerText(),/화답을 마쳤어요/);
      assert.match(await modal.innerText(),/건너편 기슭/);
      await shot('07-일지');await leave();
      await p.goto(url+'miriam-record');await hit('미리암이 있는 물가로');await hit('내 장단 다시 열기');
      await shot('08-수첩');assert.equal(await saved.count(),n);await leave();
      assert.equal(await p.locator('.cr-count').innerText(),'내 장단 0 / 3');
      assert.deepEqual(errors,[]);console.log('통과',n,'박 · 이동 · 재개 · 오답 · 화답 · 일지와 수첩 분리');
      await p.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
