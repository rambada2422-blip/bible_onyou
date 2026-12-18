/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "9:18": "내일 이맘때면 내가 중한 우박을 내리리니 애굽 개국 이래로 그같은 것이 있지 않던 것이리라",
    "9:19": "이제 보내어 네 생축과 네 들에 있는 것을 다 모으라 사람이나 짐승이나 무릇 들에 있어서 집에 돌아오지 않은 자에게는 우박이 그 위에 내리리니 그것들이 죽으리라 하셨다 하라 하시니라",
    "9:20": "바로의 신하 중에 여호와의 말씀을 두려워하는 자들은 그 종들과 생축을 집으로 피하여 들였으나",
    "9:21": "여호와의 말씀을 마음에 두지 아니하는 자는 그 종들과 생축을 들에 그대로 두었더라",
    "9:22": "여호와께서 모세에게 이르시되 너는 하늘을 향하여 손을 들어 애굽 전국에 우박이 애굽 땅의 사람과 짐승과 밭의 모든 채소에 내리게 하라",
    "9:23": "모세가 하늘을 향하여 지팡이를 들매 여호와께서 뇌성과 우박을 보내시고 불을 내려 땅에 달리게 하시니라 여호와께서 우박을 애굽 땅에 내리시매",
    "9:24": "우박의 내림과 불덩이가 우박에 섞여 내림이 심히 맹렬하니 애굽 전국에 그 개국 이래로 그같은 것이 없던 것이라",
    "9:25": "우박이 애굽 온 땅에서 사람과 짐승을 무론하고 무릇 밭에 있는 것을 쳤으며 우박이 또 밭의 모든 채소를 치고 들의 모든 나무를 꺾었으되",
    "9:26": "이스라엘 자손의 거한 고센 땅에는 우박이 없었더라",
    "9:27": "바로가 사람을 보내어 모세와 아론을 불러 그들에게 이르되 이번은 내가 범죄하였노라 여호와는 의로우시고 나와 나의 백성은 악하도다",
    "9:28": "여호와께 구하여 이 뇌성과 우박을 그만 그치게 하라 내가 너희를 보내리니 너희가 다시는 머물지 아니하리라",
    "9:29": "모세가 그에게 이르되 내가 성에서 나가자 곧 내 손을 여호와를 향하여 펴리니 그리하면 뇌성이 그치고 우박이 다시 있지 않을찌라 세상이 여호와께 속한 줄을 왕이 알리이다",
    "9:30": "그러나 왕과 왕의 신하들이 여호와 하나님을 아직도 두려워 아니할 줄을 내가 아나이다",
    "9:31": "때에 보리는 이삭이 나왔고 삼은 꽃이 피었으므로 삼과 보리가 상하였으나",
    "9:32": "그러나 밀과 나맥은 자라지 아니한고로 상하지 아니하였더라",
    "9:33": "모세가 바로를 떠나 성에서 나가서 여호와를 향하여 손을 펴매 뇌성과 우박이 그치고 비가 땅에 내리지 아니하니라",
    "9:34": "바로가 비와 우박과 뇌성의 그친 것을 볼 때에 다시 범죄하여 마음을 완강케 하니 그와 그 신하가 일반이라",
    "9:35": "바로의 마음이 강퍅하여 이스라엘 자손을 보내지 아니하였으니 여호와께서 모세에게 말씀하심과 같더라"
  };
  const [barley,ice]=BO.palaceWatchScenes[6].clues;
  const fields={
    field:{image:'hail-07-egypt',name:'우박이 내린 들판',alt:'꺾인 보리 이삭 아래 흙 위에 흰 우박 알갱이가 남아 있다',
      spots:[{...barley,key:'barley'},{...ice,key:'ice'}],cue:'palace-hail-storm'},
    goshen:{image:'hail-07-goshen',name:'고센의 밭',alt:'고센 밭에 온전한 보리 이삭이 줄기에 달려 서 있다',
      spots:[{key:'crop',name:'고센의 보리밭',x:35,y:54,note:'고센의 밭을 관찰 기록에 담았어요.'}],cue:'palace-hail-goshen'}
  };
  const labels={shelter:'가축이 들어간 집',outside:'들에 남은 사람과 가축의 기록',storm:'처마 밖의 우박',barley:barley.name,ice:ice.name,crop:'고센의 보리밭',
    goshenVerse:'고센의 기록',plea:'바로가 한 부탁',moses:'모세가 전한 말',cleared:'우박이 멎은 뒤',king:'바로의 마지막 반응'};
  const button=(text,action)=>el('button',{type:'button',class:'pf-action',on:{click:action}},text);
  function pic(key,alt){
    return el('img',{src:BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg',alt,draggable:'false'});
  }
  function page(ref,close){app.openFieldScroll('9:18–35',verses,ref,close);}
  const shadeCaption='『탐험대 이야기』 작업대에서 찾은 천으로 등불 가리개를 만들었어요. 불빛을 좁게 모을 수 있어요.';
  function shadeSvg(stage){
    const s=stage==='cloth'||stage==='crafted'||stage==='returned'?stage:'none';
    const wrap=el('div',{class:'hail-bench',role:'img','data-shade-stage':s,
      'aria-label':s==='crafted'?'등불 둘레에 천 가리개를 둘러 불빛을 좁게 모은 작업대':
        s==='cloth'?'작업대 위에서 천을 집어 등불 곁에 펼쳐 둔 모습':
        s==='returned'?'천 가리개를 풀어 작업대 제자리에 접어 둔 모습':'접힌 천과 여행자 등불이 놓인 집 안 작업대'});
    wrap.innerHTML=
      '<svg class="hail-bench-svg" viewBox="0 0 360 202" aria-hidden="true">'+
        '<rect x="0" y="0" width="360" height="202" fill="#e8dcc4"/>'+
        '<rect x="0" y="0" width="360" height="118" fill="#efe4cf"/>'+
        '<rect x="14" y="14" width="332" height="90" rx="8" fill="#dfd0b2" stroke="#b9a078" stroke-width="2"/>'+
        '<path d="M14 56H346M124 14V104M236 14V104" stroke="#cbb691" stroke-width="1.5"/>'+
        /* 나무 작업대 상판과 다리 */
        '<rect x="18" y="110" width="324" height="24" rx="5" fill="#8b623b" stroke="#53371e" stroke-width="2.5"/>'+
        '<rect x="28" y="134" width="304" height="62" fill="#704c2c" stroke="#4d321a" stroke-width="2"/>'+
        '<path d="M38 122H322" stroke="#a67a4e" stroke-width="2" stroke-dasharray="18 8"/>'+
        /* 1) 접힌 천 (수집 전 또는 반납 후 작업대 왼쪽에 놓임) */
        '<g class="hail-bench-cloth-rest">' +
          '<rect x="48" y="84" width="84" height="26" rx="7" fill="#d9c69e" stroke="#7d633b" stroke-width="2"/>'+
          '<path d="M56 93h68M56 101h60" stroke="#9e8254" stroke-width="1.8" stroke-linecap="round"/>'+
          '<rect x="54" y="76" width="70" height="12" rx="5" fill="#e7d7b4" stroke="#7d633b" stroke-width="1.8"/>'+
        '</g>'+
        /* 2) 천을 집어 펼친 상태 (cloth: 등불 양옆으로 두르기 직전) */
        '<g class="hail-bench-cloth-held">' +
          '<path d="M126 74c18-10 38-10 56 0l-6 30c-14-6-30-6-44 0z" fill="#e6d4ad" stroke="#785d35" stroke-width="2"/>'+
          '<path d="M134 86h40M136 94h36" stroke="#9c7e4e" stroke-width="1.6" stroke-dasharray="5 4"/>'+
          '<path d="M188 82c14-10 26-10 38-2" fill="none" stroke="#2d6b48" stroke-width="2.4" stroke-dasharray="4 3"/>'+
          '<path d="M222 75l7 6-9 3" fill="none" stroke="#2d6b48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'+
        '</g>'+
        /* 등불 본체 (작업대 오른쪽) */
        '<g class="hail-bench-lamp">' +
          '<ellipse cx="246" cy="108" rx="34" ry="7" fill="#4f351e" fill-opacity="0.35"/>'+
          '<path d="M218 92c0-11 10-18 24-18h14c8 0 14 5 16 12l-5 16c-3 5-9 8-17 8h-16c-10 0-16-7-16-18z" fill="#b47e39" stroke="#5d3d19" stroke-width="2.2"/>'+
          '<path d="M222 82c-8 0-12 5-12 11s5 11 12 11" fill="none" stroke="#8f6027" stroke-width="2.5"/>'+
          '<path d="M270 80c7-5 13-4 15 2-4 6-10 7-15 4z" fill="#ffdf7d" stroke="#c88d2c" stroke-width="1.3"/>'+
        '</g>'+
        /* 3) 완성된 천 가리개와 좁게 모인 불빛 (crafted) */
        '<g class="hail-bench-shade-on">' +
          '<path d="M276 82l52-14v32l-52-14z" fill="#ffe48f" fill-opacity="0.52"/>'+
          '<path d="M226 64h44c6 0 10 4 10 10v28c0 5-4 8-9 8h-44c-5 0-9-3-9-8V74c0-6 4-10 8-10z" fill="#dfd0ac" stroke="#6c512c" stroke-width="2.2"/>'+
          '<path d="M222 76h54M222 88h54M222 99h54" stroke="#997a4b" stroke-width="1.6"/>'+
          '<rect x="218" y="84" width="62" height="7" rx="3.5" fill="#7c562c" stroke="#4d3217" stroke-width="1.4"/>'+
          '<rect x="268" y="75" width="12" height="16" rx="3" fill="#473018"/>'+
          '<circle cx="275" cy="83" r="4" fill="#ffe48f"/>'+
        '</g>'+
        /* 상태 표지 */
        '<rect x="104" y="150" width="152" height="28" rx="14" fill="#f7eedb" stroke="#9c7e4e" stroke-width="1.5"/>'+
        '<text x="180" y="168" text-anchor="middle" font-size="12.5" font-weight="700" fill="#3a2816">' +
          (s==='crafted'?'등불 가리개 완성':s==='cloth'?'접힌 천을 집었어요':s==='returned'?'천을 제자리에 두었어요':'작업대 · 접힌 천') +
        '</text>'+
      '</svg>';
    return wrap;
  }
  function field(hero,slot,view,s,openBook,switchView,shutter,music,advance,openMediaDialog){
    const marks=app.state.palace.hailMarks ||= {};
    // 2차-04: 8~10세는 한 화면에 한 가지만 한다 (칸 단추·말씀 단추는 접고, 할 일 하나에 표시).
    const young=app.palaceWatch.young(6);
    const title=el('b',{class:'pf-place'}), feedback=el('p',{class:'pf-feedback',role:'status'});
    const tools=el('div',{class:'pf-tools'},title);
    hero.dataset.hailView=view;slot.replaceChildren(tools);delete hero.dataset.hailTodo;
    function remember(key){marks[key]=true;app.save();}
    function read(key,ref){remember(key);openBook(ref);}
    function tabs(options,storeKey,label){
      const group=el('div',{class:'cattle-tabs',role:'group','aria-label':label});
      for(const [key,text] of options){
        const item=button(text,()=>{
          s[storeKey]=key;app.save();switchView(key);
          slot.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        });
        item.dataset.hailPlace=key;item.setAttribute('aria-pressed',String(key===view));group.append(item);
      }
      return group;
    }
    if(Object.hasOwn(fields,view)){
      const here=fields[view],key=view==='field'?'hailFieldAim':'hailGoshenAim';
      const position=s[key];
      let x=Number.isFinite(position?.x)?position.x:50,y=Number.isFinite(position?.y)?position.y:45;
      title.textContent=(young?'':'휴의 확대경 · ')+here.name;
      const glass=el('span',{class:'hail-glass','aria-hidden':'true'},pic(here.image,''));
      const surface=el('div',{class:'hail-loupe',tabindex:'0',role:'group','aria-label':'밭 확대경 · 사진을 짚거나 방향키로 움직이고 엔터로 기록하기'},
        pic(here.image,here.alt),glass);
      const count=el('span',{class:'kiln-counter','aria-hidden':'true'});
      hero.replaceChildren(surface,count);
      const drops=[];
      if(view==='field'&&!marks.lensClear){
        // 물방울은 관측창에만 붙고 작은 이삭과 우박 자체를 덮지 않는다.
        for(const [left,top] of [[12,35],[37,62],[57,35],[73,72],[83,42]]){
          const drop=el('i',{class:'hail-droplet','aria-hidden':'true',style:'left:'+left+'%;top:'+top+'%'});
          drops.push({left,top,drop});surface.append(drop);
        }
      }
      const wipe=button('닦기',()=>clear(true));
      wipe.classList.add('hail-wipe');
      wipe.setAttribute('aria-label','관측창 물방울 닦기');
      if(drops.length)hero.append(wipe);
      function clear(all=false){
        if(!drops.length)return;
        for(const point of drops){
          if(all || Math.hypot(x-point.left,y-point.top)<17)point.drop.remove();
        }
        if(drops.some(item=>item.drop.parentElement))return;
        drops.length=0;
        if(document.activeElement===wipe)surface.focus({preventScroll:true});
        wipe.remove();remember('lensClear');
        feedback.textContent='창이 맑아졌어요. 이삭과 흙을 살펴봐요.';
      }
      const capture=button('흔적 찍기',take);
      const review=button('6초 영상',()=>{
        const film=BO.plagueEvidenceFilm.show(11,{hold:true,onContinue:()=>dialog.close()});
        const dialog=el('dialog',{class:'hail-replay','aria-label':'처마 밖 우박 관찰'},film);
        dialog.addEventListener('close',()=>{dialog.remove();review.focus({preventScroll:true});},{once:true});
        tools.append(dialog);openMediaDialog(dialog);
      });
      review.classList.add('hail-review');
      review.hidden=view!=='field'||!BO.plagueEvidenceFilm||!(marks.ice||marks.barley);
      hero.append(review);
      const hint=button('단서 따라가기',()=>{
        const spot=here.spots.find(p=>!marks[p.key]) || here.spots[0];
        move(spot.x,spot.y);saveAim();capture.focus({preventScroll:true});
      });
      function match(){return here.spots.find(p=>Math.abs(x-p.x)<=12 && Math.abs(y-p.y)<=14);}
      function move(nx,ny){
        x=Math.round(Math.min(96,Math.max(4,nx)));y=Math.round(Math.min(94,Math.max(6,ny)));
        glass.style.left=x+'%';glass.style.top=y+'%';
        glass.style.setProperty('--sample-x',-x+'%');glass.style.setProperty('--sample-y',-y+'%');
        const hit=match();
        glass.classList.toggle('found',!!hit);
        count.textContent='현장 기록 '+['barley','ice','crop'].filter(k=>marks[k]).length+'/3';
        feedback.textContent=hit ? hit.name+(marks[hit.key]?' · 찍은 자리':' · 흔적을 찍어 보세요.') :
          view==='field'?'이삭과 흙 위의 흰 알을 확대해 보세요.':young?'확대경을 보리밭으로 옮겨 보세요.':'보리가 자라는 밭까지 확대경을 옮겨 보세요.';
      }
      function saveAim(){s[key]={x,y};app.save();}
      // 8~10세: 이 밭에서 찍을 흔적이 남은 동안 표시해 두면, 그동안 할 일 단추 하나만 진하고 아래 '다음'은 옅다 (흑암과 같은 규칙).
      // 확대경이 흔적 위에 없으면 '찾아 줘', 흔적 위에 있으면 '흔적 찍기'. (12-17 아이 흉내 11판: 진한 '고센 밭으로'만 거듭 누름)
      function markTodo(){
        const left=view==='field'?!(marks.barley||marks.ice):!marks.crop;
        if(young){hero.toggleAttribute('data-hail-todo',left);return;}
        // 12-18 고침 70: 11세 이상은 원정에서 할 일 전에 '다음'을 누른 뒤에만 표시가 붙는다 (palace.js).
        // 이 칸의 흔적이 남았으면 '단서 따라가기'·'흔적 찍기', 고센만 찍고 우박 맞은 밭이 남았으면 그 칸 단추, 다 찍으면 거둔다.
        if(!hero.dataset.hailNudge)return;
        if(left)hero.dataset.hailNudge='take';
        else if(view==='goshen'&&!(marks.barley||marks.ice))hero.dataset.hailNudge='field';
        else delete hero.dataset.hailNudge;
      }
      function take(){
        const hit=match();
        if(!hit){feedback.textContent=young?'다른 곳을 짚어 보세요.':view==='field'?'다른 곳을 짚어 보세요. 흙에 남은 흰 알이 보이나요?':'다른 곳을 짚어 보세요. 이삭이 달린 줄기를 찾아봐요.';return;}
        saveAim();remember(hit.key);markTodo();shutter();move(x,y);feedback.textContent=(young?hit.name:hit.note)+' · '+count.textContent;
        if(view==='field'&&BO.plagueEvidenceFilm)review.hidden=false;
      }
      function point(e){const r=surface.getBoundingClientRect();move((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);clear();}
      surface.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        surface.setPointerCapture(e.pointerId);point(e);saveAim();
      });
      surface.addEventListener('pointermove',e=>{if(surface.hasPointerCapture(e.pointerId))point(e);});
      surface.addEventListener('lostpointercapture',saveAim);
      surface.addEventListener('keydown',e=>{
        const delta={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];
        if(delta){e.preventDefault();move(x+delta[0],y+delta[1]);clear();saveAim();}
        if(e.key==='Enter'||e.key===' '){e.preventDefault();take();}
      });
      move(x,y);markTodo();
      capture.classList.add('hail-take');hint.classList.add('hail-hint');
      const places=tabs([['field','우박 맞은 밭'],['goshen','고센 밭']],'hailPlace','휴가 살필 장소');
      // 8~10세는 칸 단추 없이 아래 '다음' 단추로 밭을 옮긴다 (단추는 숨겨 두고 그대로 쓴다).
      if(young){places.hidden=true;capture.dataset.youngTask='';hint.textContent='찾아 줘';}
      tools.append(places,capture,hint);
      if(BO.hailWindow&&openMediaDialog)tools.append(BO.hailWindow.trigger(tools,openMediaDialog,shutter,view));
      tools.append(feedback);
      if(view==='goshen'&&!young)tools.append(button('고센의 기록 · 출 9:26',()=>read('goshenVerse','9:26')));
      return here.cue;
    }
    if(view==='bench'){
      const stage=app.state.palace.hailShade || '';
      title.textContent=young?'등불 가리개':'집 안 작업대 · 등불 가리개';
      const bench=shadeSvg(stage);
      hero.replaceChildren(bench);
      function setShade(nextStage,focusAction){
        app.state.palace.hailShade=nextStage;
        app.save();
        switchView('bench');
        if(focusAction)slot.querySelector('[data-shade-action="'+focusAction+'"]')?.focus({preventScroll:true});
      }
      const takeBtn=button('접힌 천 집기',()=>setShade('cloth','wrap'));
      takeBtn.dataset.shadeAction='take';
      takeBtn.disabled=stage==='cloth'||stage==='crafted';
      const wrapBtn=button('등불 둘레에 천 두르기',()=>setShade('crafted','return'));
      wrapBtn.dataset.shadeAction='wrap';
      wrapBtn.disabled=stage!=='cloth';
      const returnBtn=button('천을 제자리에',()=>setShade('returned','take'));
      returnBtn.dataset.shadeAction='return';
      returnBtn.hidden=stage!=='crafted';
      returnBtn.disabled=stage!=='crafted';
      // SVG의 천과 등불도 아래 큰 단추와 같은 작업을 한다. 끌기와 두 번 짚기를 모두 지원한다.
      const svg=bench.querySelector('svg');
      svg.style.touchAction='none';
      const at=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      svg.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return;
        const start=at(e);
        svg.setPointerCapture(e.pointerId);
        svg.onpointerup=end=>{
          if(e.pointerId!==end.pointerId)return;
          const dest=at(end);
          const cloth=start.x>25&&start.x<165&&start.y>37&&start.y<137;
          const lamp=dest.x>192&&dest.x<322&&dest.y>34&&dest.y<140;
          if(stage==='crafted'){feedback.textContent='가리개를 두른 등불이에요.';return;}
          if(lamp&&(stage==='cloth'||cloth)){setShade('crafted','return');return;}
          if(cloth&&stage!=='cloth'){takeBtn.click();return;}
          feedback.textContent=stage==='cloth'?'천을 오른쪽 등불에 맞춰요.':'왼쪽에 접힌 천부터 집어 봐요.';
        };
      };
      const backBtn=button('문간으로',()=>{
        switchView('shelter');
        slot.querySelector('.pf-action')?.focus({preventScroll:true});
      });
      feedback.textContent=young
        ? '『탐험대 이야기』 '+(stage==='crafted'?'등불 가리개를 만들었어요.':stage==='cloth'?'천을 등불 둘레에 둘러요.':stage==='returned'?'천을 제자리에 두었어요.':'천으로 등불 가리개를 만들어요.')
        : stage==='crafted'
        ? shadeCaption
        : stage==='cloth'
          ? '『탐험대 이야기』 작업대에서 접힌 천을 집었어요. 천 양끝을 등불 둘레에 둘러 가리개를 만들어요.'
          : stage==='returned'
            ? '『탐험대 이야기』 가리개 천을 풀어 작업대 제자리에 가지런히 돌려놓았어요.'
            : '『탐험대 이야기』 집 안 작업대에 접힌 천이 놓여 있어요. 천을 집어 등불 가리개를 만들어 볼 수 있어요.';
      // 8~10세는 지금 할 수 있는 단추 하나와 '문간으로'만 보인다.
      if(young)for(const b of [takeBtn,wrapBtn,returnBtn])if(b.disabled)b.hidden=true;else b.dataset.youngTask='';
      tools.append(feedback,el('div',{class:'hail-bench-actions'},takeBtn,wrapBtn,returnBtn,backBtn));
      return null;
    }
    if(view==='shelter'||view==='storm'){
      const shelter=view==='shelter';
      title.textContent=shelter?'경고를 들은 사람들':'처마에서 바라본 들';
      hero.replaceChildren(pic(shelter?'hail-shelter':'hail-storm',shelter?'사람이 줄을 잡고 소를 집 안으로 들인다':'처마 밖 들판에 우박이 쏟아진다'));
      if(!shelter)hero.append(el('span',{class:'hail-fall','aria-hidden':'true'}));
      // 8~10세 영상 칸은 예상 고르기 한 가지만 한다. 처마 밖 핀은 영상 뒤 현장에서 대신한다.
      if(young&&!shelter)return 'palace-hail-storm';
      const spot=el('button',{type:'button',class:'pf-pin','aria-label':shelter?'문간의 가축 살펴보기':'처마 밖 우박 살펴보기',
        style:shelter?'left:85%;top:58%':'left:68%;top:25%',on:{click:()=>{
          read(view,shelter?'9:20':'9:23');
          if(young&&shelter&&!tools.querySelector('[data-shade-open]'))switchView('shelter');
        }}},el('span',{'aria-hidden':'true'}));
      hero.append(spot);
      feedback.textContent=shelter?(young?(marks.shelter?'말씀을 두려워한 사람이 소를 집 안으로 들였어요.':'소가 어디로 가는지 짚어 보세요.'):'『탐험대 이야기』 최온과 소가 어디로 가는지 찾아보세요.'):'들판의 우박을 짚은 뒤, 예상 하나를 골라 영상을 보세요.';
      tools.append(feedback);
      if(young&&shelter){
        // 소를 짚은 뒤에만 작업대가 보인다 (아홉째 재앙에서 다시 쓰는 등불 가리개).
        if(!marks.shelter){spot.dataset.youngTask='';return null;}
        const benchBtn=button('작업대 살피기',()=>{
          switchView('bench');
          slot.querySelector('[data-shade-action]:not(:disabled), .pf-action')?.focus({preventScroll:true});
        });
        benchBtn.dataset.shadeOpen='';
        tools.append(benchBtn);
        return null;
      }
      if(shelter){
        const shadeNote={cloth:'천 보관 중',crafted:'등불 가리개 보관 중',returned:'천 반납 완료'}[app.state.palace.hailShade];
        const benchBtn=button('작업대 살피기',()=>{
          switchView('bench');
          slot.querySelector('[data-shade-action]:not(:disabled), .pf-action')?.focus({preventScroll:true});
        });
        tools.append(button('들에 남은 이들 · 출 9:21',()=>read('outside','9:21')),benchBtn);
        if(shadeNote)tools.append(el('span',{class:'hail-shade-pill'},shadeNote));
      }
      return shelter?null:'palace-hail-storm';
    }
    const court={
      plea:['바로의 부탁','plea','왕궁에서 부탁하는 바로','9:28','바로의 약속','palace-court'],
      moses:['모세의 대답','audience','왕 앞에 선 모세와 아론','9:29','모세의 대답','palace-court'],
      cleared:['우박이 멎은 들','clearfield','우박이 멎은 뒤 젖은 들판','9:33','그친 날씨','palace-frogs-yard'],
      king:['그 뒤의 바로','hail-end','비가 그친 뒤 문을 바라보는 바로와 신하들','9:34','바로의 반응',null]
    }[view];
    title.textContent=(young?'':'온우의 기록 · ')+court[0];hero.replaceChildren(pic(court[1],court[2]));
    if((view==='cleared'||view==='king')&&!young)tools.append(tabs([['cleared','들판 보기'],['king','바로 보기']],'hailEnding','기도 뒤의 두 기록'));
    tools.append(button(court[4]+' · 출 '+court[3],()=>read(view,court[3])));
    return court[5];
  }
  function journal(openBook){
    const marks=app.state.palace.hailMarks;
    const windows=BO.hailWindow?.journal();
    if(!marks||!windows&&!Object.keys(marks).length)return null;
    const entry=el('section',{class:'pf-entry'},el('h3',{},'우박이 내린 들과 고센'),
      el('p',{},'『탐험대 이야기』 관찰 기록'),el('ul',{},Object.entries(labels).filter(([key])=>marks[key]).map(([,label])=>el('li',{},label))));
    if(windows)entry.append(windows);
    if(marks.cleared&&marks.king)entry.append(button('말씀 인장 · 출 9:33–35',()=>openBook('9:35')));
    return entry;
  }
  app.palaceHail={field,journal,verses,page};
})();
