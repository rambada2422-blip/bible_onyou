/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "9:18": "내일 이맘때면 내가 중한 우박을 내리리니 애굽 개국 이래로 그 같은 것이 있지 않던 것이리라",
    "9:19": "이제 보내어 네 생축과 네 들에 있는 것을 다 모으라 사람이나 짐승이나 무릇 들에 있어서 집에 돌아오지 않은 자에게는 우박이 그 위에 내리리니 그것들이 죽으리라 하셨다 하라 하시니라",
    "9:20": "바로의 신하 중에 여호와의 말씀을 두려워하는 자들은 그 종들과 생축을 집으로 피하여 들였으나",
    "9:21": "여호와의 말씀을 마음에 두지 아니하는 자는 그 종들과 생축을 들에 그대로 두었더라",
    "9:22": "여호와께서 모세에게 이르시되 너는 하늘을 향하여 손을 들어 애굽 전국에 우박이 애굽 땅의 사람과 짐승과 밭의 모든 채소에 내리게 하라",
    "9:23": "모세가 하늘을 향하여 지팡이를 들매 여호와께서 뇌성과 우박을 보내시고 불을 내려 땅에 달리게 하시니라 여호와께서 우박을 애굽 땅에 내리시매",
    "9:24": "우박의 내림과 불덩이가 우박에 섞여 내림이 심히 맹렬하니 애굽 전국에 그 개국 이래로 그같은 것이 없던 것이라",
    "9:25": "우박이 애굽 온 땅에서 사람과 짐승을 무론하고 무릇 밭에 있는 것을 쳤으며 우박이 또 밭의 모든 채소를 치고 들의 모든 나무를 꺽었으되",
    "9:26": "이스라엘 자손의 거한 고센 땅에는 우박이 없었더라",
    "9:27": "바로가 사람을 보내어 모세와 아론을 불러 그들에게 이르되 이번은 내가 범죄하였노라 여호와는 의로우시고 나와 나의 백성은 악하도다",
    "9:28": "여호와께 구하여 이 뇌성과 우박을 그만 그치게 하라 내가 너희를 보내리니 너희가 다시는 머물지 아니하리라",
    "9:29": "모세가 그에게 이르되 내가 성에서 나가자 곧 내 손을 여호와를 향하여 펴리니 그리하면 뇌성이 그치고 우박이 다시 있지 않을지라 세상이 여호와께 속한 줄을 왕이 알리이다",
    "9:30": "그러나 왕과 왕의 신하들이 여호와 하나님을 아직도 두려워 아니할 줄을 내가 아나이다",
    "9:31": "때에 보리는 이삭이 나왔고 삼은 꽃이 피었으므로 삼과 보리가 상하였으나",
    "9:32": "그러나 밀과 나맥은 자라지 아니한고로 상하지 아니하였더라",
    "9:33": "모세가 바로를 떠나 성에서 나가서 여호와를 향하여 손을 펴매 뇌성과 우박이 그치고 비가 땅에 내리지 아니하니라",
    "9:34": "바로가 비와 우박과 뇌성의 그친 것을 볼 때에 다시 범죄하여 마음을 완강케 하니 그와 그 신하가 일반이라",
    "9:35": "바로의 마음이 강퍅하여 이스라엘 자손을 보내지 아니하였으니 여호와께서 모세에게 말씀하심과 같더라"
  };
  const [barley,ice]=BO.palaceWatchScenes[6].clues;
  const fields={
    field:{image:'barley',name:'우박이 내린 들판',alt:'꺾인 보리 이삭 아래 흙 위에 흰 우박 알갱이가 남아 있다',
      spots:[{...barley,key:'barley'},{...ice,key:'ice'}],cue:'palace-hail-storm'},
    goshen:{image:'goshen',name:'고센의 밭',alt:'고센 마을의 집 앞에 보리와 채소가 자라고 있다',
      spots:[{key:'crop',name:'고센의 보리밭',x:35,y:54,note:'고센의 밭을 관찰 기록에 담았어요.'}],cue:'palace-hail-goshen'}
  };
  const labels={shelter:'가축이 들어간 집',outside:'들에 남은 사람과 가축의 기록',storm:'처마 밖의 우박',barley:barley.name,ice:ice.name,crop:'고센의 보리밭',
    goshenVerse:'고센의 기록',plea:'바로가 한 부탁',moses:'모세가 전한 말',cleared:'우박이 멎은 뒤',king:'바로의 마지막 반응'};
  const button=(text,action)=>el('button',{type:'button',class:'pf-action',on:{click:action}},text);
  function pic(key,alt){
    if(key==='goshen')return app.pic('plague-goshen','',alt);
    return el('img',{src:BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg',alt,draggable:'false'});
  }
  function page(ref,close){app.openFieldScroll('9:18–35',verses,ref,close);}
  function field(hero,slot,view,s,openBook,switchView,shutter){
    const marks=app.state.palace.hailMarks ||= {};
    const title=el('b',{class:'pf-place'}), feedback=el('p',{class:'pf-feedback',role:'status'});
    const tools=el('div',{class:'pf-tools'},title);
    hero.dataset.hailView=view;slot.replaceChildren(tools);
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
      title.textContent='휴의 확대경 · '+here.name;
      const glass=el('span',{class:'hail-glass','aria-hidden':'true'},pic(here.image,''));
      const surface=el('div',{class:'hail-loupe',tabindex:'0',role:'group','aria-label':'밭 확대경 · 사진을 짚거나 방향키로 움직이고 엔터로 기록하기'},
        pic(here.image,here.alt),glass);
      const count=el('span',{class:'kiln-counter','aria-hidden':'true'});
      hero.replaceChildren(surface,count);
      const capture=button('흔적 찍기',take);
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
          view==='field'?'이삭과 흙 위의 흰 알을 확대해 보세요.':'보리가 자라는 밭까지 확대경을 옮겨 보세요.';
      }
      function saveAim(){s[key]={x,y};app.save();}
      function take(){
        const hit=match();
        if(!hit){feedback.textContent='다른 곳을 짚어 보세요. 단서 따라가기를 눌러도 돼요.';return;}
        saveAim();remember(hit.key);shutter();move(x,y);feedback.textContent=hit.note+' · '+count.textContent;
      }
      function point(e){const r=surface.getBoundingClientRect();move((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);}
      surface.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        surface.setPointerCapture(e.pointerId);point(e);saveAim();
      });
      surface.addEventListener('pointermove',e=>{if(surface.hasPointerCapture(e.pointerId))point(e);});
      surface.addEventListener('lostpointercapture',saveAim);
      surface.addEventListener('keydown',e=>{
        const delta={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];
        if(delta){e.preventDefault();move(x+delta[0],y+delta[1]);saveAim();}
        if(e.key==='Enter'||e.key===' '){e.preventDefault();take();}
      });
      move(x,y);
      tools.append(tabs([['field','우박 맞은 밭'],['goshen','고센 밭']],'hailPlace','휴가 살필 장소'),capture,hint,feedback);
      if(view==='goshen')tools.append(button('고센의 기록 · 출 9:26',()=>read('goshenVerse','9:26')));
      return here.cue;
    }
    if(view==='shelter'||view==='storm'){
      const shelter=view==='shelter';
      title.textContent=shelter?'경고를 들은 사람들':'처마에서 바라본 들';
      hero.replaceChildren(pic(shelter?'hail-shelter':'hail-storm',shelter?'사람이 줄을 잡고 소를 집 안으로 들인다':'처마 밖 들판에 우박이 쏟아진다'));
      hero.append(el('button',{type:'button',class:'pf-pin','aria-label':shelter?'문간의 가축 살펴보기':'처마 밖 우박 살펴보기',
        style:shelter?'left:85%;top:58%':'left:68%;top:25%',on:{click:()=>read(view,shelter?'9:20':'9:23')}},el('span',{'aria-hidden':'true'})));
      feedback.textContent=shelter?'『탐험대 이야기』 최온과 소가 어디로 가는지 찾아보세요.':'들판의 우박을 짚은 뒤, 예상 하나를 골라 영상을 보세요.';
      tools.append(feedback);
      if(shelter)tools.append(button('들에 남은 이들 · 출 9:21',()=>read('outside','9:21')));
      return shelter?null:'palace-hail-storm';
    }
    const court={
      plea:['바로의 부탁','plea','왕궁에서 부탁하는 바로','9:28','바로의 약속','palace-court'],
      moses:['모세의 대답','audience','왕 앞에 선 모세와 아론','9:29','모세의 대답','palace-court'],
      cleared:['우박이 멎은 들','clearfield','우박이 멎은 뒤 젖은 들판','9:33','그친 날씨','palace-frogs-yard'],
      king:['그 뒤의 바로','hail-end','비가 그친 뒤 문을 바라보는 바로와 신하들','9:34','바로의 반응',null]
    }[view];
    title.textContent='온우의 기록 · '+court[0];hero.replaceChildren(pic(court[1],court[2]));
    if(view==='cleared'||view==='king')tools.append(tabs([['cleared','들판 보기'],['king','바로 보기']],'hailEnding','기도 뒤의 두 기록'));
    tools.append(button(court[4]+' · 출 '+court[3],()=>read(view,court[3])));
    return court[5];
  }
  function journal(openBook){
    const marks=app.state.palace.hailMarks;
    if(!marks||!Object.keys(marks).length)return null;
    const entry=el('section',{class:'pf-entry'},el('h3',{},'우박이 내린 들과 고센'),
      el('p',{},'『탐험대 이야기』 관찰 기록'),el('ul',{},Object.entries(labels).filter(([key])=>marks[key]).map(([,label])=>el('li',{},label))));
    if(marks.cleared&&marks.king)entry.append(button('말씀 인장 · 출 9:33–35',()=>openBook('9:35')));
    return entry;
  }
  app.palaceHail={field,journal,verses,page};
})();
