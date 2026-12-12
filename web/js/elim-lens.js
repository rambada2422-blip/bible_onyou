// 출 15:27의 두 수량을 셈그림으로 옮긴다. 사진 속 나무의 수나 실제 분포를 주장하지 않는다.
// 엘림 수첩과 같은 비트 순서. 물샘 3묶음(4개씩), 종려나무 7묶음(10개씩).
(function(){
  'use strict';
  const app=BO.app2d,{el,save,tapAfterDrag}=app;
  const order=[3,0,4,5,6,1,7,8,2,9],all=1023;
  const valid=x=>Number.isInteger(x)&&x>=0&&x<=all?x:0;
  const name=i=>i<3?'물샘':'종려나무';
  const size=i=>i<3?4:10;
  const unit=i=>i<3?'곳':'그루';
  function count(bits){
    const values=[0,0];
    order.forEach(i=>{if(bits&(1<<i))values[Number(i>=3)]+=size(i);});
    return values;
  }
  function inventory(){
    const s=app.state.wilderness,book=s?.waterStudies?.['elim'+s.mode];
    // 배치를 새로 뽑아도 한 번 대조한 열 묶음은 별도 수첩으로 가져갈 수 있다.
    return book?.checkedOnce===true?all:valid(book?.found);
  }

  function paintMap(layout){
    const paper=el('canvas',{width:1200,height:672});
    const g=paper.getContext('2d');
    function oval(x,y,w,h,fill,angle=0){
      g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=fill;g.fill();
    }
    function curve(points,color,width){
      g.beginPath();g.moveTo(points[0],points[1]);g.bezierCurveTo(...points.slice(2));
      g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    function leaf(x,y,a,shade,length){
      g.save();g.translate(x,y);g.rotate(a);
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(length*.56,-19,length,1);
      g.quadraticCurveTo(length*.48,-7,0,3);g.fillStyle=shade;g.fill();
      g.strokeStyle='#163e39';g.lineWidth=1.1;g.stroke();g.restore();
    }
    function palm(x,y,k){
      g.save();g.translate(x,y);g.scale(.96,.96);
      oval(7,2,20,6,'#8e632a57',-.12);
      g.rotate((k%3-1)*.11);
      g.lineCap='round';
      curve([0,0,-3,-12,1,-26,1,-35],'#724321',8);
      curve([1,-1,-2,-10,2,-26,2,-32],'#d49347',3);
      const green=['#1f674f','#328357','#5c9a50'];
      const leaves=[[0,24],[.68,24],[1.25,19]];
      leaves.forEach(([a,n],i)=>{
        leaf(1,-35,a,green[2-i],n);g.scale(-1,1);leaf(-1,-35,a,green[2-i],n);g.scale(-1,1);
      });
      leaf(1,-35,-1.12,'#85af54',19);
      oval(1,-32,4,4,'#d8872a');g.restore();
    }
    function pool(x,y,k){
      g.save();g.translate(x,y);g.rotate(k%2?.13:-.17);
      oval(1,1,41,31,'#9c814e');oval(0,-2,40,30,'#ffedb0');oval(0,-3,36,26,'#3b977d');
      oval(-1,-2,31,21,'#55c5c5');oval(-4,0,24,14,'#2485a3');
      curve([-22,-4,-4,-16,5,2,19,-9],'#d8fff0',4);
      curve([-15,6,-4,-1,3,9,14,4],'#99ecd9',3);
      g.restore();
    }
    const wash=g.createLinearGradient(35,0,1000,620);
    wash.addColorStop(0,'#ebc280');wash.addColorStop(.52,'#f6d696');wash.addColorStop(1,'#d8af6a');
    g.fillStyle=wash;g.fillRect(0,0,1200,672);
    for(let k=0;k<14;k++){
      const y=k*60-35;
      curve([0,y,315,y+80,761,y-90,1200,y+12],'#b4793c38',3);
    }
    for(let i=0;i<220;i++){
      const x=(i*387)%1199,y=(i*283)%647;
      oval(x,y,2.5,1.8,i%2?'#a974353b':'#fff4cb99');
    }
    g.lineCap='round';
    curve([-9,315,322,410,487,261,781,331],'#c69750',18);
    curve([781,331,925,365,1083,310,1210,342],'#c69750',18);
    g.setLineDash([6,18]);
    curve([-9,315,322,410,487,261,781,331],'#fff1b6',5);
    curve([781,331,925,365,1083,310,1210,342],'#fff1b6',5);
    g.setLineDash([]);
    layout.forEach((group,k)=>{
      const x=(k%5)*240+120,y=(k<5?149:491)+(k%3-1)*9;
      oval(x+5,y+11,110,125,'#a1642d52',.08);
      oval(x,y,110,125,'#fff0b7',.08);
      oval(x,y,105,119,group<3?'#afcd94':'#efdc94',.08);
      if(group<3){
        for(let i=0;i<4;i++)pool(x+(i%2?43:-43),y+(i>1?40:-40),i);
      }else{
        for(let i=0;i<10;i++){
          const row=i<3?0:i<7?1:2;
          palm(x+((i-[0,3,7][row])-[1,1.5,1][row])*49,y-42+row*68,i);
        }
      }
    });
    return paper;
  }

  function open({box,book,level,play,leave}){
    const heading=box.parentElement.querySelector('h2'),title=heading.textContent;
    heading.textContent='엘림의 셈그림';
    const make=(label,fn,cls)=>tapAfterDrag(el('button',{class:cls,type:'button',on:{click:fn}},label));
    const credit=el('small',{class:'water-credit'},'『탐험대 이야기』 · 출 15:27');
    const guide=el('p',{class:'el-guide'},level===0?'돋보기를 끌거나 그림을 짚어 한 묶음씩 세어요.':
      level===1?'묶음을 짚고 물샘과 종려나무를 나눠 봐요.':'돋보기 안에 보이는 기호만 세어 봐요.');
    const status=el('p',{class:'el-status',role:'status'});
    const counter=el('strong',{class:'el-total'});
    const board=el('canvas',{class:'el-map',width:1200,height:672,tabindex:0,role:'slider',
      'aria-label':'돋보기 위치 · 방향키로 이동, Enter로 짚기','aria-valuemin':1,'aria-valuemax':10});
    const g=board.getContext('2d');
    const detail=el('canvas',{class:'el-detail',width:332,height:332,'aria-hidden':'true'});
    const inspect=detail.getContext('2d');
    const options=el('div',{class:'el-choices'});
    const choose=[0,1].map(x=>make('',()=>answer(x),'el-pick'));
    options.append(...choose);
    const compare=make('온우와 대조',check,'el-compare');
    const back=make('그늘막으로',()=>{
      heading.textContent=title;
      box.classList.remove('el-active');
      box.replaceChildren();leave();
    },'el-exit');
    const end=el('div',{class:'el-actions'},compare,back);
    const preview=el('div',{class:'el-preview'},detail,el('section',{},counter,status,options));
    box.classList.add('el-active');
    box.replaceChildren(credit,guide,board,preview,end);
    box.parentElement.scrollTop=0;
    let found=valid(book.found),layout,paper,pick=0,captured=null,missing=-1,correct=0;
    let reviewed=found===all&&book.reviewed===true;
    let variant=Number.isInteger(book.variant)&&book.variant>=0&&book.variant<=9?book.variant:0;
    let confirmed=false;
    function saveBook(){
      book.found=found;book.reviewed=reviewed;book.variant=variant;
      book.cell=pick;
      save();
    }
    function setup(){
      layout=order.map((_,i)=>order[(i*([1,3,7,9][level+variant%2])+variant*3+level)%10]);
      paper=paintMap(layout);
      pick=Number.isInteger(book.cell)&&book.cell>=0&&book.cell<10?book.cell:0;
      status.textContent=reviewed?'온우와 대조한 그림이에요.':found?'지난번 표시가 남아 있어요.':'먼저 한 묶음을 찾아요.';
      draw();
    }
    function xy(k){return [(k%5)*240+120,(k<5?149:491)+(k%3-1)*9];}
    function circle(c,x,y,r,fill,stroke,width){
      c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();
      c.lineWidth=width;c.strokeStyle=stroke;c.stroke();
    }
    function draw(){
      g.drawImage(paper,0,0);
      layout.forEach((group,i)=>{
        const [x,y]=xy(i);
        if(i===missing&&i!==pick){
          g.save();g.setLineDash([16,8]);g.lineWidth=11;g.strokeStyle='#984322';
          g.beginPath();g.ellipse(x,y,107,124,0,0,Math.PI*2);g.stroke();g.restore();
        }
        if(!(found&(1<<group)))return;
        circle(g,x+66,y+90,39,'#146255','#fff5d5',7);
        g.strokeStyle='#fff7d8';g.lineWidth=10;g.lineCap='round';g.lineJoin='round';
        g.beginPath();g.moveTo(x+48,y+89);g.lineTo(x+62,y+102);g.lineTo(x+84,y+78);g.stroke();
      });
      const [x,y]=xy(pick),group=layout[pick];
      g.strokeStyle='#49392b';g.lineWidth=26;g.lineCap='round';
      g.beginPath();g.moveTo(x+70,y+84);g.lineTo(x+103,y+128);g.stroke();
      circle(g,x,y,111,'#fffdc415','#244740',18);
      circle(g,x,y,111,'#ffffff00','#f7cd64',8);
      if(missing===pick){
        g.setLineDash([27,16]);circle(g,x,y,105,'#ffffff00','#ffecd3',14);
        circle(g,x,y,105,'#ffffff00','#a43117',9);g.setLineDash([]);
      }
      inspect.clearRect(0,0,332,332);inspect.save();
      circle(inspect,166,166,158,'#edd79a','#3d4439',14);inspect.clip();
      inspect.drawImage(paper,x-121,y-121,242,242,8,8,316,316);inspect.restore();
      circle(inspect,166,166,154,'#fff9ba08','#ffd378',8);
      const [water,palm]=count(found);
      counter.textContent='물샘 '+water+'곳 · 종려나무 '+palm+'그루';
      board.setAttribute('aria-valuenow',pick+1);
      board.setAttribute('aria-valuetext',(pick+1)+'번째, '+name(group)+' '+size(group)+unit(group)+
        (found&(1<<group)?' · 셌음':' · 안 셌음'));
      compare.textContent=reviewed?'새 그림으로':'온우와 대조';
      options.hidden=!level||!confirmed||!!(found&(1<<group));
      if(!options.hidden){
        const palm=group>=3;
        correct=level===1?Number(palm):(pick+variant+group)%2;
        choose.forEach((button,i)=>{
          button.textContent=level===1?(i?'종려나무':'물샘'):
            (size(group)+(i===correct?0:((pick+variant)%2?1:-1)))+unit(group);
        });
      }
    }
    function mark(){
      const i=layout[pick];
      found|=1<<i;missing=-1;confirmed=false;
      draw();saveBook();play(i<3?'ripple':'leaves');
      status.textContent=found===all?'다 셌어요. 온우와 맞춰 봐요.':
        name(i)+' '+size(i)+unit(i)+(i<3?'을':'를')+' 더했어요.';
    }
    function answer(x){
      const i=layout[pick];
      if(!confirmed||found&(1<<i))return;
      if(x!==correct){
        status.textContent=level===1?'물결과 잎을 구별해 봐요.':
          i<3?'위아래 두 줄로 나눠 세어요.':'나무를 세 줄로 나눠 봐요.';
        play('tap');return;
      }
      mark();board.focus({preventScroll:true});
    }
    function aim(i,accept){
      if(pick!==i){confirmed=false;pick=i;}
      const seen=found&(1<<layout[i]);
      if(seen){
        status.textContent=found===all?'모두 셌어요.':'여기는 셌어요. 표시 없는 곳을 봐요.';
      }else if(!accept){
        status.textContent='손을 떼거나 Enter로 짚어요.';
      }else if(!level){mark();return;}
      else{
        confirmed=true;status.textContent=level===1?'무엇을 찾았나요?':'이 묶음은 몇 개인가요?';
      }
      draw();
    }
    function check(){
      if(reviewed){
        found=0;reviewed=false;missing=-1;confirmed=false;
        variant=(variant+1)%10;book.cell=0;setup();saveBook();board.focus({preventScroll:true});
        status.textContent='자리가 달라졌어요. 다시 세어 봐요.';return;
      }
      if(found<all){
        missing=layout.findIndex(group=>!(found&(1<<group)));
        if(!level)pick=missing;
        confirmed=false;draw();
        status.textContent='빠진 묶음이 있어요. 점선을 봐요.';
        board.focus({preventScroll:true});play('tap');return;
      }
      reviewed=true;book.checkedOnce=true;draw();saveBook();
      status.textContent='온우와 같아요. 출 15:27을 펼쳐요.';
      play('found');
      app.openFieldScroll('15:27',{'15:27':BO.wildScripture.verses['15:27']},'15:27',()=>{
        compare.focus({preventScroll:true});
      });
    }
    const locate=e=>{
      const r=board.getBoundingClientRect();
      const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
      return u<0||u>=1||v<0||v>=1?-1:Math.floor(u*5)+(v<.5?0:5);
    };
    board.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      const k=locate(e);if(k<0)return;
      board.setPointerCapture(e.pointerId);captured=e.pointerId;aim(k,false);
    });
    board.addEventListener('pointermove',e=>{
      if(e.pointerId!==captured)return;
      const i=locate(e);
      if(i!==pick&&i>=0)aim(i,false);
    });
    board.addEventListener('pointerup',e=>{
      if(e.pointerId!==captured)return;
      const i=locate(e);
      captured=null;
      if(i>=0)aim(i,true);
      else status.textContent='그림 안에 돋보기를 놓아 봐요.';
    });
    board.addEventListener('lostpointercapture',()=>{captured=null;});
    board.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const k=e.key,n={ArrowRight:1,ArrowLeft:-1,ArrowDown:5,ArrowUp:-5}[k];
      if(k==='Enter'||k===' '){
        e.preventDefault();aim(pick,true);if(!options.hidden)choose[0].focus({preventScroll:true});
      }else if(n||k==='Home'||k==='End'){
        e.preventDefault();aim(k==='Home'?0:k==='End'?9:(pick+n+10)%10,false);
      }
    });
    setup();board.focus({preventScroll:true});
  }
  BO.elimLens={open,inventory};
})();
