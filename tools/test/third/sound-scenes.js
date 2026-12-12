'use strict';
// node tools/test/third/sound-scenes.js URL photoDirectory events.json mode
// hail=왕궁 전환, watch=영상 열 편, switch=두 탭 무음, silent=우박 관찰 영상,
// yard=저장 지점부터 관찰 영상 네 편, sea=홍해 걷기·소고, nile=항해,
// voices=낭독, water=엘림. switch-output·voices-output은 음량 적용 후 보조 계측.
// AUTO_FILM=1로 silent 일반 동작에서 재생 단추를 누르지 않고 자동 재생을 확인한다.
// Chromium 내부 분석. 설정값, 재생 상태, Web Audio 최종 출력단, 매체 디코딩 신호를 따로 남긴다.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const [base,folder,log,mode='hail']=process.argv.slice(2);
const root = path.resolve(__dirname,'../../../web/assets/audio');
const names={};
for(const name of fs.readdirSync(root,{recursive:true}))if(name.endsWith('.mp3')){
  names[crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex').slice(0,24)+'.mp3']=name;
}
function meter(testMode){
  const postVolume=testMode.endsWith('-output'),highResolution=testMode==='voices-output';
  const stamp=()=>Math.round(performance.now());
  const basename=x=>String(x).split('/').at(-1).slice(-65);
  const tracks=[],records=[],wired=new WeakSet(),sources=new WeakMap();
  const original=AudioNode.prototype.connect;
  function mark(kind,node,element){
    if(wired.has(node))return;
    wired.add(node);
    const context=node.context;
    const analyser=context.createAnalyser();
    analyser.fftSize=highResolution?256:2048;
    original.call(node,analyser);
    const buf=new Float32Array(analyser.fftSize);
    tracks.push({id:tracks.length+1,kind,node,element,context,analyser,buf});
  }
  AudioNode.prototype.connect=function(...args){
    const result=original.apply(this,args);
    if(args[0]===this.context.destination)mark(this.constructor.name,this);
    return result;
  };
  // 계측기만 분기. play/pause, 기존 디코더 속도, 볼륨, 앱 오디오 연결은 그대로 유지한다.
  let receiver;
  const awaken=()=>{
    if(!receiver)receiver=new AudioContext();
    if(receiver.state==='suspended')receiver.resume().catch(()=>{});
  };
  for(const event of ['pointerdown','keydown'])window.addEventListener(event,awaken,{capture:true});
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(...args){
    if(!wired.has(this)){
      wired.add(this);
      for(const event of ['playing','pause','volumechange','error','ended']){
        this.addEventListener(event,()=>{
          const src=basename(this.currentSrc||this.src);
          records.push({at:stamp(),event,src,muted:this.muted,sec:this.currentTime});
          if(event!=='playing'||sources.has(this))return;
          try{
            awaken();
            if(postVolume) {
              // 별도 보조검사. 매체를 Web Audio로 보내 음량 적용 뒤의 출력을 확인한다.
              const source=receiver.createMediaElementSource(this);
              sources.set(this,source);mark('element-output',source,this);
              original.call(source,receiver.destination);return;
            }
            const stream=this.captureStream();
            const connect=()=>{
              if(sources.has(this)||!stream.getAudioTracks().length)return;
              const source=receiver.createMediaStreamSource(stream);
              sources.set(this,source);mark('decoded',source,this);
            };
            stream.addEventListener('addtrack',connect);connect();
          }catch(e){records.push({at:stamp(),error:e.message});}
        });
      }
    }
    return play.apply(this,args);
  };
  window.addEventListener('onyou-soundchange',e=>records.push({at:stamp(),sound:e.detail}));
  let from=stamp(),hits=0;
  const totals=new Map();
  function sample(){
    hits++;
    for (const t of tracks){
      if(t.context.state!=='running')continue;
      t.analyser.getFloatTimeDomainData(t.buf);
      let peak=0;
      for(let i=0;i<t.buf.length;i++)peak=Math.max(peak,Math.abs(t.buf[i]));
      if(peak<=.0001)continue;
      const prev=totals.get(t.id)||{id:t.id,first:stamp(),peak:0,n:0};
      prev.peak=Math.max(prev.peak,peak);prev.last=stamp();prev.n++;
      totals.set(t.id,prev);
    }
  }
  setInterval(sample,highResolution?8:25);
  window.readMeter=()=>{
    sample();
    const end=stamp();
    const report={from,end,hits,sound:window.OnyouCampaign?.sound(),records:records.splice(0),
      signals:[...totals.values()].map(row=>{
        const t=tracks[row.id-1];
        return {...row,kind:t.kind,src:t.element?basename(t.element.currentSrc||t.element.src):undefined};
      }),
      media:tracks.filter(t=>t.element).map(({element:m,id})=>({id,src:basename(m.currentSrc||m.src),muted:m.muted,
        sec:m.currentTime,volume:m.volume,paused:m.paused,ended:m.ended,visible:m.isConnected})),
      videos:[...document.querySelectorAll('video')].map(v=>({src:basename(v.currentSrc||v.src),sec:v.currentTime,
        audio:v.webkitAudioDecodedByteCount,muted:v.muted,paused:v.paused,frames:v.getVideoPlaybackQuality().totalVideoFrames})),
      resources:performance.getEntriesByType('resource').filter(r=>r.startTime>=from&&/\.mp[34]/.test(r.name)).map(r=>basename(r.name))};
    from=end;hits=0;totals.clear();return report;
  };
}
async function inspect(context,kind){
  const p=await context.newPage(),events=[],errors=[];
  p.setDefaultTimeout(16000);p.setDefaultNavigationTimeout(55000);
  p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true}),tap=name=>btn(name).tap(),loc=x=>p.locator(x);
  const url=base+'preview.html';
  const out=()=>fs.writeFileSync(log,JSON.stringify({base,mode:kind,auto:!!process.env.AUTO_FILM,errors,events},(_,v)=>typeof v==='string'&&Object.hasOwn(names,v)?names[v]:v,2)+'\n');
  const shot=name=>p.screenshot({path:path.join(folder,name+'.jpg'),quality:86});
  const wait=n=>p.waitForTimeout(n);
  async function read(name,n=700,capture=false){
    await wait(n);
    const row=await p.evaluate(()=>({...window.readMeter(),text:document.body.innerText.slice(-680)}));
    events.push({name,...row});out();
    console.log(name,row.sound,'ms',row.end-row.from,'신호',row.signals.map(v=>(names[v.src]||v.src||v.kind+'#'+v.id)+' '+v.peak.toFixed(4)+'×'+v.n).join(', '),
      '재생',row.media.filter(m=>!m.paused).map(m=>(names[m.src]||m.src)+' '+m.sec.toFixed(2)+(m.muted?' 무음':'')).join(' '),
      row.videos.map(v=>[v.src,v.sec.toFixed(2),v.muted,v.frames]).flat().join(' '));
    if(capture)await shot(name);
    return row;
  }
  async function goto(hash,uri=url){
    await p.goto(uri+hash,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!document.querySelector('button'));
  }
  async function watchFilm(){
    await loc('.watch-launch').tap();await loc('.watch-film-control button').tap();
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&v.currentTime>.32));
  }
  try{
    if(kind==='hail'){
      await goto('#palace-hail');await loc('.palace-chapter').waitFor();await read('01입구',250,true);
      await tap('읽어 줘');await read('02첫대사',1000,true);
      await tap('그만 듣기');await read('03정지');await read('04배경');
      await tap('읽어 줘');await tap('그만 듣기');await tap('읽어 줘');await read('05빠른전환',950);
      await tap('말씀 두루마리');await read('06두루마리',350);await read('07두루마리무음',500,true);
      await p.keyboard.press('Escape');await read('08닫기',650);
      await watchFilm();await read('09수첩영상',1250,true);
      await loc('.watch-close').tap();await read('10수첩닫기',750);await read('11재개');
      await tap('읽어 줘');await read('12대사',400);
      await loc('.palace-foot .btn.onpaper').tap();await read('13예상',650,true);
      await loc('.palace-option').first().tap();await loc('.palace-film-play').tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.3);
      await read('14본편',1200,true);
    }
    if(kind==='silent'||kind==='yard'){
      // 일반 07은 첫 방문, 02·03·05·06은 사진 카드 등 실제 이어하기 지점을 저장 형식으로 지정한 보조 점검.
      const film=async id=>{
        const video=loc('video:visible').first();
        await video.waitFor();
        if(!process.env.AUTO_FILM && await video.evaluate(v=>v.paused))await loc('[data-film-toggle]:visible,#kilnFilmToggle:visible').first().tap();
        await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&v.currentTime>.2));
        const row=await read(id,920,true);
        if(!row.videos.some(v=>v.src==='plague-'+id+'.mp4'&&v.frames>0&&v.muted&&v.sec>0))throw Error('영상 확인 필요 '+id);
      };
      if(kind==='silent'){
        await goto('#palace-hail');await loc('.palace-foot .btn.onpaper').tap();
        await tap('들판과 고센 사진으로 살펴보기');await tap('관측창 물방울 닦기');
        const glass=loc('.hail-loupe');await glass.scrollIntoViewIfNeeded();
        const box=await glass.boundingBox();
        await p.touchscreen.tap(box.x+box.width*.39,box.y+box.height*.17);
        await read('07셔터전',550);await tap('흔적 찍기');await read('07셔터',360,true);
        await loc('.palace-reading summary').tap();await tap('읽어 줘');await read('07글듣기',600,true);
        await tap('6초 영상');await film('07');await read('07영상계속',600,true);
        await tap('장면 건너뛰기');await read('07영상뒤',300,true);
      }else{
        await goto('');
        const seed=(key,state)=>p.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify({started:true,...state})),{key,state});
        const jobs=[
          ['02','frogs','frogsOpen','onyou.frog-court.v2.0',{step:'photoResult'},'8:5–6 장면 보기'],
          ['03','dust8','dustOpen','onyou.dust-yard.v1.0',{step:'found'}],
          ['05','pasture9','pastureOpen','onyou.two-pastures.v1.0',{step:'family',completed:true}],
          ['06',null,'kilnStart','onyou.kiln-lookout.v1.0',{step:'film',camp:true}]
        ];
        for(const [id,hash,opener,key,state,extra] of jobs){
          try{
            await seed(key,state);
            await goto('?audit='+id+'&tier=young&sound=on'+(hash?'#'+hash:''),base+(hash?'river-quay.html':'kiln-lookout.html'));
            if(!hash)await loc('[data-age="0"]').first().tap();
            await loc('#'+opener).tap();
            if(hash){
              await read(id+'낭독',650,true);
              await tap(id==='05'?'빈 우리 영상 다시 보기':'다시 보기');
              if(extra)await tap(extra);
            }
            await film(id);
          }catch(e){
            errors.push([id,e.message.slice(0,400)]);console.log(id,e.message.slice(0,220),(await loc('body').innerText()).slice(-380));
            await shot(id+'중단');process.exitCode=1;
          }
        }
      }
    }
    if(kind.startsWith('switch')){
      const second=await context.newPage();
      const control=name=>second.getByRole('button',{name,exact:true}).tap();
      await second.goto(url);await second.getByRole('button',{name:'소리 끄기',exact:true}).waitFor();
      await goto('#palace-hail');await loc('.palace-chapter').waitFor();
      const music=loc('.pf-music');
      await music.tap();await read('00단추첫누름',420,true);
      await music.tap();await read('01첫화면음악두번',650,true);
      await tap('읽어 줘');await read('02첫대사',600);
      await control('소리 끄기');await read('03다른탭끄기',250);await read('04정지',550,true);
      await tap('읽어 줘');await read('05읽기안내',450,true);
      await control('소리 켜기');await read('06다른탭켜기',650,true);
      await tap('읽어 줘');await read('07내가눌러재생',650,true);
      await loc('.palace-foot .btn.onpaper').tap();await read('08처마',950);
      await loc('.palace-option').first().tap();await loc('.palace-film-play').tap();
      await read('09영상',1200,true);
      await control('소리 끄기');await read('10무음재생',700);await read('11무음지속',800,true);
      await loc('.palace-reading summary').tap();await tap('읽어 줘');await read('12낭독거부',400,true);
      await tap('음악 켜기');await read('13소리켜기',650,true);
      await tap('읽어 줘');await read('14낭독전환',750,true);
      await loc('video').focus();await p.keyboard.press('Space');await read('15영상복귀',1000,true);
      const button=second.locator('.entry-sound').first();
      const sync=await button.evaluate(n=>({label:n.getAttribute('aria-label'),text:n.innerText,sound:OnyouCampaign.sound()}));
      console.log('반대 탭 표시',sync);events.push({name:'원정 탭 표시',sync});out();
      await second.screenshot({path:path.join(folder,'15원정표시.jpg'),quality:86});
      if(sync.sound!==(sync.label==='소리 끄기'))errors.push('원정 탭 표시가 다름');
      await button.tap();await read('16외부중지',700);await read('17중지지속',700,true);
      await p.reload();await loc('.palace-chapter').waitFor();await read('18재개',720,true);
      await second.close();
    }
    if(kind==='sea'){
      await goto('#redsea');await tap('홍해 횡단 영상 보기');
      const playMovie=async()=>{
        await p.waitForFunction(()=>document.querySelector('video.sea-film')?.readyState>=2);
        if(await loc('video.sea-film').evaluate(v=>v.paused))await tap('재생');
      };
      await playMovie();await read('01홍해',1700,true);await tap('일시정지');
      for(let i=0;i<3;i++)await tap('다음 장면');
      await tap('건너는 행렬 자세히 보기');await playMovie();await read('02행렬',1600,true);
      await tap('홍해 영상으로 돌아가기');await read('03복귀',650);await read('04멈춤',450,true);
      await tap('홍해 본편으로 돌아가기');
      await tap('뒤쪽 길 보기');await read('05뒤쪽',1150,true);
      await tap('앞바다 보기');await tap('모세가 전한 말 살피기');await tap('바다 가운데로');
      await read('06걷기전',700,true);
      await tap('친구 따라 걷기');await btn('최온과 함께 보기').waitFor();await read('07첫걷기',340,true);
      await tap('최온과 함께 보기');await tap('친구 따라 걷기');
      await btn('온우와 함께 보기').waitFor();await read('08다시걷기',310,true);
      await tap('온우와 함께 보기');await p.getByRole('slider').press('End');
      await tap('건너온 바다 돌아보기');await tap('노랫소리를 따라가기');
      await read('09노래',800);
      for(const name of ['가운데','가장자리','가운데']){await tap(name+' 치기');await read(name,310);}
      await tap('내 장단 듣기');await read('10장단',1800,true);
      await tap('음악 끄기');await wait(200);await read('11꺼짐',500);
      await tap('내 장단 듣기');await read('12무음장단',1800,true);
    }
    if(kind==='nile'){
      await goto('?course=river',base+'nile.html');
      const cell=async(x,y)=>{
        const canvas=loc('.river-canvas');await canvas.scrollIntoViewIfNeeded();
        const r=await canvas.boundingBox();await p.touchscreen.tap(r.x+r.width*(x+.5)/5,r.y+r.height*(y+.5)/5);
      };
      await read('01항구',310,true);
      await tap('소리 끔');await read('02켬',500);
      await cell(2,2);await read('03막힘',530,true);
      await cell(0,3);await read('04갈대',560);
      await cell(1,3);await read('05발견',570,true);
      await tap('소리 켬');await read('06소리끔',350);
      await cell(1,2);await read('07무음',600,true);
      await tap('소리 끔');await read('08다시켬',410);
      await cell(1,1);await read('09이동',480);
      await cell(1,0);await read('10이동',480);
      await cell(0,0);await read('11성공',1000,true);
    }
    if(kind.startsWith('voices')){
      const listen=async (chapter,index,selector='.palace-panel > .palace-sources .readbtn')=>{
        const pageButton=loc(selector);await pageButton.tap();
        const row=await read(chapter+'-'+index,790,true);
        const clip='palace/'+chapter+'-'+index+'.mp3';
        if(!row.signals.some(m=>names[m.src]===clip))errors.push('낭독 신호 확인 필요 '+clip);
        if(row.media.filter(m=>!m.paused&&!m.muted).length!==1)errors.push('현재 재생 중인 음원 수 확인 '+clip);
      };
      await goto('#palace');await tap('묶어 읽기');
      await listen('01','01');
      for(let i=1;i<=3;i++)await listen('01','0'+(i+1),'.palace-lines article:nth-child('+i+') .readbtn');
      await loc('.palace-foot button.onpaper').tap();await read('01추리',760,true);
      await loc('.palace-option').nth(1).tap();await tap('풀이 듣기');await read('01다시생각',730);
      await loc('.palace-option').first().tap();await tap('풀이 듣기');await read('01맞힘',880,true);
      await goto('#palace-hail');await p.waitForFunction(()=>parseInt(document.querySelector('.palace-chapter')?.innerText,10)===7);
      await listen('07','01');await loc('.palace-foot button.onpaper').tap();
      await loc('.palace-reading summary').tap();await listen('07','02','.palace-reading .readbtn');
      await loc('.palace-foot button.onpaper').tap();await listen('07','03');
      for(let i=1;i<=2;i++)await listen('07','0'+(i+3),'.palace-lines article:nth-child('+i+') .readbtn');
      await goto('#palace-midnight');await p.waitForFunction(()=>parseInt(document.querySelector('.palace-chapter')?.innerText,10)===10);
      await listen('10','01');
      await loc('.palace-foot button.onpaper').tap();await read('10막바지',560,true);
      await loc('.palace-reading summary').tap();await listen('10','02','.palace-reading .readbtn');
    }
    if(kind==='water'){
      await goto('#elim-record');
      await tap('물결이 보이는 샘 짚기');await read('01물결',790,true);
      await p.getByRole('slider',{name:'두 풍경 겹쳐 보기'}).press('End');await read('02대조',550,true);
      await tap('물가의 장막 짚기');await read('03장막',460,true);
      await loc('.elim-groups summary').tap();await tap('기록 대조');await read('04빈자리',430);
      for(const button of await loc('.elim-row').all())await button.tap();
      await tap('기록 대조');await read('05맞힘',840,true);
      await tap('음악 끄기');await read('06음악끄기',420);await read('07음소거',810,true);
    }
    if(kind==='watch'){
      for(const [i,key] of ['first','frogs','dust','flies','cattle','kiln','hail','locust','darkness','midnight'].entries()){
        await goto('#palace-'+key);await p.waitForFunction(n=>parseInt(document.querySelector('.palace-chapter')?.innerText,10)===n,i+1);await watchFilm();await read(String(i+1).padStart(2,'0')+'-'+key,1300,true);
        await loc('.watch-close').tap();await read('닫기'+(i+1),230);
      }
    }
  }catch(e){
    console.error(e.message.slice(0,520),await p.locator('body').innerText().then(v=>v.slice(-520)).catch(()=>''));errors.push(e.message.slice(0,620));
    await shot('중단').catch(()=>{});process.exitCode=1;
  }finally{out();if(errors.length){console.error(errors);process.exitCode=1;}await p.close();}
}
(async()=>{
  fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(path.dirname(log),{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ko-KR',reducedMotion:process.env.AUTO_FILM?'no-preference':'reduce'});
    await context.addInitScript(meter,mode);
    await inspect(context,mode);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
