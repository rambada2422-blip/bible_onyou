/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "10:1": "여호와께서 모세에게 이르시되 바로에게로 들어가라 내가 그의 마음과 그 신하들의 마음을 완강케 함은 나의 표징을 그들 중에 보이기 위함이며",
    "10:2": "너로 내가 애굽에서 행한 일들 곧 내가 그 가운데서 행한 표징을 네 아들과 네 자손의 귀에 전하게 하려 함이라 너희가 나를 여호와인줄 알리라",
    "10:3": "모세와 아론이 바로에게 들어가서 그에게 이르되 히브리 사람의 하나님 여호와께서 말씀하시기를 네가 어느 때까지 내 앞에 겸비치 아니하겠느냐 내 백성을 보내라 그들이 나를 섬길 것이라",
    "10:4": "네가 만일 내 백성 보내기를 거절하면 내일 내가 메뚜기로 네 경내에 들어가게 하리니",
    "10:5": "메뚜기가 지면을 덮어서 사람이 땅을 볼 수 없을 것이라 메뚜기가 네게 남은 그것 곧 우박을 면하고 남은 것을 먹으며 들에 너희를 위하여 자라는 모든 나무를 먹을 것이며",
    "10:6": "또 네 집들과 네 모든 신하의 집들과 모든 애굽 사람의 집들에 가득하리니 이는 네 아비와 네 조상이 세상에 있어 옴으로 오늘까지 보지 못하였던 것이리라 하셨다 하고 돌이켜 바로에게서 나오니",
    "10:7": "바로의 신하들이 그에게 고하되 어느 때까지 이 사람이 우리의 함정이 되리이까 그 사람들을 보내어 그 하나님 여호와를 섬기게 하소서 왕은 아직도 애굽이 망한 줄을 알지 못하시나이까 하고",
    "10:8": "모세와 아론을 바로에게로 다시 데려오니 바로가 그들에게 이르되 가서 너희 하나님 여호와를 섬기라 갈 자는 누구 누구뇨",
    "10:9": "모세가 가로되 우리가 여호와 앞에 절기를 지킬것인즉 우리가 남녀 노소와 우양을 데리고 가겠나이다",
    "10:10": "바로가 그들에게 이르되 내가 너희와 너희 어린 것들을 보내면 여호와를 너희와 함께하게 함과 일반이니라 삼갈찌어다 너희 경영이 악하니라",
    "10:11": "그는 불가하니 너희 남정만 가서 여호와를 섬기라 이것이 너희의 구하는 바니라 이에 그들이 바로 앞에서 쫓겨나니라",
    "10:12": "여호와께서 모세에게 이르시되 네 손을 애굽 땅 위에 들어 메뚜기로 애굽 땅에 올라와서 우박에 상하지 아니한 밭의 모든 채소를 먹게 하라",
    "10:13": "모세가 애굽 땅 위에 그 지팡이를 들매 여호와께서 동풍을 일으켜 온 낮과 온 밤에 불게 하시니 아침에 미쳐 동풍이 메뚜기를 불어 들인지라",
    "10:14": "메뚜기가 애굽 온 땅에 이르러 그 사방에 내리매 그 해가 심하니 이런 메뚜기는 전에도 없었고 후에도 없을러라",
    "10:15": "메뚜기가 온 지면에 덮여 날으매 땅이 어둡게 되었고 메뚜기가 우박에 상하지 아니한 밭의 채소와 나무 열매를 다 먹었으므로 애굽 전경에 나무나 밭의 채소나 푸른것은 남지 아니하였더라",
    "10:16": "바로가 모세와 아론을 급히 불러서 이르되 내가 너희 하나님 여호와와 너희에게 득죄하였으니",
    "10:17": "청컨대 나의 죄를 이번만 용서하고 너희 하나님 여호와께 구하여 이 죽음만을 내게서 떠나게 하라",
    "10:18": "그가 바로에게서 나가서 여호와께 구하매",
    "10:19": "여호와께서 돌이켜 강렬한 서풍이 불게 하사 메뚜기를 홍해에 몰아 넣으시니 애굽 온 지경에 메뚜기가 하나도 남지 아니하니라",
    "10:20": "그러나 여호와께서 바로의 마음을 강퍅케 하셨으므로 이스라엘 자손을 보내지 아니하였더라"
  };
  const [twig,basket]=BO.palaceWatchScenes[7].clues;
  const labels={
    question:'바로의 물음',company:'함께 갈 사람과 가축',limit:'바로가 내건 조건',
    east:'동풍의 방향',twig:twig.name,basket:basket.name,west:'서풍의 방향',shore:'메뚜기가 떠난 뒤',king:'백성을 보내지 않은 바로'
  };
  function button(text,click){return el('button',{type:'button',class:'pf-action',on:{click}},text);}
  function photo(key,alt){
    return el('img',{src:BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg',alt,draggable:'false'});
  }
  function pin(label,x,y,click){
    return el('button',{type:'button',class:'pf-pin','aria-label':label,
      style:'left:clamp(24px,'+x+'%,calc(100% - 24px));top:clamp(24px,'+y+'%,calc(100% - 24px))',
      on:{click}},el('span',{'aria-hidden':'true'}));
  }
  function page(ref,close){app.openFieldScroll('10:1–20',verses,ref,close);}
  // 2차-04: 8~10세는 칸 단추 없이 아래 '다음' 단추 하나로 동풍 → 지나간 밭 → 서풍을 차례로 본다.
  const SURVEY=['east','field','west'];
  function youngNext(marks,here){return SURVEY.find(key=>key!==here&&(key==='field'?!(marks.twig||marks.basket):!marks[key])) || 'west';}
  function compareWinds(marks){
    const trigger=button('바람 견주기',()=>{
      const dialog=el('dialog',{class:'wind-compare','aria-label':'두 바람의 사진'});
      const question=el('h2',{});
      const pair=el('div',{class:'wind-pair'});
      const feedback=el('p',{role:'status'});
      let first=true;
      const cards=[['동풍','서 ← 동','locust-swarm','들판을 덮은 메뚜기 떼'],['서풍','서 → 동','wind','풀이 눕고 바다 쪽 하늘이 열린다']].map(([wind,arrow,key,alt],i)=>{
        const card=el('button',{type:'button',class:'wind-card','aria-pressed':'false',on:{click:()=>{
          cards.forEach((c,j)=>{
            c.setAttribute('aria-pressed',String(i===j));
            c.classList.toggle('wind-retry',i===j&&i!==(first?1:0));
          });
          if(first){
            if(!i){feedback.textContent='들판 위에 떼가 보여요. 떠날 때의 바람을 다시 찾아봐요.';return;}
            feedback.textContent='서풍 · 출 10:19';
            first=false;question.textContent='메뚜기가 날아온 때는 어느 쪽인가요?';
          }else{
            if(i){feedback.textContent='서풍에 메뚜기가 떠났어요. 날아온 때의 사진을 찾아봐요.';return;}
            question.textContent='온 때와 떠난 때를 모두 찾았어요.';
            feedback.textContent='동풍 · 날아온 때 · 출 10:13 / 서풍 · 떠난 때 · 출 10:19';
            if(!marks.windPair){marks.windPair=true;app.save();}
            cards.forEach(c=>{c.disabled=true;c.setAttribute('aria-pressed','true');});
            close.focus({preventScroll:true});
          }
        }}},photo(key,alt),el('b',{},wind),el('span',{},arrow));
        pair.append(card);
        return card;
      });
      const close=button('사진으로 돌아가기',()=>dialog.close());
      question.textContent='메뚜기가 떠난 때는 어느 쪽인가요?';
      dialog.append(el('strong',{},'『탐험대 이야기』 휴의 두 사진'),question,pair,feedback,close);
      dialog.addEventListener('close',()=>{dialog.remove();trigger.focus({preventScroll:true});},{once:true});
      trigger.after(dialog);dialog.showModal();
    });
    trigger.classList.add('wind-button');
    return trigger;
  }
  // 영상의 대사와 낭독은 동풍(10:12–15)이다. 서풍 사진에는 다음 장면의 첫 문장을 표시한다.
  function alignStory(hero,view){
    const panel=hero.closest('.palace-screen')?.querySelector('.palace-panel');
    const reading=panel?.querySelector('details.palace-reading');
    if(!reading)return;
    const summary=reading.querySelector('summary');
    const bar=panel.querySelector('.young-bar');
    panel.querySelector('.wind-account')?.remove();
    if(view!=='west'){
      if(bar&&reading.contains(bar))reading.before(bar);
      if(summary.dataset.windLabel)summary.textContent=summary.dataset.windLabel;
      return;
    }
    summary.dataset.windLabel ||= summary.textContent;
    summary.textContent='동풍 때의 글과 낭독';
    if(bar)summary.after(bar);
    const words=BO.palaceChapters[7].beats[4].words;
    reading.before(el('p',{class:'wind-account'},words.slice(0,words.indexOf('.')+1)));
  }
  function field(hero,slot,view,s,openBook,switchView,shutter,music,advance,openMediaDialog){
    const marks=app.state.palace.locustMarks ||= {};
    const young=app.palaceWatch.young(7);
    // 영상 뒤 처음 열리는 칸은 동풍부터 (아직 아무것도 기록하지 않았을 때만).
    if(young&&view==='field'&&!marks.east&&!marks.twig&&!marks.basket)view='east';
    hero.dataset.locustView=view;delete hero.dataset.locustTodo;delete hero.dataset.locustNudge;hero.tourNudge=null;
    // 8~10세: 이 칸에서 기록할 것이 남은 동안 표시한다. 그동안 아래 '다음'은 옅고, 밭 사진의 두 원은 금빛이다 (우박·흑암과 같은 규칙).
    // (12-17 아이 흉내 13판: 진한 '지나간 밭으로'·'서풍 기록으로'만 거듭 눌렀고 사진의 원은 누르지 않았다.)
    // 12-18 고침 71: 11세 이상은 원정에서 할 일 전에 '다음'을 눌러 알림만 뜬 뒤에만 (palace.js가 data-tour-nudge를 붙임) 표시한다.
    // 지나간 밭은 두 원을 금빛으로, 바람 칸은 아래 '다음'만 옅게 (방향 단추는 늘 진하다), 서풍을 기록했는데 다른 칸이 남았으면 그 칸 단추.
    // 할 일을 마치면 표시를 거둔다.
    function markTodo(pending){
      if(young){hero.toggleAttribute('data-locust-todo',pending);return;}
      if(hero.dataset.tourNudge!=='locust')return;
      const other=view==='west'&&!pending?(!marks.east?'east':!(marks.twig||marks.basket)?'field':''):'';
      if(pending)hero.dataset.locustNudge=view==='field'?'pins':'wind';
      else if(other)hero.dataset.locustNudge=other;
      else{delete hero.dataset.locustNudge;delete hero.dataset.tourNudge;}
    }
    const title=el('b',{class:'pf-place'}),status=el('p',{class:'pf-feedback',role:'status'});
    const tools=el('div',{class:'pf-tools'},title);slot.replaceChildren(tools);
    function mark(key){marks[key]=true;app.save();}
    function read(key,ref){mark(key);openBook(ref);}
    function tabs(places,storeKey,name){
      const group=el('div',{class:'locust-tabs',role:'group','aria-label':name});
      for(const [key,label] of places){
        const control=button(label,()=>{
          // 8~10세: 왕궁 화면의 '다음' 단추가 누르는 서풍 칸 단추가 아직 남은 기록으로 데려간다.
          const dest=young&&storeKey==='locustPlace'&&key==='west'?youngNext(marks):key;
          s[storeKey]=dest;app.save();switchView(dest);
          slot.querySelector('.locust-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
        });
        control.dataset.locustTab=key;control.setAttribute('aria-pressed',String(view===key));group.append(control);
      }
      return group;
    }
    const survey=['field','east','west'].includes(view);
    if(survey){
      hero.dataset.locustSurvey='true';
      queueMicrotask(()=>{if(hero.dataset.locustView===view)alignStory(hero,view);});
      const group=tabs([['east','날아온 떼'],['field','지나간 밭'],['west','떠난 떼']],'locustPlace','휴의 현장 기록');
      if(young){
        group.hidden=true;
        // 왕궁 화면은 서풍 칸이 아니면 '서풍 기록으로'라고 적는다. 8~10세는 실제로 갈 칸 이름으로 고쳐 적는다.
        queueMicrotask(()=>{
          const next=slot.closest('.palace-screen')?.querySelector('.palace-foot .onpaper');
          const dest=youngNext(marks,view);
          if(next&&view!=='west'&&dest!=='west')next.textContent=dest==='field'?'지나간 밭으로':'동풍 기록으로';
        });
      }
      tools.append(group);
    }else delete hero.dataset.locustSurvey;
    if(view==='field'){
      title.textContent=young?'수확할 것이 남았을까?':'최온의 현장 수첩 · 수확할 것이 남았을까?';
      hero.replaceChildren(photo('twig','농부가 잎 없는 줄기를 들고 있고 아래쪽 바구니가 비어 있다'));
      const count=()=>Number(!!marks.twig)+Number(!!marks.basket);
      // 원정과 어린이의 순서대로 보기에서는 한 곳을 기록한다. 단독 자유 관찰은 바로 넘어갈 수도 있다.
      const required=young||hero.dataset.locustTour==='true';
      const guidance=()=>[
        required?'0/2 · 줄기나 바구니 하나를 짚어요. 더 찾기는 선택!':'0/2 · 줄기와 바구니 살피기는 선택이에요.',
        '1/2 · 기록 완료! 한 곳 더 볼 수 있어요.',
        '두 모습을 수첩에 나란히 담았어요. · 2/2'
      ][count()];
      const inset=el('button',{type:'button',class:'locust-inset',hidden:true});
      hero.append(inset);
      for(const [key,spot] of [['twig',twig],['basket',basket]]){
        const ring=pin(spot.name,spot.x,spot.y,()=>{
          if(!marks[key]){mark(key);shutter();}
          ring.setAttribute('aria-pressed','true');markTodo(false);
          inset.replaceChildren(photo(spot.detailPhoto,spot.name+' 확대'));
          inset.setAttribute('aria-label',spot.name+' 크게 보기');
          inset.hidden=false;
          inset.onclick=()=>{
            const close=button('들판으로',()=>dialog.close());
            const dialog=el('dialog',{class:'locust-photo','aria-label':spot.name},
              photo(spot.detailPhoto,spot.name+' 확대'),el('p',{},spot.note),close);
            dialog.addEventListener('close',()=>{
              dialog.remove();inset.hidden=true;ring.focus({preventScroll:true});
            },{once:true});
            tools.append(dialog);dialog.showModal();
          };
          status.textContent=(young?'':spot.note+' ')+guidance();
          const reminder=hero.closest('.palace-screen')?.querySelector('.palace-tour-need');
          if(reminder){reminder.hidden=true;reminder.textContent='';}
        });
        ring.setAttribute('aria-pressed',String(!!marks[key]));hero.append(ring);
      }
      status.textContent=guidance();markTodo(!count());hero.tourNudge=()=>markTodo(!count());
      tools.append(status);
      if(young)status.dataset.youngTask='';
      else{
        if(app.locustNotebook)tools.append(app.locustNotebook(marks,false,openMediaDialog));
        tools.append(button('들판의 기록 · 출 10:15',()=>openBook('10:15')));
      }
      return null;
    }
    if(view==='arrival'||view==='east'||view==='west'){
      const east=view!=='west', side=east?'east':'west', wind=east?'동풍':'서풍';
      const start=east?4:0, end=east?0:4, key=east?'locustEastDial':'locustWestDial';
      let value=Number.isInteger(s[key]) && s[key]>=0 && s[key]<=4?s[key]:start;
      title.textContent=(young?'':'휴의 바람 기록계 · ')+wind+(east?'':' · 출 10:19');
      hero.replaceChildren(east?photo('locust-swarm','들판 위 하늘을 덮으며 날아오는 메뚜기 떼'):photo('wind','풀잎이 눕고 바다 쪽 하늘이 열린다'));
      // 8~10세 영상 칸은 예상 고르기 한 가지만 한다. 바람 기록은 영상 뒤 현장에서 한다.
      if(young&&view==='arrival'){title.textContent='날아오는 메뚜기 떼';return 'palace-locust-east';}
      // 바람은 본문대로 흐른다. 플레이어는 관측 손잡이만 움직인다.
      const clue=el('span',{},east?'서 ← 동':'서 → 동');
      const trace=el('div',{class:'locust-trace '+side,'aria-hidden':'true'},clue);
      // 동풍 때는 왼쪽으로, 서풍 때는 오른쪽으로 휘는 관측 깃발. 정지 모드에서도 방향을 읽을 수 있다.
      const vane=el('span',{class:'locust-vane '+side,'aria-hidden':'true'},el('i',{}));
      const map=el('div',{class:'locust-map','aria-hidden':'true'},vane,trace);
      hero.append(map);
      const instruction=east?'동쪽에서 서쪽으로':'서쪽에서 동쪽으로';
      const slider=el('input',{type:'range',min:0,max:4,step:1,value,'aria-label':wind+' 관측 손잡이'});
      const sides=[0,4].map((edge,i)=>{
        const arrow=button(i?'동 →':'← 서',()=>{
          if(edge===end){move(edge);return;}
          clue.hidden=false;
          map.classList.add('retrace');
          status.textContent=young?'깃발 끝이 향한 쪽을 짚어요.':'깃발과 반대예요. 바람이 불어오는 곳과 가는 곳을 구별해 봐요.';
        });
        arrow.setAttribute('aria-label',(i?'동':'서')+'쪽으로 기록');
        return arrow;
      });
      const track=el('div',{class:'locust-track'},sides[0],slider,sides[1]);
      const step=button('한 칸 따라가기',()=>move(value+(east?-1:1)));
      const compare=compareWinds(marks);
      function sync(){
        slider.value=String(value);
        const progress=Math.abs(value-start);
        slider.setAttribute('aria-valuetext',instruction+' · '+progress+'/4');
        step.disabled=value===end;
        compare.hidden=!(marks.east&&marks.west);
        map.classList.remove('retrace');
        vane.style.left=(16+value*17)+'%';
        clue.hidden=!(young&&east||value===end);markTodo(!marks[side]);
        status.textContent=value===end?(young?'방향을 기록했어요.':wind+' · '+instruction+' 기록했어요.'):
          young?'깃발을 보고 방향을 골라요.':app.state.tier==='t3'?'바람의 이름은 어디에서 따왔을까요? 떼가 갈 쪽을 골라요.':'깃발을 보고 떼가 갈 쪽을 고르거나 손잡이를 끌어요.';
      }
      function move(to){
        value=Math.min(4,Math.max(0,to));s[key]=value;
        if(value===end&&!marks[side]){mark(side);shutter();}else app.save();
        sync();
      }
      slider.addEventListener('input',()=>move(Number(slider.value)));
      sync();tools.append(track,status,step);hero.tourNudge=()=>markTodo(!marks[side]);
      if(!young&&survey&&app.locustNotebook)tools.append(app.locustNotebook(marks,false,openMediaDialog));
      tools.append(compare);
      if(young)track.dataset.youngTask='';
      else tools.append(button(wind+'의 기록 · 출 '+(east?'10:13':'10:19'),()=>openBook(east?'10:13':'10:19')));
      return east?'palace-locust-east':'palace-locust-west';
    }
    const views={
      question:['왕궁에 불려 온 두 사람','audience','왕궁에 선 모세와 아론','10:8',null],
      company:['누가 함께 갈까?','flock','왕좌의 바로가 가리키는 쪽에 모세와 아론이 서 있다','10:9','palace-court'],
      limit:['바로가 내건 조건','throne','왕좌에 앉아 있는 바로','10:11','palace-court'],
      shore:['서풍 뒤의 바다','locust-empty-shore','왼쪽에 갈대가 보이고 메뚜기가 떠난 바다 위로 빈 수평선이 이어진다','10:19','palace-locust-west'],
      king:['그 뒤 왕궁에서','hail-end','왕궁 문 쪽을 바라보는 바로와 신하들','10:20',null]
    };
    const [heading,key,alt,ref,cue]=views[view];title.textContent=(young?'':view==='question'?'최온과 찾기 · ':'온우의 기록 · ')+heading;
    hero.replaceChildren(photo(key,alt));
    if(view==='question'){
      const people=pin('왕 앞의 두 사람 살펴보기',25,52,()=>read(view,ref));
      hero.append(people);
      status.textContent=young?'왕 앞에 선 두 사람을 짚어 보세요.':'『탐험대 이야기』 왕 앞에 선 두 사람을 짚고, 바로가 무엇을 물었는지 읽어 보세요.';
      if(young)people.dataset.youngTask='';
      tools.append(status);
    }else{
      if((view==='shore'||view==='king')&&!young)tools.append(tabs([['shore','바닷가 보기'],['king','바로 보기']],'locustEnding','온우의 두 기록'));
      tools.append(button(labels[view]+' · 출 '+ref,()=>read(view,ref)));
    }
    return cue;
  }
  function journal(openBook){
    const marks=app.state.palace.locustMarks;
    if(!marks||!Object.keys(marks).length)return null;
    const entry=el('section',{class:'pf-entry'},el('h3',{},'메뚜기가 온 들과 두 바람'),el('p',{},'『탐험대 이야기』 관찰 기록'),
      el('ul',{},Object.entries(labels).filter(([key])=>marks[key]).map(([,name])=>el('li',{},name))));
    if(marks.twig&&marks.basket)entry.append(el('div',{class:'locust-pair'},...[twig,basket].map(spot=>
      el('figure',{},photo(spot.detailPhoto,spot.name+' 확대'),el('figcaption',{},spot.name)))));
    if(app.locustNotebook&&!app.palaceWatch.young(7)&&(marks.windNotebook||marks.east||marks.west||marks.twig||marks.basket)){
      entry.append(app.locustNotebook(marks,true));
    }
    if(marks.east&&marks.west){
      if(marks.windPair)entry.append(el('p',{},'✓ 두 바람 대조 · 출 10:13, 19'));
      entry.append(compareWinds(marks));
    }
    if(marks.shore&&marks.king)entry.append(button('말씀 인장 · 출 10:19–20',()=>openBook('10:20')));
    return entry;
  }
  app.palaceLocust={field,journal,verses,page};
})();
