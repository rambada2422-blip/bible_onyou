/* 출 13:17–22 · 개역성경 KorRV (Public Domain), scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const verses = {
    "13:17": "바로가 백성을 보낸 후에 블레셋 사람의 땅의 길은 가까울지라도 하나님이 그들을 그 길로 인도하지 아니하셨으니 이는 하나님이 말씀하시기를 이 백성이 전쟁을 보면 뉘우쳐 애굽으로 돌아갈까 하셨음이라",
    "13:18": "그러므로 하나님이 홍해의 광야 길로 돌려 백성을 인도하시매 이스라엘 자손이 애굽 땅에서 항오를 지어 나올 때에",
    "13:19": "모세가 요셉의 해골을 취하였으니 이는 요셉이 이스라엘 자손으로 단단히 맹세케 하여 이르기를 하나님이 필연 너희를 권고하시리니 너희는 나의 해골을 여기서 가지고 나가라 하였음이었더라",
    "13:20": "그들이 숙곳에서 발행하여 광야 끝 에담에 장막을 치니",
    "13:21": "여호와께서 그들 앞에 행하사 낮에는 구름 기둥으로 그들의 길을 인도하시고 밤에는 불기둥으로 그들에게 비취사 주야로 진행하게 하시니",
    "13:22": "낮에는 구름 기둥, 밤에는 불 기둥이 백성 앞에서 떠나지 아니하니라"
  };
  function scroll(ref, closed) { app.openFieldScroll('13:17–22', verses, ref, closed); }
  function action(label, click) {
    const button = el('button', {type:'button', class:'pillar-action', on:{click}}, label);
    return app.tapAfterDrag(button);
  }
  // SVG 자원 하나에서 두 풍경을 가져온다. 그림 안의 ID는 게임 무대와 공유하지 않는다.
  const pictures = {};
  function landscape(night, still = false) {
    const state = night ? 'night' : 'day';
    const key = state + (still ? '-print' : '');
    if (!pictures[key]) {
      const svg = new DOMParser().parseFromString(BO.art.ex09, 'image/svg+xml').documentElement;
      svg.querySelector('#ex09-state-' + (night ? 'day' : 'night')).remove();
      svg.querySelector('#ex09-state-' + state).removeAttribute('style');
      if (still) svg.querySelector('style')?.remove();
      pictures[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    }
    return pictures[key];
  }

  // 관찰 일지의 두 칸 (낮 칸 = 구름 기둥, 밤 칸 = 불 기둥). 출 13:21–22.
  // 아이가 바꾸는 것은 보는 때뿐이다. 기둥은 도장과 상관없이 두 풍경에 늘 서 있다.
  const times = ['낮','밤'], pillarNames = ['구름 기둥','불 기둥'], stampIcons = ['cloud','fire'];
  function stamps() {
    const saved = app.state.pillarStamps;
    return [0,1].map(i => Array.isArray(saved) && saved[i] === true);
  }

  function create(screen, stage, rememberPosition, journey) {
    const score = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const hasAudio = !score.button.hidden;
    const events = ['pointerdown','keydown','click'];
    let cue, reading = false, bookOpen = false;
    let lens = null, fromPair = false;
    let step = null, night = false, journal = null;
    stage.querySelector('.hud').append(score.button);
    for (const type of events) screen.addEventListener(type, score.gesture, true);

    function photos(){
      const saved=app.state.pillarPhotos;
      return [0,1].map(i=>Number.isInteger(saved?.[i])&&saved[i]>=72&&saved[i]<=100?saved[i]:null);
    }
    function aimImage(image, at) {
      const t = at / 100;
      const width = 570 + 330*t, height = width * 4/5;
      const centerX = 500 - 50*t, centerY = 865 - 495*t;
      image.style.width = 900/width*100 + '%';
      image.style.height = 1200/height*100 + '%';
      image.style.left = (50 - centerX/width*100) + '%';
      image.style.top = (50 - centerY/height*100) + '%';
    }
    function guide() {
      const got = stamps(), now = night ? 1 : 0;
      const kept=photos(),missing=kept.indexOf(null);
      if (!got[0] && !got[1] && kept.some(v=>v!==null))
        return missing<0?'지난 두 사진을 겹쳐 봐요. 이번 도장은 기둥을 누르거나 다시 찍어 모아요.':
          '지난 사진은 관찰경에 있어요. 이번 도장은 기둥을 누르거나 다시 찍어 모아요.';
      if (got[0] && got[1]) return '두 칸이 다 찼어요. '+(missing<0?'두 사진을 포개면 길 앞에 무엇이 보이나요?':
        kept.every(v=>v===null)?'휴의 관찰경에서 낮과 밤을 찍어 겹쳐 봐요.':
          '관찰경에서 '+times[missing]+' 사진도 찍으면 겹쳐 볼 수 있어요.');
      if (got[now]) return times[now] + ' 칸은 찼어요. ' + times[1-now] + ' 풍경으로 바꿔 보세요.';
      return '지금은 ' + times[now] + '이에요. 백성 앞에 있는 기둥을 눌러 ' + times[now] + ' 칸에 도장을 찍어요.';
    }
    function hint() { return screen.querySelector('.sheet-body.arrive .look-prompt'); }
    function say(text) { const node = hint(); if (node) node.textContent = text; }
    function paintJournal() {
      if (!journal) return;
      const got = stamps();
      journal.cells.forEach(({cell,mark,label},i) => {
        cell.classList.toggle('stamped', got[i]);
        cell.classList.toggle('now', Boolean(i) === night);
        mark.replaceChildren(got[i] ? app.icon(stampIcons[i]) : '');
        label.textContent = times[i] + ' 칸 · ' + (got[i] ? pillarNames[i] : '빈 칸');
      });
      journal.node.classList.toggle('full', got[0] && got[1]);
      // 촬영한 두 시선은 이번 도장과 따로 보관하고, 길을 떠나기 전에도 포개 볼 수 있게 한다.
      const open=screen.querySelector('.pillar-open'), kept=photos();
      if(!open||kept.includes(null))return;
      let row=open.closest('.pillar-pair');
      if(!row){
        row=el('div',{class:'pillar-pair'});
        const together=action('두 장 포개기',()=>{
          if(lens)return;
          together.focus({preventScroll:true});
          fromPair=true;try{open.click();}finally{fromPair=false;}
        });
        for(const night of [true,false]){
          const img=el('img',{alt:'',src:landscape(night,true),draggable:'false'});
          together.prepend(el('span',{'aria-hidden':'true'},img));
        }
        open.before(row);row.append(open,together);
      }
      row.querySelectorAll('img').forEach((img,i)=>aimImage(img,kept[i]));
    }
    function showJournal() {
      const node = hint();
      if (!node) return;
      if (!journal) {
        const cells = [0,1].map(i => {
          const mark = el('span',{class:'pillar-stamp-mark','aria-hidden':'true'});
          const label = el('span',{class:'pillar-stamp-label'});
          return {cell:el('div',{class:'pillar-stamp-cell ' + (i ? 'night' : 'day'),role:'listitem'},mark,label),mark,label};
        });
        journal = {cells, node:el('div',{class:'pillar-stamps',role:'list','aria-label':'관찰 일지 · 낮 칸과 밤 칸'},cells.map(c => c.cell))};
      }
      if (journal.node.previousElementSibling !== node) node.after(journal.node);
      paintJournal(); say(guide());
    }
    // 보고 있는 때의 칸에만 도장이 찍힌다. 같은 기둥을 여러 번 눌러도 다른 칸은 차지 않는다.
    function stampNow() {
      const i = night ? 1 : 0, got = stamps();
      if (got[i]) { say(got[1-i] ? guide() : times[i] + ' 칸은 벌써 찼어요. ' + times[1-i] + ' 풍경으로 바꿔 보세요.'); return; }
      got[i] = true; app.state.pillarStamps = got; app.save(); paintJournal();
      const cell = journal?.cells[i].cell;
      if (cell && !matchMedia('(prefers-reduced-motion: reduce)').matches) cell.animate?.([{transform:'scale(1.12)'},{transform:'none'}], {duration:220});
      if (score.button.dataset.muted !== 'true') sound.play('shutter');
      say(got[0] && got[1] ? guide() : times[i] + ' 칸에 ' + pillarNames[i] + ' 도장을 찍었어요. ' + times[1-i] + ' 풍경으로 바꿔 보세요.');
    }
    // 도착 화면에서 기둥을 누르면 낮·밤이 바뀌지 않고 그때의 칸에 도장이 찍힌다.
    stage.addEventListener('click', e => {
      if (step?.k !== 'arrive' || !journal?.node.isConnected) return;
      const art = stage.querySelector('.art svg');
      if (!art?.contains(e.target)) return;
      e.stopPropagation();
      if (art.querySelector(night ? '#ex09-fire' : '#ex09-cloud')?.contains(e.target)) stampNow();
      else say('백성 앞에 있는 기둥을 찾아 눌러 보세요.');
    }, true);
    function volume() { score.setPaused(!cue || reading || bookOpen); }
    function selectCue(key) {
      cue = key;
      if (key) score.setCue(key, .12);
      score.button.hidden = !hasAudio || !key;
      volume();
    }
    function render(at, isNight) {
      clearDrawing?.(); clearDrawing=null;
      step = at; night = Boolean(isNight);
      if (at.k === 'arrive') {
        selectCue(night ? 'pillar-night' : 'pillar-day');
        // 도착 화면의 글은 장면 진행이 그린 뒤에 일지와 함께 바꾼다.
        if (stage.querySelector('#ex09-cloud') && stage.querySelector('#ex09-fire')) queueMicrotask(() => { if (step === at) showJournal(); });
      }
      else if (at.k === 'beat') selectCue(BO.content.scenes['EX-09'].beats[at.i].state === 'night' ? 'pillar-night' : 'pillar-day');
      else selectCue(null);
    }
    function openBook(ref) {
      bookOpen = true; volume(); app.stopReading();
      scroll(ref, () => {bookOpen = false; volume();});
    }
    function setReading(value) { reading = value; volume(); }

    // 그림에 표시한 자리만 기억한다. 도장·사진·관문은 각각 본래 조건에서만 남긴다.
    let walked = Number.isInteger(journey?.pillarPath) && journey.pillarPath >= 0 && journey.pillarPath < 32 ? journey.pillarPath : 0;
    const resume = typeof journey?.step==='string' && journey.step.startsWith('beat-') && journey.pillarView;
    let view = Number.isInteger(resume?.at) && resume.at >= 0 && resume.at <= 100 && typeof resume.night==='boolean'
      ? {at:resume.at,night:resume.night,pair:resume.pair===true,split:resume.split} : null;
    let clearDrawing;
    function record(progress) {
      if (walked) progress.pillarPath=walked;
      if (view) progress.pillarView=view;
    }
    function explore(forward) {
      const svg=stage.querySelector('.art > svg');
      if (!svg?.querySelector('#ex09-cloud') || !svg.querySelector('#ex09-fire')) return;
      const here=step, i=here.i, young=app.state.tier==='t1', dark=BO.content.scenes['EX-09'].beats[i].state==='night';
      const anchored=()=>screen.isConnected && step===here && forward.isConnected;
      const [cx,cy,label,promptText,ask,hint,find]=[
        [378,712,'굽은 길','굽은 길을 짚어 잇기','길은 어디서 휠까요?','왼쪽으로 꺾이는 곳이에요.'],
        [519,779,'걸어가는 사람','사람을 짚어요','짐 옆에 누가 있나요?','짐과 양 곁을 살펴봐요.','길이 왼쪽으로 휘어요'],
        [540,492,'구름 기둥','구름 기둥을 짚어요','무엇이 앞서가나요?','길 앞에서 위로 올라가요.','먼 쪽 사람은 작게 보여요'],
        [540,617,'불빛 닿은 길','빛을 따라 길까지 쓱!','빛이 어디까지 닿나요?','불 기둥 아래를 살펴봐요.','낮엔 구름이 길 앞에!'],
        [380,782,'장막','장막을 짚어요','세모 지붕이 보이나요?','불빛 아래 세모 지붕이에요.','장막 사이에도 굽은 길!']
      ][i];
      const found=n=>Boolean(walked & (1<<n));
      const visited=i>0 && found(i-1);
      const clip=el('span',{class:'pr-result'}), prompt=el('strong');
      const notice=app.tapAfterDrag(el('button',{type:'button',class:'pr-note','aria-live':'polite','aria-atomic':'true',
        title:'그림에서 찾을 자리 보기',on:{click:()=>{reset();help();ring.focus({preventScroll:true});}}},clip,prompt));
      const camera=action('',()=>look(false));
      camera.classList.add('pr-camera');
      camera.setAttribute('aria-label','휴의 관찰경 열기');
      const panel=el('div',{class:'pr-panel'},notice,camera);
      stage.querySelector('.hot-layer').append(panel);
      function update() {
        const kept=photos(), pair=!kept.includes(null);
        clip.textContent=visited?find:i===0?'꾹 눌러 크게 봐요':'그림을 짚어 이어요';
        prompt.textContent=young?promptText:ask;
        if(i===4) {
          if (pair) prompt.textContent='장막을 짚어 사진 포개기';
          else if (young || found(4)) prompt.textContent='장막을 짚어 관찰경 열기';
        }
        camera.replaceChildren();
        for(let k=0;k<2;k++) {
          if (kept[k]===null) continue;
          const image=el('img',{src:landscape(Boolean(k),true),alt:'',draggable:'false'});
          aimImage(image,kept[k]);
          camera.append(el('span',{class:'pr-print'},image));
        }
        if(!camera.firstChild)camera.append(app.icon('lens'));
        camera.append(el('span',{},'관찰경'));
      }
      function help(flame) {
        ring.classList.add('pr-show');
        clip.textContent=i===3 && flame?'불빛을 따라 내려가요.':hint;
        prompt.textContent=i===3?'불빛 닿은 길을 짚어요':promptText;
      }
      function look(fromTent) {
        if (lens || !anchored()) return;
        app.stopReading();
        reset();
        const kept=photos();
        let isNight=view?.night ?? dark;
        const pair=view?.pair ?? (fromTent && !kept.includes(null));
        const music=()=>selectCue(isNight?'pillar-night':'pillar-day');
        if (!view && fromTent && !pair && kept[1]!==null) isNight=false;
        music();
        // 관찰경 안에서 때를 바꿔도 읽던 대목의 그림이나 순서는 바뀌지 않는다.
        openLens(view?.at ?? kept[Number(isNight)],()=>isNight,()=>{isNight=!isNight;music();},(at,comparing,split)=>{
          if(!anchored())return;
          view=at===null?null:{at,night:isNight,pair:comparing};
          if(comparing)view.split=split;
          if(!view){isNight=dark;music();update();}
          rememberPosition(null);
        },pair,view?.split);
      }
      update();
      if(view)queueMicrotask(()=>{if (anchored()){camera.focus({preventScroll:true});look(false);}});

      // 같은 SVG 안에 그려 확대·회전 중에도 자리와 손끝이 일치한다.
      const shape=(name,props)=>{
        const node=document.createElementNS('http://www.w3.org/2000/svg',name);
        for (const key in props) node.setAttribute(key,props[key]);
        return node;
      };
      const drawing=shape('g',{class:'pr-drawing'});
      svg.append(drawing);
      const bend='M540 619 C488 650 380 659 374 705 S476 768 547 800';
      const footprints=shape('path',{d:i===1?'M530 801 Q297 702 406 673':i===2? 'M547 808 C452 758 340 742 377 691 S508 649 540 619':
        'M576 856 C626 784 431 759 381 714 S511 651 540 619'});
      if (visited && i!==3) {
        const d=footprints.getTotalLength();
        for(let n=0;n<11;n++){
          const at=d*n/11, p=footprints.getPointAtLength(at), q=footprints.getPointAtLength(at+2);
          const angle=90+Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
          const x=n%2?1:-1,scale=1-n*.045;
          drawing.append(shape('path',{class:'pr-step', d:'M-6 -3 C-10 -14 9 -16 6 -3 Q3 5 5 7 Q1 15 -5 8 Z M-6 -15 Q-2 -22 6 -16 Q2 -11 -6 -15',
            transform:'translate('+p.x+' '+p.y+') rotate('+angle+') translate('+(x*12)+' 0) scale('+(x*scale)+' '+scale+')',
            style:'animation-delay:'+n*.052+'s'}));
        }
      }
      const line=shape('path',{class:'pr-line'});
      const ring=shape('g',{class:'pr-ring',role:'button',tabindex:0,transform:'translate('+cx+' '+cy+')',
        'aria-label':label+(i===4?'에서 관찰경 열기':'을 짚어 이야기 잇기')});
      const disk=shape('circle',{r:64,fill:'transparent'});
      const edge='M-44 -18 A48 48 0 0 1 -18 -44 M18 -44 A48 48 0 0 1 44 -18 M44 18 A48 48 0 0 1 18 44 M-18 44 A48 48 0 0 1 -44 18';
      const marker=shape('g',{class:'pr-marker'});
      marker.append(shape('path',{d:edge,class:'pr-shadow'}),shape('path',{d:edge,class:'pr-frame'}));
      ring.append(disk,marker);
      ring.classList.toggle('pr-show',young||found(i));
      drawing.append(line,ring);
      function discover(key) {
        if(!anchored()||lens)return;
        reset();
        walked|=1<<i;
        if(i===4) {
          ring.classList.add('pr-show');
          ring.focus({preventScroll:true});
          look(true);
          return;
        }
        forward.click();
        if(key)stage.querySelector('.pr-ring')?.focus({preventScroll:true});
      }
      const curve=shape('path',{d:bend,'stroke-width':94,stroke:'transparent',fill:'none'});
      drawing.prepend(curve);
      // 원화에서 손끝에 닿는 물건을 확대한다. 계속 누르고 옮기면 같은 풍경을 훑는다.
      const glass=el('img',{alt:'',draggable:'false'});
      const detail=el('span',{role:'status'});
      const zoom=el('div',{class:'pr-zoom',hidden:true},el('div',{},glass),detail);
      panel.after(zoom);
      const sights={
        pb:'사람들', ps:'사람들', nb:'사람들', ns:'사람들', st:'지팡이', bn:'등에 멘 짐', jr:'머리에 인 짐',
        dk:'짐을 나르는 동물',ld:'짐을 묶은 끈',sh:'양 떼',shl:'쉬는 양 떼',tn:'세모 지붕 장막',sr:'별',
        sb:'작은 나무',tf:'풀잎',rd:'모래 길',ftp:'발자국',m1:'산등성이',m2:'산등성이'
      };
      function inspect(x,y,choose,key) {
        if(!anchored()||lens)return false;
        let over=document.elementFromPoint(x,y);
        if(!svg.contains(over))return false;
        if(drawing.contains(over))over=document.elementsFromPoint(x,y).find(n=>svg.contains(n)&&!drawing.contains(n))||svg;
        const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());
        const id=over.closest('use')?.getAttribute('href')?.slice(6);
        const people=['pb','ps','bn','jr','st'].includes(id);
        const cloud=over.closest('#ex09-cloud'), flame=over.closest('#ex09-fire');
        const lit=dark&&Math.hypot((p.x-540)/148,(p.y-617)/62)<=1;
        const near=Math.hypot(p.x-cx,p.y-cy)<=64;
        const hit= i===0 ? near||curve.isPointInStroke(p)
          : i===1 ? people||(near&&!['dk','ld','sh'].includes(id))
          : i===2 ? cloud||near
          : i===3 ? lit
          : id==='tn'||near;
        if(choose && hit) {discover(key);return true;}
        if(choose) help(flame);
        const caption=lit?'빛이 닿은 길':flame?'불 기둥':cloud?'구름 기둥':
          sights[id]||(hit?label:over.closest('#ex09-stars')?'별이 뜬 밤':'그림 돋보기');
        if(detail.textContent!==caption)detail.textContent=caption;
        if(!glass.hasAttribute('src'))glass.src=landscape(dark,true);
        const rect=stage.getBoundingClientRect();
        // 손을 떼면 돋보기를 찾을 자리의 반대편에 둔다.
        const targetX=choose ? new DOMPoint(cx,cy).matrixTransform(svg.getScreenCTM()).x : x;
        zoom.classList.toggle('pr-left',targetX>rect.left+rect.width/2);
        const left=Math.max(0,Math.min(900-112,p.x-56)),top=Math.max(0,Math.min(1200-112,p.y-56));
        glass.style.transform='translate('+(-left/9)+'%,'+(-top/12)+'%)';
        zoom.hidden=false;
        return true;
      }
      let drag,hold,keyPos;
      function reset() {
        clearTimeout(hold);
        drag=keyPos=null;
        zoom.hidden=true;
        line.removeAttribute('d');
      }
      function down(e) {
        reset();
        if(!e.isPrimary||e.button!==0||lens)return;
        svg.setPointerCapture(e.pointerId);
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        drag={id:e.pointerId,last:p,path:'M'+p.x+' '+p.y};
        hold=setTimeout(()=>inspect(e.clientX,e.clientY,false),190);
      }
      function move(e) {
        if(drag?.id!==e.pointerId)return;
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        if(Math.hypot(p.x-drag.last.x,p.y-drag.last.y)<10)return;
        clearTimeout(hold);
        drag.last=p;
        if(drag.path.length<4096)drag.path+=' L'+Math.round(p.x)+' '+Math.round(p.y);
        line.setAttribute('d',drag.path);
        inspect(e.clientX,e.clientY,false);
      }
      function release(e) {
        if(drag?.id!==e.pointerId)return;
        reset();
        if(e.type==='pointerup')inspect(e.clientX,e.clientY,true);
      }
      const directions={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1]};
      ring.addEventListener('keydown',e=>{
        if(e.key==='Escape'){reset();return;}
        if(Object.prototype.hasOwnProperty.call(directions,e.key)) {
          e.preventDefault();
          const [dx,dy]=directions[e.key], prev=keyPos||new DOMPoint(cx,cy);
          const p=new DOMPoint(prev.x+dx*34,prev.y+dy*34);
          const pt=p.matrixTransform(svg.getScreenCTM());
          if(inspect(pt.x,pt.y,false)){
            keyPos=p;
            line.setAttribute('d','M'+cx+' '+cy+' L'+p.x+' '+p.y);
          }
        } else if(e.key==='Enter'||e.key===' ') {
          e.preventDefault();
          if(e.repeat)return;
          if(keyPos) {
            const pt=keyPos.matrixTransform(svg.getScreenCTM());
            inspect(pt.x,pt.y,true,true);
          }else discover(true);
        }
      });
      ring.setAttribute('aria-description','화살표로 그림을 확대해 살펴보고 Enter로 선택해요. Esc로 원래 자리로 돌아와요.');
      // 손으로 짚으면 초점이 손을 뗀 뒤에도 떠날 수 있다. 방향키로 연 돋보기만 초점과 함께 닫는다.
      ring.addEventListener('blur',()=>{if(keyPos)reset();});
      ring.addEventListener('click',e=>{if(e.detail===0)discover(true);});
      const listeners={pointerdown:down,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release};
      for(const type in listeners)svg.addEventListener(type,listeners[type]);
      clearDrawing=()=>{
        reset();
        for(const type in listeners)svg.removeEventListener(type,listeners[type]);
        panel.remove();zoom.remove();drawing.remove();
      };
    }

    function openLens(initial, isNight, toggleNight, saveView=rememberPosition, startPair=fromPair, split=50) {
      if (lens) return;
      const trigger = document.activeElement;
      let position = initial ?? 0;
      lens = el('dialog', {class:'pillar-lens', 'aria-label':'휴의 관찰경'});
      for (const type of events) lens.addEventListener(type, score.gesture, true);
      const scene = el('img', {class:'pillar-landscape', draggable:'false'});
      const frame = el('div', {class:'pillar-frame'}, scene, el('i', {class:'pillar-reticle','aria-hidden':'true'}));
      const slider = el('input', {type:'range', min:0, max:100, step:1, 'aria-label':'관찰경 시선'});
      const report = el('p', {class:'pillar-report',role:'status'});
      const when = action('', () => {toggleNight(); updateTime();keep();});
      const recordings = photos();
      const trail=BO.pillarTrail.attach(landscape,()=>score.button.dataset.muted==='true',recordings);
      const book = action('', () => openBook(recordings.includes(null) ? '13:21' : '13:22'));
      const prints = el('div', {class:'pillar-prints',role:'group','aria-label':'관찰 사진'});
      const labels = ['낮 · 구름 기둥','밤 · 불 기둥'];
      // 각 사진의 조준 위치를 바꾸지 않고 동일한 기준점 위에 정렬한다.
      const compare = action('낮과 밤 겹쳐 보기', () => {
        stopGlide();
        comparing = !comparing;
        frame.classList.toggle('pillar-compare', comparing);
        compare.setAttribute('aria-pressed',String(comparing));
        compare.textContent = comparing ? '관찰경으로 돌아가기' : '낮과 밤 겹쳐 보기';
        controls.hidden = prints.hidden = comparing; overlay.hidden = !comparing;
        trail.enter.hidden=!comparing;
        slider.setAttribute('aria-label',comparing ? '낮밤 비교선' : '관찰경 시선');
        scale.firstChild.textContent = comparing ? '← 밤 넓게' : '가까운 길';
        scale.lastChild.textContent = comparing ? '낮 넓게 →' : '앞쪽 기둥';
        if (comparing) {
          scene.src=landscape(false,true);
          scene.alt='같은 길을 비춘 낮의 구름 기둥과 밤의 불 기둥';
          overlay.src=landscape(true,true);
          aimImage(scene,100);aimImage(overlay,100);
          divide(Number.isInteger(split) && split>=0 && split<=100 ? split : 50);
          split=50;
        } else {aim(position);updateTime();}
        frame.scrollIntoView({block:'nearest'});
        keep();
      });
      let comparing = false;
      function keep() {saveView(position,comparing,Number(slider.value));}
      const scale=el('div',{class:'pillar-scale'},el('span',{},'가까운 길'),el('span',{},'앞쪽 기둥'));
      const controls=el('div',{class:'pillar-controls'},action('사진 찍기',shoot),when);
      const overlay=el('img',{class:'pillar-landscape pillar-overlay',alt:'',draggable:'false',hidden:true});
      frame.append(overlay);
      function divide(at) {
        const day=Math.max(0,Math.min(100,Math.round(at)));
        slider.value=day;
        frame.style.setProperty('--day',day+'%');
        slider.setAttribute('aria-valuetext','낮 '+day+'%, 밤 '+(100-day)+'%');
        report.textContent = day < 22 ? '밤 · 불 기둥의 빛이 닿는 길을 찾아보세요.' :
          day > 78 ? '낮 · 백성보다 앞선 구름 기둥이 보여요.' :
          '옆으로 밀어 보세요. 낮에도 밤에도 길을 앞서가는 것은 무엇일까요?';
      }
      const shots = labels.map((name,i) => {
        const thumb = el('img',{class:'pillar-landscape',alt:'',draggable:'false'});
        const label = el('span',{},name);
        const button = action('', () => {
          stopGlide();
          if (Boolean(i) !== isNight()) toggleNight();
          aim(recordings[i]);updateTime();keep();
          report.textContent = name + (stamps()[i] ? ' 사진을 다시 보고 있어요.' : ' · 사진 찍기를 누르면 이번 도장이 찍혀요.');
        });
        button.append(el('span',{class:'pillar-print-thumb'},thumb),label);
        prints.append(button);
        return {button,thumb,label};
      });
      const tip = () => position < 72 ? '그림을 위로 밀어 길 앞쪽을 보세요.' :
        (isNight() ? '불 기둥' : '구름 기둥') + '이 틀 안에 들어왔어요. 사진을 찍으세요.';
      function showShots() {
        shots.forEach(({button,thumb,label},i) => {
          const taken = recordings[i] !== null;
          button.disabled = !taken;
          button.setAttribute('aria-label',labels[i] + (taken ? ' 사진 다시 보기' : ' 빈 사진칸'));
          label.textContent = labels[i];
          if (taken) {
            if (!thumb.hasAttribute('src')) thumb.src = landscape(Boolean(i),true);
            aimImage(thumb,recordings[i]);
          }
        });
        compare.hidden=recordings.includes(null);
        book.textContent = recordings.includes(null) ? '온우와 말씀 대조 · 출 13:21' : '두 사진의 말씀 인장 · 출 13:22';
      }
      // 가까운 길에서 시선을 올리면 시야가 열려 기둥과 그 아래 길을 함께 담는다.
      function aim(at) {
        position = Math.max(0,Math.min(100,Math.round(at)));
        slider.value = position;
        aimImage(scene,position);
        frame.classList.toggle('in-focus', position >= 72);
        frame.style.setProperty('--sight-x', (50 + (40 + 50*position/100)/(570 + 330*position/100)*100) + '%');
        slider.setAttribute('aria-valuetext', position >= 72 ? '앞쪽 기둥' : position < 25 ? '가까운 길' : '길을 따라 보는 중');
      }
      function updateTime() {
        const night = isNight();
        scene.src = landscape(night);
        scene.alt = night ? '밤의 광야 길과 길 앞쪽을 밝히는 불 기둥' : '광야 길로 나아가는 백성과 앞서 있는 구름 기둥';
        when.textContent = night ? '같은 길 낮에 보기' : '같은 길 밤에 보기';
        report.textContent = tip();
        showShots();
      }
      // 아이 흉내 17판 (12-17): 글을 읽지 않는 아이는 시선을 올리지 않고 금빛 '사진 찍기'만 거듭 눌렀다.
      // 8~10세 세 번, 11세 이상 다섯 번 헛누르면 시선이 0.8초 동안 앞쪽 기둥으로 올라간다 (동작 줄이기에서는 바로).
      // 올라가는 동안 '사진 찍기'를 누르면 다 올라간 자리에서 찍고, 끌거나 다른 사진을 고르면 멈춘다 (여섯째 재앙 관측틀과 같은 도움).
      let misses = 0, glide = 0;
      const LIFT = 86;
      function stopGlide() { if (glide) cancelAnimationFrame(glide); glide = 0; }
      function lift() {
        misses = 0; stopGlide();
        const from = position, start = performance.now();
        const land = () => { glide = 0; aim(LIFT); report.textContent = tip(); keep(); };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { land(); return; }
        const rise = now => {
          const t = Math.min(1, (now - start) / 800);
          if (t >= 1) { land(); return; }
          aim(from + (LIFT - from) * (1 - Math.pow(1 - t, 3)));
          glide = requestAnimationFrame(rise);
        };
        glide = requestAnimationFrame(rise);
      }
      function shoot() {
        if (glide) { stopGlide(); aim(LIFT); keep(); }
        if (position < 72) {
          report.textContent = '길 너머를 보세요. 시선을 앞쪽 기둥으로 옮겨요.';
          if (++misses >= (app.state.tier === 't1' ? 3 : 5)) lift();
          return;
        }
        misses = 0;
        const night = isNight();
        recordings[night ? 1 : 0] = position;
        app.state.pillarPhotos = recordings.slice();
        const got = stamps(); got[night ? 1 : 0] = true; app.state.pillarStamps = got;
        app.save(); showShots(); paintJournal();
        report.textContent = (night ? '불 기둥' : '구름 기둥') + ' 사진을 남겼어요. '+
          (recordings.includes(null)?times[night?1:0]+' 칸에 도장을 찍었어요.':'이제 낮과 밤을 겹쳐 봐요.');
        if (score.button.dataset.muted !== 'true') sound.play('shutter');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame.animate?.([{opacity:.65},{opacity:1}], {duration:140});
      }
      slider.addEventListener('input', () => {stopGlide();if(comparing) divide(Number(slider.value));else {aim(Number(slider.value));report.textContent=tip();}});
      slider.addEventListener('change',keep);
      const slide = e => divide((e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth*100);
      let drag;
      frame.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        stopGlide();
        drag = {id:e.pointerId,y:e.clientY,start:position};
        frame.setPointerCapture(e.pointerId);
        if (comparing) slide(e);
      });
      frame.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        if (comparing) {slide(e);return;}
        aim(drag.start + 135 * (drag.y-e.clientY)/frame.clientHeight);report.textContent=tip();
      });
      function endDrag(e) {
        if (drag?.id === e.pointerId) {drag = null;keep();}
      }
      frame.addEventListener('pointerup',endDrag);
      frame.addEventListener('pointercancel',endDrag);
      const closeButton = action('광야로 돌아가기', () => lens.close());
      lens.append(el('header',{},el('h2',{},'휴의 관찰경'),closeButton),frame,
        el('div',{class:'pillar-instruments'},
          scale,slider,report,controls,prints,trail.enter,compare,book));
      lens.addEventListener('close',() => {
        stopGlide();
        trail.close();
        lens.remove(); lens = null; saveView(null);
        if (journal?.node.isConnected) say(guide());
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
      },{once:true});
      document.body.append(lens);lens.showModal();
      aim(position);updateTime();
      if(startPair&&!compare.hidden){compare.click();slider.focus({preventScroll:true});}
      else keep();
    }
    function close() {
      clearDrawing?.(); clearDrawing=null;
      if (lens?.open) lens.close();
      // 마무리 대목에서 장면을 떠나면 일지 두 칸을 비운다. 다시 하면 빈 칸에서 시작한다.
      // 중간에 떠났다가 이어서 하면 찍은 칸이 남는다 (대표 2026-12-10).
      if (step?.k === 'close' && app.state.pillarStamps) { delete app.state.pillarStamps; app.save(); }
      for (const type of events) screen.removeEventListener(type, score.gesture, true);
      sound.stop();score.close();
    }
    return {render, openLens, openBook, setReading, close, record, explore};
  }
  BO.pillarField = {create, scroll};
})();
