/* 수첩 속 EX-10. 두 시점의 그림과 전환 음악은 홍해 본편의 것을 쓴다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  // 개역한글 (대한성서공회 개역한글판과 한 글자씩 대조, 손질-01 2026-12-11). 처음 받은 곳은 KorRV, BO.wildScripture.source.
  const verses = {
    "14:1": "여호와께서 모세에게 일러 가라사대",
    "14:2": "이스라엘 자손을 명하여 돌쳐서 바다와 믹돌 사이의 비하히롯 앞 곧 바알스본 맞은편 바다가에 장막을 치게 하라",
    "14:3": "바로가 이스라엘 자손에 대하여 말하기를 그들이 그 땅에서 아득하여 광야에 갇힌바 되었다 할찌라",
    "14:4": "내가 바로의 마음을 강퍅케 한즉 바로가 그들의 뒤를 따르리니 내가 그와 그 온 군대를 인하여 영광을 얻어 애굽 사람으로 나를 여호와인줄 알게 하리라 하시매 무리가 그대로 행하니라",
    "14:5": "혹이 백성의 도망한 것을 애굽 왕에게 고하매 바로와 그 신하들이 백성에 대하여 마음이 변하여 가로되 우리가 어찌 이같이 하여 이스라엘을 우리를 섬김에서 놓아 보내었는고 하고",
    "14:6": "바로가 곧 그 병거를 갖추고 그 백성을 데리고 갈새",
    "14:7": "특별 병거 육백승과 애굽의 모든 병거를 발하니 장관들이 다 거느렸더라",
    "14:8": "여호와께서 애굽 왕 바로의 마음을 강퍅케 하셨으므로 그가 이스라엘 자손의 뒤를 따르니 이스라엘 자손이 담대히 나갔음이라",
    "14:9": "애굽 사람들과 바로의 말들, 병거들과 그 마병과 그 군대가 그들의 뒤를 따라 바알스본 맞은편 비하히롯 곁 해변 그 장막 친데 미치니라",
    "14:10": "바로가 가까와 올 때에 이스라엘 자손이 눈을 들어 본즉 애굽 사람들이 자기 뒤에 미친지라 이스라엘 자손이 심히 두려워하여 여호와께 부르짖고",
    "14:11": "그들이 또 모세에게 이르되 애굽에 매장지가 없으므로 당신이 우리를 이끌어 내어 이 광야에서 죽게 하느뇨 어찌하여 당신이 우리를 애굽에서 이끌어내어 이같이 우리에게 하느뇨",
    "14:12": "우리가 애굽에서 당신에게 고한 말이 이것이 아니뇨 이르기를 우리를 버려 두라 우리가 애굽 사람을 섬길 것이라 하지 아니하더뇨 애굽 사람을 섬기는 것이 광야에서 죽는 것보다 낫겠노라",
    "14:13": "모세가 백성에게 이르되 너희는 두려워 말고 가만히 서서 여호와께서 오늘날 너희를 위하여 행하시는 구원을 보라 너희가 오늘 본 애굽 사람을 또 다시는 영원히 보지 못하리라",
    "14:14": "여호와께서 너희를 위하여 싸우시리니 너희는 가만히 있을지니라"
  };
  const sites = {
    shore:{name:'앞바다', landmark:'물가의 파도', camp:[85,36], detail:[43,54], ref:'14:2', bit:1},
    rear:{name:'뒤쪽 길', landmark:'선두 병거의 바퀴', camp:[10,20], detail:[19,58], ref:'14:10', bit:2}
  };
  const button = (label,fn,cls) => el('button',{type:'button',class:cls,on:{click:fn}},label);

  function open(notes,leave,returnLabel) {
    if (!Object.hasOwn(sites,notes.view)) notes.view = 'camp';
    if (![0,1,2,3].includes(notes.marked)) notes.marked = 0;
    const sound = BO.wildFeel.audio(), music = BO.sceneMusic.create();
    const audible = app.state.wilderness?.sound !== false;
    music.button.hidden ||= !audible;
    music.setPaused(!audible);
    const back = button(returnLabel,()=>dialog.close(),'ts-back');
    const image = el('div',{class:'cr-image rs-frame'});
    const canvas = el('canvas',{class:'rs-picture',role:'img'});
    const pins = el('div',{class:'cr-pins'});
    const title = el('strong',{}), tally = el('span',{class:'cr-count'});
    const caption = el('figcaption',{},title,tally);
    const prompt = el('p',{class:'cr-prompt',role:'status'});
    const routes = el('div',{class:'cr-routes',role:'group','aria-label':'관찰 시점'});
    const description = el('p',{class:'cr-note'});
    const currentVerse = button('',()=>read(sites[notes.view]?.ref || '14:5'),'ts-seal');
    const moses = button('모세가 전한 말 · 출 14:13–14',()=>read('14:13'),'cr-moses');
    const dialog = el('dialog',{class:'ts-dialog cr-dialog','aria-labelledby':'cr-title'},
      el('article',{class:'ts-page'},el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 14:1–14'),
          el('h1',{id:'cr-title'},'바다 앞에 갇히다')),
        el('figure',{class:'cr-card'},el('div',{class:'cr-landscape'},image,pins),caption),
        prompt,routes,description,el('div',{class:'cr-verses'},currentVerse,moses)));
    const tabs = {};
    for (const [key,label] of [['camp','진영 전체'],['shore','앞바다 보기'],['rear','뒤쪽 길 보기']]) {
      tabs[key] = button(label,()=>turn(key),'cr-tab');
      routes.append(tabs[key]);
    }
    function pin(label,point,fn,marked) {
      const target = button('',fn,'cr-pin');
      target.setAttribute('aria-label',label);
      target.style.left = point[0]+'%'; target.style.top = point[1]+'%';
      if (marked) { target.classList.add('cr-marked'); target.textContent = '✓'; }
      return target;
    }
    function turn(key,fromPicture=false) {
      if (key===notes.view) return;
      notes.view=key; app.save(); draw();
      if (fromPicture) pins.firstElementChild.focus({preventScroll:true});
    }
    function mark(site) {
      notes.marked |= site.bit; app.save();
      if (audible && !document.hidden) sound.play('shutter');
      draw(); pins.firstElementChild.focus({preventScroll:true});
    }
    function draw() {
      const key=notes.view, site=sites[key];
      const record=app.redSea.coastView(image,canvas,music,key);
      title.textContent=record[0];
      const count=Number(Boolean(notes.marked&1))+Number(Boolean(notes.marked&2));
      tally.textContent='내 표식 '+count+' / 2';
      for (const [id,tab] of Object.entries(tabs)) tab.setAttribute('aria-pressed',String(id===key));
      if (site) {
        const marked=Boolean(notes.marked&site.bit);
        pins.replaceChildren(pin(site.landmark+' 표시',site.detail,()=>mark(site),marked));
        prompt.textContent=marked ? site.landmark+'에 내 표식을 남겼어요.' : site.landmark+'를 찾아 짚어 보세요.';
      } else {
        pins.replaceChildren(...Object.entries(sites).map(([id,place])=>
          pin(place.name+' 가까이 보기',place.camp,()=>turn(id,true),notes.marked&place.bit)));
        prompt.textContent='그림에서 먼지가 이는 산길이나 바다를 짚어 보세요.';
      }
      if (count===2) prompt.textContent='두 곳을 기록했어요. 온우와 모세가 전한 말을 펼쳐 보세요.';
      description.textContent=record[1];
      currentVerse.textContent='두루마리 열기 · '+record[2];
      moses.hidden=notes.marked!==3;
    }
    function read(ref) {
      notes.reading=ref; app.save(); sound.stop(); music.setPaused(true);
      (ref==='14:13'?moses:currentVerse).focus({preventScroll:true});
      app.openFieldScroll('14:1–14',verses,ref,()=>{
        delete notes.reading; app.save(); music.setPaused(!audible);
      });
    }
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type,music.gesture,true);
    const listeners=new AbortController();
    for (const type of ['blur','pagehide']) window.addEventListener(type,sound.stop,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop();},{signal:listeners.signal});
    dialog.addEventListener('close',()=>{listeners.abort(); sound.stop(); music.close(); dialog.remove(); leave();},{once:true});
    document.body.append(dialog); dialog.showModal(); draw();
    if (Object.hasOwn(verses,notes.reading)) read(notes.reading);
  }
  BO.coastRecord = {open};
})();
