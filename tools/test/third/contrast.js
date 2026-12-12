// 독립 2D 점검. 로컬 배포본의 실제 DOM과 화면만 읽는다. 저장값·해답·시계를 넣지 않는다.
// node tools/test/third/contrast.js <기록 폴더> <화면 폴더> <http://127.0.0.1:PORT/bible_onyou/> [너비]
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [records,images,home,filter]=process.argv.slice(2);
if(!records||!images||!['127.0.0.1','localhost'].includes(new URL(home).hostname))throw Error('로컬 배포본과 두 증거 폴더가 필요합니다.');
for(const dir of [records,images])fs.mkdirSync(dir,{recursive:true});
function inspect(){
  const by=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].slice(0,3).map(s=>'.'+s).join('');
  const css=e=>getComputedStyle(e);
  const rect=r=>[r.left,r.top,r.width,r.height].map(Math.round);
  const visible=e=>!!e.getClientRects().length&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&!e.closest('[hidden],[inert]');
  const inView=r=>r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
  const text=e=>String(e.getAttribute('aria-label')||e.innerText||e.title||'').trim().replace(/\s+/g,' ').slice(0,60);
  const modal=[...document.querySelectorAll('dialog[open]')].findLast(e=>e.matches(':modal'));
  const root=modal||document.body;
  // WCAG 2.x 공식. 반투명, 이미지·그라디언트·그림자·겹침의 경우 적합 판정을 내리지 않는다.
  function parse(c){
    const m=c.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    if(!m)return null;
    return m.slice(1).map(Number);
  }
  function luminance(arr){
    return arr.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
      .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  }
  function shade(e,r){
    const style=css(e),fg=style.color,size=parseFloat(style.fontSize),bold=parseInt(style.fontWeight)>=700;
    const threshold=(size>=24||bold&&size>=18.667)?3:4.5;
    let reason=!parse(fg)?'글자 투명도':style.textShadow!=='none'?'문자 그림자':'',bg='',surface;
    for(let n=e;n;n=n.parentElement){
      const c=css(n);
      if(+c.opacity<1||c.filter!=='none'||c.mixBlendMode!=='normal')reason||='겹침·효과';
      if(bg)continue;
      if(c.backgroundImage!=='none')reason||='그림·그라디언트';
      if(c.backgroundColor!=='rgba(0, 0, 0, 0)'){
        bg=c.backgroundColor;surface=n;
        if(!parse(bg))reason||='반투명';
      }
    }
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(!bg)reason||='배경 미상';
    // 실제로 앞을 덮은 물체, 같은 배경 위의 별도 그림 등은 수치화하지 않는다.
    if(!reason){
      for(const n of document.elementsFromPoint(x,y)){
        if(n===surface)break;
        if(n.contains(e)||e.contains(n))continue;
        if(css(n).backgroundColor!=='rgba(0, 0, 0, 0)'||css(n).backgroundImage!=='none'||n.matches('img,video,canvas,svg')){reason='겹침';break;}
      }
    }
    const entry={fg,bg,size,weight:style.fontWeight,threshold};
    if(reason)return {...entry,uncertain:reason};
    const a=luminance(parse(fg)),b=luminance(parse(bg)),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    return {...entry,ratio:+ratio.toFixed(2),low:ratio<threshold};
  }
  const labels=[],controls=[];
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(tree.nextNode()){
    const node=tree.currentNode,e=node.parentElement,value=node.textContent.trim().replace(/\s+/g,' ');
    if(!value||!e||e.closest('script,style,svg,[aria-hidden=true]')||!visible(e))continue;
    const range=document.createRange();range.selectNodeContents(node);
    const parts=[...range.getClientRects()].filter(r=>r.width>2&&r.height>3&&inView(r));
    if(!parts.length)continue;
    const r=parts.find(b=>b.y>=0&&b.bottom<=innerHeight&&b.x>=0&&b.right<=innerWidth);
    if(!r)continue;
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!hit||(!hit.contains(e)&&!e.contains(hit)))continue;
    labels.push({node:by(e),value:value.slice(0,65),r:rect(r),lines:parts.length,
      thin:parts.length>=3&&Math.max(...parts.map(b=>b.width))<=parseFloat(css(e).fontSize)*2.5,
      inactive:!!e.closest(':disabled,[aria-disabled=true]'),...shade(e,r)});
  }
  const selector='button,a[href],input,select,textarea,summary,[role=button],[role=slider],[tabindex="0"]';
  for(const e of root.querySelectorAll(selector)){
    if(!visible(e))continue;
    const s=css(e),r=e.getBoundingClientRect();
    if(r.width<2||r.height<2)continue;
    const probes=[[.5,.5],[.22,.5],[.78,.5],[.5,.22],[.5,.78]];
    let tested=0,hits=0,coveredBy=[];
    for(const [u,v] of probes){
      const x=r.x+r.width*u,y=r.y+r.height*v;
      if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;
      const top=document.elementFromPoint(x,y);tested++;
      if(e.contains(top))hits++;else if(top)coveredBy.push(by(top));
    }
    let clip=[];
    for(let n=e.parentElement;n;n=n.parentElement){
      const b=n.getBoundingClientRect();
      if(['hidden','clip','scroll','auto'].includes(css(n).overflowY)&&(r.top<b.top-2||r.bottom>b.bottom+2))clip.push([by(n),css(n).overflowY]);
    }
    const k={node:by(e),label:text(e),r:rect(r),tested,hits,coveredBy:[...new Set(coveredBy)],clip,
      off:!inView(r),partial:r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1,
      scroll:[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight],pointer:s.pointerEvents,
      inactive:e.matches(':disabled,[aria-disabled=true]'),small:r.width<43.5||r.height<43.5};
    controls.push(k);
  }
  return {url:location.href,box:[innerWidth,innerHeight],over:document.documentElement.scrollWidth-innerWidth,
    dialog:modal?rect(modal.getBoundingClientRect()):null,labels,controls,
    media:[...document.querySelectorAll('video,audio')].map(m=>[m.tagName,m.paused,m.muted,m.volume]),audio:window.soundRead()};
}
async function run(b,width,height,age){
  const id=width+'x'+height+'-t'+(age+1),desktop=width>=1000;
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:!desktop,hasTouch:!desktop,reducedMotion:age===1?'no-preference':'reduce'});
  p.setDefaultTimeout(7200);
  const rows=[],errors=[],focus=[];
  p.on('pageerror',e=>errors.push(e.message));
  // HTML Media와 Web Audio 소스의 시작만 센다. 볼륨, 디코딩, 재생 시간은 바꾸지 않는다.
  await p.addInitScript(()=>{
    const audio=new Set(),media=new Set();let count=0;
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(...args){media.add(this);return play.apply(this,args);};
    for(const ctor of [AudioBufferSourceNode,OscillatorNode]){
      const start=ctor.prototype.start;
      ctor.prototype.start=function(...args){
        count++;audio.add(this);this.addEventListener('ended',()=>audio.delete(this),{once:true});return start.apply(this,args);
      };
    }
    window.soundRead=()=>({starts:count,active:[...audio].filter(a=>a.context.state==='running').length,
      audible:[...media].filter(a=>!a.paused&&!a.muted&&a.volume>0&&!a.ended).length});
  });
  const button=name=>p.getByRole('button',{name,exact:true});
  const press=l=>desktop?l.press('Enter'):l.tap(),tap=name=>press(button(name));
  const write=()=>fs.writeFileSync(path.join(records,id+'.json'),JSON.stringify({version:b.version(),id,errors,rows,focus},null,2));
  async function shot(name,scroll){
    if(scroll)await scroll.scrollIntoViewIfNeeded();
    await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    await p.waitForTimeout(200);
    const row=await p.evaluate(inspect);
    const file=id+'-'+name+'.png';
    await p.screenshot({path:path.join(images,file),timeout:18000});
    const low=row.labels.filter(a=>a.low&&!a.inactive),blocked=row.controls.filter(a=>a.tested&&!a.hits&&!a.inactive);
    console.log(id,name,'수평',row.over,'단색 낮음',low.map(a=>a.value.slice(0,9)+' '+a.ratio),'재검',blocked.map(a=>a.label.slice(0,15)));
    rows.push({...row,name,file});write();
  }
  let index=0;
  async function scene(key,slug,fn){
    if(process.env.ONLY&&!new RegExp(process.env.ONLY).test(key)&&key!=='entry')return;
    try{
      const url=slug.startsWith('nile.')?home+slug:home+'preview.html?check='+index+++(slug?'#'+slug:'');
      await p.goto(url,{timeout:45000,waitUntil:'domcontentloaded'});
      await p.locator('body :is(button,summary):visible').first().waitFor();
      await fn();
    }catch(e){
      errors.push([key,e.message.slice(0,430)]);console.log('점검',id,key,e.message.slice(0,180));write();
      await p.screenshot({path:path.join(images,id+'-중단-'+key+'.png')}).catch(()=>{});
    }
  }
  async function tabs(count) {
    for(let i=0;i<count;i++){
      await p.keyboard.press('Tab');
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const snap=()=>p.evaluate(()=>{
        const a=document.activeElement,r=a.getBoundingClientRect();
        const points=[.25,.5,.75].map(d=>document.elementFromPoint(r.left+r.width/2,r.top+d*r.height));
        return {tag:a.tagName,cls:a.className,label:a.getAttribute("aria-label")||a.innerText.slice(0,24),
          x:Math.round(r.x),y:Math.round(r.y),hits:points.filter(b=>a.contains(b)).length,
          covered:points.map(e=>e?.className||e?.tagName)};
      });
      let sample=await snap();
      if(!sample.hits){await p.waitForTimeout(350);sample=await snap();}
      focus.push({scene:locationName(),index:i,sample});
      if(!sample.hits&&sample.tag!=='BODY'){
        await shot('50-가림-'+locationName()+'-'+i);
      }
    }
    function locationName(){return p.url().split('#').pop();}
    write();
  }
  try{
    await scene('entry','',async()=>{
      await shot('01-첫화면');await tap('소리 끄기');await tap('탐험 시작');
      await press(p.locator('.tier').nth(age));await shot('02-연령');
      await tap('출발 준비 완료');await shot('03-지도');
      await press(p.locator('.entry-kit-start'));await shot('04-장비');
      await p.keyboard.press('Escape');await shot('05-지도아래',button('구성 안내'));
      await tap('구성 안내');await shot('06-어른안내');
      await shot('07-감수',p.locator('#guide-passover'));
    });
    if(process.env.TAB_TEST){
      await scene('focus-home','home',()=>tabs(26));
      await scene('focus-palace','palace-first',()=>tabs(17));
      await scene('focus-labor','brickfield',()=>tabs(9));
    }
    await scene('campaign','campaign',async()=>{await shot('08-원정');if(await button('읽어 줘').isVisible()){await tap('읽어 줘');await shot('09-원정무음');}});
    await scene('brick','brickfield',async()=>{
      await button('짓고 있는 성 살펴보기').waitFor();await shot('10-일터');
      for(const name of ['짓고 있는 성 살펴보기','운반 중인 벽돌 바구니 살펴보기','성으로 오르는 운반길 살펴보기']){await tap(name);await p.waitForTimeout(360);}
      await shot('11-찾기');
      if(!age){for(const t of ['흙을 이기고','벽돌을 굽는'])await press(p.getByText(t,{exact:true}));}
      await shot('12-작업',p.locator('.by-take').first());
    });
    await scene('horeb','horeb',()=>shot('13-호렙'));
    for(const [num,slug] of ['first','frogs','dust','flies','cattle'].entries()){
      await scene('palace'+num,'palace-'+slug,async()=>{
        await shot('2'+num+'-왕궁'+(num+1));
        if(!num&&await button('읽어 줘').count()===1){await tap('읽어 줘');await shot('25-낭독안내');}
      });
    }
    for(const [i,part] of ['redsea','redsea-coast','redsea-walk','redsea-drum'].entries()){
      await scene('sea'+i,part,async()=>{
        await shot('3'+i+'-홍해');
        if(i===2){
          await tap('친구 따라 걷기');await tap('최온과 함께 보기');await shot('34-동행');
          await tap('사람들 곁으로');await tap('이 모습 찍기');await shot('35-관찰');
        }
        if(i===3){for(const name of ['가운데 치기','가장자리 치기','가운데 치기'])await tap(name);
          await tap('내 장단 만들기');await tap('둥 가운데');await shot('36-장단');}
      });
    }
    await scene('river','nile.html?course=river',()=>shot('40-강'));
    await scene('gate','nile.html?course=locks',()=>shot('41-수문'));
    await scene('lab','home',async()=>{await press(p.locator('[data-place=lab]'));await shot('42-연구실');});
    await scene('trail','exodus',()=>shot('43-여정'));
  }finally{write();await p.close();}
}
(async()=>{
  const b=await chromium.launch();
  try{for(const size of [[320,568,0],[568,320,0],[390,844,1],[1366,768,2]])if(!filter||filter.split(',').includes(String(size[0])))await run(b,...size);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
