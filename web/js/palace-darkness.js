/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "10:21": "여호와께서 모세에게 이르시되 하늘을 향하여 네 손을 들어서 애굽 땅 위에 흑암이 있게 하라 곧 더듬을만한 흑암이리라",
    "10:22": "모세가 하늘을 향하여 손을 들매 캄캄한 흑암이 삼일 동안 애굽 온 땅에 있어서",
    "10:23": "그 동안은 사람 사람이 서로 볼 수 없으며 자기 처소에서 일어나는 자가 없으되 이스라엘 자손의 거하는 곳에는 광명이 있었더라",
    "10:24": "바로가 모세를 불러서 이르되 너희는 가서 여호와를 섬기되 너희 양과 소는 머물러 두고 너희 어린 것은 너희와 함께 갈찌니라",
    "10:25": "모세가 가로되 왕이라도 우리 하나님 여호와께 드릴 희생과 번제물을 우리에게 주어야 하겠고",
    "10:26": "우리의 생축도 우리와 함께 가고 한 마리도 남길 수 없으니 이는 우리가 그 중에서 취하여 우리 하나님 여호와를 섬길 것임이며 또 우리가 거기 이르기까지는 어떤 것으로 여호와를 섬길는지 알지 못함이니이다 하나",
    "10:27": "여호와께서 바로의 마음을 강퍅케 하셨으므로 그들을 보내기를 즐겨 아니하고",
    "10:28": "모세에게 이르되 너는 나를 떠나가고 스스로 삼가 다시 내 얼굴을 보지 말라 내 얼굴을 보는 날에는 죽으리라",
    "10:29": "모세가 가로되 왕의 말씀이 옳으니이다 내가 다시는 왕의 얼굴을 보지 아니하리이다"
  };
  const darkClues=BO.palaceWatchScenes[8].clues;
  const places={
    room:{title:'애굽의 어두운 방',image:'darkroom',alt:'어두운 방 안에 사람들이 떨어져 앉아 있다',spots:darkClues},
    light:{title:'이스라엘 자손의 거처',image:'darkness-light',alt:'빛이 드는 거처에서 여인과 아이가 서로 바라본다',
      spots:[{name:'아이를 바라보는 여인',x:40,y:32},{name:'고개를 든 아이',x:66,y:45}]}
  };
  const court={
    condition:{image:'flock',name:'바로가 남기라고 한 것',alt:'왕좌에 앉은 바로와 그 앞에 선 모세와 아론',ref:'10:24'},
    reply:{image:'audience',name:'가축에 대한 모세의 대답',alt:'왕 앞에서 모세와 아론이 대답한다',ref:'10:26'},
    decision:{image:'refusal',name:'백성을 보내지 않은 바로',alt:'왕궁에 있는 바로',ref:'10:27'}
  };
  const TIER_INDEX={t1:0,t2:1,t3:2};
  function hasOwnLamp(){
    const idx=TIER_INDEX[app.state.tier];
    if(idx===undefined)return false;
    try{
      const raw=localStorage.getItem('onyou.dust-yard.v1.'+idx);
      if(!raw)return false;
      const data=JSON.parse(raw);
      return !!(data && typeof data==='object' && data.lamp===true && data.kitReturned!==true);
    }catch{
      return false;
    }
  }
  function hasCraftedShade(){
    return app.state.palace?.hailShade==='crafted';
  }
  function button(text,click){
    return el('button',{type:'button',class:'pf-action',on:{click}},text);
  }
  function photo(key,alt){
    const src=BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg';
    return el('img',{src,alt,draggable:'false'});
  }
  function page(ref,close){app.openFieldScroll('10:21–29',verses,ref,close);}
  function pin(spot,onSelect){
    return el('button',{type:'button',class:'pf-pin','aria-label':spot.name,
      style:'left:'+spot.x+'%;top:'+spot.y+'%',on:{click:onSelect}},el('span',{'aria-hidden':'true'}));
  }
  function album(marks){
    const strip=el('div',{class:'darkness-album','aria-label':'휴의 두 거처 사진첩'});
    for(const [key,place] of Object.entries(places)){
      const saved=Array.isArray(marks[key])?marks[key]:[];
      const count=place.spots.filter((_,i)=>saved.includes(i)).length;
      const figure=el('figure',{},el('figcaption',{},place.title+' · '+count+'/2'));
      const prints=el('div',{class:'darkness-prints'});
      place.spots.forEach((spot,i)=>{
        const cell=el('span',{class:'darkness-negative'});
        if(saved.includes(i)){
          const portrait=photo(place.image,spot.name);
          portrait.style.left='clamp(-150%, '+(50-2.5*spot.x)+'%, 0%)';
          portrait.style.top='clamp(-150%, '+(50-2.5*spot.y)+'%, 0%)';
          cell.append(portrait);
        }else cell.setAttribute('aria-label','빈 사진 칸');
        prints.append(cell);
      });
      figure.prepend(prints);
      strip.append(figure);
    }
    return strip;
  }
  function field(hero,slot,view,s,openBook,switchView,shutter){
    const marks=app.state.palace.darknessMarks ||= {};
    hero.dataset.darknessView=view;
    const title=el('b',{class:'pf-place'}),status=el('p',{class:'pf-feedback',role:'status'});
    const tools=el('div',{class:'pf-tools'},title);
    slot.replaceChildren(tools);
    function read(key,ref){marks[key]=true;app.save();openBook(ref);}
    if(view==='sky'){
      title.textContent='최온과 찾기 · 어둠 속에 누가 있을까?';
      hero.replaceChildren(photo(places.room.image,places.room.alt),
        pin(darkClues[0],()=>read('first','10:22')));
      status.textContent='『탐험대 이야기』 방 안의 아이를 짚어 보세요.';
      tools.append(status,button('어둠이 임하기 전 · 출 10:21',()=>read('call','10:21')));
      return 'palace-darkness-room';
    }
    const place=places[view];
    if(place){
      const saved=marks[view] ||= [];
      const selected=s.darknessFocus?.[view];
      let aim=selected===0||selected===1?selected:null;
      title.textContent='휴의 사진기 · '+place.title;
      const tabs=el('div',{class:'darkness-tabs',role:'group','aria-label':'두 거처 둘러보기'});
      for(const [key,dest] of Object.entries(places)){
        const tab=button(dest.title,()=>{
          s.darknessPlace=key;app.save();switchView(key);
          slot.querySelector('[data-darkness-place="'+key+'"]').focus({preventScroll:true});
        });
        tab.dataset.darknessPlace=key;tab.setAttribute('aria-pressed',String(key===view));tabs.append(tab);
      }
      const lens=el('span',{class:'darkness-frame','aria-hidden':'true',hidden:true});
      const img=photo(place.image,place.alt);
      function focus(i){
        aim=i;(s.darknessFocus ||= {})[view]=i;app.save();sync();
      }
      const targets=place.spots.map((spot,i)=>pin(spot,()=>focus(i)));
      const take=button('사진 남기기',()=>{
        if(aim===null)return;
        if(!saved.includes(aim))saved.push(aim);
        shutter();app.save();sync();
        status.textContent=place.spots[aim].name+' 사진을 남겼어요. · '+saved.length+'/2';
        const updated=album(marks);strip.replaceWith(updated);strip=updated;
      });
      let strip=album(marks);
      function sync(){
        take.disabled=aim===null;
        lens.hidden=aim===null;
        targets.forEach((t,i)=>{
          t.setAttribute('aria-pressed',String(i===aim));
          t.classList.toggle('darkness-taken',saved.includes(i));
        });
        if(aim===null){status.textContent='사진에 담을 사람을 짚어 보세요.';return;}
        const spot=place.spots[aim];
        lens.style.left=spot.x+'%';lens.style.top=spot.y+'%';
        status.textContent=spot.name+(saved.includes(aim)?' · 사진첩에 있어요.':' · 초점을 맞췄어요.');
      }
      hero.replaceChildren(img,lens,...targets);sync();
      tools.append(tabs,status,take,button('두 거처의 기록 · 출 10:23',()=>read('homes','10:23')),strip);
      if(view==='light'){
        const caseSlot=el('div',{class:'darkness-bright-case'});
        const markBtn=el('button',{
          type:'button',
          class:'pf-action',
          'data-mark-bright-home':'',
          'aria-pressed':String(marks.brightHomeMarked===true),
          on:{click:()=>{
            marks.brightHomeMarked=true;
            app.save();
            markBtn.setAttribute('aria-pressed','true');
            markBtn.textContent='밝은 집 표식 남김';
            status.textContent='『탐험대 이야기』 밝은 집에 표식을 놓았어요.';
            renderBrightCase();
          }}
        },marks.brightHomeMarked===true?'밝은 집 표식 남김':'밝은 집에 표식 놓기');
        function renderBrightCase(){
          if(!window.BrightCase || typeof window.BrightCase.open!=='function')return;
          window.BrightCase.open(caseSlot,{
            place:'bright-home',
            markedHome:marks.brightHomeMarked===true,
            lamp:hasOwnLamp(),
            shade:hasCraftedShade(),
            alreadyRead:marks.brightCaseRead===true,
            onRead(){
              marks.brightCaseRead=true;
              app.save();
            }
          });
        }
        tools.append(markBtn,caseSlot);
        renderBrightCase();
      }
      return 'palace-darkness-'+view;
    }
    const record=court[view];title.textContent='온우의 왕궁 수첩';
    hero.replaceChildren(photo(record.image,record.alt));
    tools.append(button(record.name+' · 출 '+record.ref,()=>read(view,record.ref)));
    if(view==='decision'){
      tools.append(button('이어진 두 사람의 말 · 출 10:28–29',()=>read('last','10:28')),album(marks));
      return null;
    }
    return 'palace-court';
  }
  function journal(openBook){
    const marks=app.state.palace.darknessMarks;
    if(!marks || !(marks.call||marks.first||marks.room?.length||marks.light?.length||marks.homes||
        marks.condition||marks.reply||marks.decision||marks.last)) return null;
    const entry=el('section',{class:'pf-entry'},el('h3',{},'사흘의 어둠 · 두 거처의 사진첩'),
      el('p',{},'『탐험대 이야기』 현장에서 찍은 사진'),album(marks));
    if(marks.homes && marks.decision)entry.append(button('말씀 인장 · 출 10:23, 27',()=>openBook('10:27')));
    // 원정 밖에서 아홉째 재앙을 끝까지 본 뒤에만 1분 가족 카드를 연다 (원고 13 4절, 동시10-09).
    if(app.darknessFamily?.ready()){
      const family=button('1분 가족 카드 · 출 10:23',()=>app.darknessFamily.open(family));
      family.dataset.darknessFamily='';entry.append(family);
    }
    return entry;
  }
  // 가족 카드의 사진. 아이가 빛이 있는 거처에서 남긴 사진이 있으면 그 사진첩을, 없으면 대표 관찰 그림을 쓴다.
  function familyPicture(){
    const marks=app.state.palace?.darknessMarks;
    if(marks && Array.isArray(marks.light) && marks.light.length)return {node:album(marks),own:true};
    return {node:photo(places.light.image,places.light.alt),own:false};
  }
  app.palaceDarkness={field,journal,verses,page,familyPicture};
})();
