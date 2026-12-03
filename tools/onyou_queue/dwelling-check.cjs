const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const [job, root] = process.argv.slice(2);
const file = name => path.join(root, name);
const manuscript = fs.readFileSync(file('docs/출애굽기/원고/13_흑암과_빛이_있는_거처.md'), 'utf8');
const row = label => {
  const line = manuscript.split(/\r?\n/).find(line => line.startsWith('| '+label+' | '));
  assert.ok(line, label+' 원고 행 누락');
  return line.split('|')[2].trim();
};
function family() {
  const card = JSON.parse(fs.readFileSync(file('web/expedition/darkness-family.json'), 'utf8'));
  const expected = {
    question:row('질문 (모든 나이 하나)').split('**')[1],
    reference:'출 10:23', photoFallbackLabel:'대표 관찰 그림', scripture:row('10:23'),
    source:'『성경전서 개역한글판』 © 대한성서공회 1961', youngReading:row('8~10세 글 · 출 10:23 쉬운 풀이'),
    youngGloss:row('8~10세 낱말 풀이'), adultReading:row('보호자 해설 · 출 10:21–29'),
    discussion:['8~10세','11~14세','15~17세'].map(age=>row('보호자 대화 · '+age)), pastoralReview:'미감수'
  };
  for(const [key,value] of Object.entries(expected)) assert.deepEqual(card[key],value,key+' 원고 재대조 필요');
  console.log('가족 질문·1961 원문·세 연령 대화·보호자 해설 대조 통과');
}
async function caseCheck() {
  const browser = await require('playwright').chromium.launch();
  try {
    const page=await browser.newPage({offline:true, isMobile:true,hasTouch:true,viewport:{width:360,height:640}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(file('web/expedition/bright-case-preview.html')).href);
    assert.ok(await page.locator('body').innerText());
    assert.equal(await page.evaluate(()=>typeof window.BrightCase?.open),'function');
    for(const viewport of [{width:360,height:640},{width:844,height:390}]){
      await page.setViewportSize(viewport);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.goto('about:blank');
    await page.setContent('<main id="box"></main>');
    await page.addScriptTag({path:file('web/expedition/bright-case.js')});
    const setup={place:'bright-home',markedHome:true,lamp:true,shade:true,alreadyRead:false,reducedMotion:false};
    const mount=options=>page.evaluate(options=>{
      window.reads=0;
      window.BrightCase.open(document.querySelector('#box'),{...options,onRead:()=>window.reads++});
    },options);
    const reads=()=>page.evaluate(()=>window.reads);
    const inscription=page.locator('[data-inscription]');
    const caption=row('밝은 집 옆 장비함 (등불과 가리개)');
    for(const first of ['lamp','shade']){
      await mount({...setup,reducedMotion:first==='shade'});
      assert.equal(await inscription.isVisible(),false);
      await page.locator('[data-tool="'+first+'"]').tap();
      assert.equal(await inscription.isVisible(),false);
      await page.locator('[data-tool="'+(first==='lamp'?'shade':'lamp')+'"]').tap();
      assert.equal(await inscription.innerText(),caption);
      assert.equal(await reads(),1);
      for(const opts of [{},{place:'dark-alley'},{markedHome:false},{lamp:false},{shade:false}]){
        await mount(Object.keys(opts).length?{...setup,...opts}:opts);
        assert.equal((await page.locator('#box').innerText()).trim(),'');
        assert.equal(await page.locator('#box [data-tool]:visible').count(),0);
        assert.equal(await reads(),0);
      }
    }
    await mount({...setup,alreadyRead:true});
    assert.equal(await inscription.innerText(),caption);
    assert.equal(await reads(),0);
    assert.deepEqual(errors,[]);
    console.log('밝은 집·장비·발견 조건, 두 조작 순서, 복원과 저동작 통과');
  }finally{await browser.close();}
}
if(job==='darkness-family-reading') family();
else if(job==='bright-case-inscription') caseCheck().catch(e=>{console.error(e.message);process.exitCode=1;});
else throw Error('배정 ID를 확인하세요');
