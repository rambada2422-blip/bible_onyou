/* 『탐험대 이야기』 휴가 바람을 관찰하며 그린 두 그림.
 * 손은 그림의 시각과 수첩의 표지만 바꾼다. 본문, 바람과 메뚜기, 원정의 통과 조건은 바꾸지 않는다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const {sin,cos,PI}=Math, width=1000,height=520,duration=6000;
  const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
  const sheet=(w,h)=>el('canvas',{width:w,height:h});
  const sec=t=>(t/1000).toFixed(1).replace(/\.0$/,'')+'초';
  const directions=['동풍','서풍'],moments=['날아온 때','떠난 때'],refs=['10:13','10:19'];
  const captions=['기록 가','기록 나'];
  // 그림을 다시 열어도 풍경과 떼의 위치가 같은 시각에는 항상 같다.
  function sequence(seed){
    return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }
  function oval(c,x,y,w,h,ink,rotation=0){
    c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,rotation,0,2*PI);c.fill();
  }
  function shape(c,path,ink,stroke,size=1){
    if(ink){c.fillStyle=ink;c.fill(path);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke(path);}
  }
  function ramp(c,x,y,u,v,...paints){
    const color=c.createLinearGradient(x,y,u,v);
    paints.forEach((paint,i)=>color.addColorStop(i/(paints.length-1),paint));
    return color;
  }
  function valley(leaving){
    const field=sheet(width,height),c=field.getContext('2d');
    const roll=sequence(leaving?1985:714),between=(a,b)=>a+roll()*(b-a);
    c.fillStyle=ramp(c,0,0,0,352,'#42697c','#75a1aa','#e3cb9d','#ffdf9a');
    c.fillRect(0,0,width,370);
    const sun=leaving?225:758;
    const halo=c.createRadialGradient(sun,142,23,sun,142,278);
    halo.addColorStop(0,'#fffad2');halo.addColorStop(.24,'#ffecad8c');halo.addColorStop(1,'#f5ce8500');
    c.fillStyle=halo;c.fillRect(0,0,width,362);
    oval(c,sun,142,29,29,'#fff9cc');
    for(let i=0;i<200;i++){
      const x=roll()*width,y=between(102,308)+12*sin(x*.009);
      oval(c,x,y,between(20,140),between(1,6),'#fdf2c61f',-.04);
    }
    // 뒷산의 깎인 면과 골짜기.
    for(let i=0;i<3;i++){
      const line=new Path2D();let y=0;
      line.moveTo(-2,348);
      for(let x=-2;x<1030;x+=5){
        y=231+33*i+18*sin(x*.014+i*1.4)+9*sin(x*.035+i*4)+4*cos(x*.071)+4*roll();
        line.lineTo(x,y);
      }
      line.lineTo(1030,348);line.closePath();
      c.save();c.clip(line);
      c.fillStyle=['#c39374','#aa7e64','#816753'][i];c.fillRect(0,180,width,172);
      for(let j=0;j<145;j++){
        const x=roll()*width;
        oval(c,x,between(222,322),between(2,24),between(20,80),j%3?'#fff2c21f':'#412f2b21',.44);
      }
      c.restore();
    }
    c.fillStyle=ramp(c,0,245,0,345,'#fad78e00','#f8d396b5');c.fillRect(0,195,width,160);
    c.fillStyle=ramp(c,0,335,0,height,'#c5884c','#986738','#503222');
    c.fillRect(0,335,width,200);
    // 물길, 먼 집과 야자수.
    const water=new Path2D('M0 337 Q178 331 525 346 T1000 340 L1000 358 Q705 349 496 364 Q324 374 0 357Z');
    shape(c,water,ramp(c,0,332,0,370,'#6e9093','#adc3b1'));
    c.save();c.clip(water);
    for(let i=0;i<335;i++){
      oval(c,roll()*width,between(337,376),between(1,35),between(.2,1.4),i%4?'#fff7d35e':'#3c53445c');
    }
    c.restore();
    for(let i=0;i<49;i++){
      const x=roll()*width,y=334+roll()*8,w=between(8,28),h=between(6,20);
      c.fillStyle='#ce9864';c.fillRect(x,y-h,w,h);
      c.fillStyle='#835c46';c.fillRect(x+w*.68,y-h,w*.32,h);
      c.fillStyle='#58473c';c.fillRect(x+w*.12,y-h*.51,w*.17,h*.51);
      c.fillStyle='#ffe6ac';c.fillRect(x-1,y-h-1,w+2,2);
    }
    function palm(x,y,h){
      c.save();c.translate(x,y);c.scale(h/100,h/100);
      const trunk=new Path2D('M-5 0 Q4 -61 15 -100 L21 -100 Q9 -65 5 0Z');
      shape(c,trunk,'#66492f','#553c2a',1);
      for(let i=0;i<12;i++){
        c.save();c.translate(18,-99);c.rotate(.42-i*.36);c.scale(.55+roll()*.55,.56+roll()*.6);
        const frond=new Path2D('M0 0 Q27 -12 58 17 Q22 2 0 0');
        shape(c,frond,i%2?'#443f2c':'#655837');
        for(let j=0;j<13;j++){
          const u=j/13;
          oval(c,58*u,-4*sin(u*PI)+16*u*u+3,1.4,9-5*u,'#443c2b',-.22-u*.46);
        }
        c.restore();
      }
      c.restore();
    }
    for(let i=0;i<38;i++)palm(roll()*width,346+roll()*6,between(22,63));
    for(const [x,y,h] of [[-14,385,171],[113,373,112],[940,388,148],[861,372,85]])palm(x,y,h);
    // 가까운 밭. 떠난 하늘 아래에는 잘린 마른 줄기만 있다.
    for(let n=-13;n<14;n++){
      const x=width*.58+n*36,furrow=new Path2D();
      furrow.moveTo(x,372);furrow.lineTo(x+56*n,550);furrow.lineTo(x+56*n+47,550);
      furrow.closePath();shape(c,furrow,n%2?'#cb8d4d83':'#6f432d7a');
    }
    for(let i=0;i<1800;i++){
      const x=roll()*width,y=between(378,531),s=(y-354)/137;
      oval(c,x,y,between(1,14)*s,between(.4,3)*s,i%3?'#f7c6734b':'#36271762',-.32+roll()*.48);
      if(i%2===0){
        const straw=leaving?'#4e3120':'#655228';
        oval(c,x,y-10*s,s*1.35,between(4,leaving?16:26)*s,straw,leaving?.27:-.27);
        if(!leaving)oval(c,x-4*s,y-15*s,4*s,13*s,'#74723b',-.64);
      }
    }
    // 고운 종이결은 고정해 재생 중 깜빡이지 않는다.
    for(let i=0;i<13000;i++){
      c.fillStyle=i%2?'#331f180d':'#ffe8b514';
      c.fillRect(roll()*width,roll()*height,1+2*roll(),.45+roll());
    }
    return field;
  }
  function reeds(){
    const drawings=[];
    for(let j=0;j<4;j++){
      const roll=sequence(221+j),leaf=sheet(180,350),c=leaf.getContext('2d');
      c.translate(88,337);
      const straw=ramp(c,0,-307,0,0,'#f9e5a3','#a96931','#664527');
      shape(c,new Path2D('M-5 0 Q2 -134 -1 -290 L3 -290 Q7 -92 7 0Z'),straw,'#674729',1.2);
      for(let i=0;i<4;i++){
        c.save();c.translate(5,-28-i*49);c.scale(i%2?-.93:.84,1);
        shape(c,new Path2D('M0 25 Q2 -54 78 -66 Q34 -57 9 -3 L0 30Z'),straw,'#684923',1);
        c.restore();
      }
      for(let i=0;i<53;i++){
        const x=roll()*12-6,y=-252-roll()*56;
        oval(c,x,y,roll()*3+1,roll()*14+6,i%3?'#b87c3e':'#8a532d',x*.04);
        oval(c,x-2,y-6,1,8,'#ffefb484',x*.04);
      }
      drawings.push(leaf);
    }
    return drawings;
  }
  // 옆을 향한 메뚜기. 몸통은 오른쪽, 굵은 뒷다리는 무릎에서 접혀 뒤로 뻗는다.
  const shell=new Path2D('M-47 2 Q-35 -3 -3 -7 L11 -5 Q19 -12 24 -6 L28 2 Q15 15 -47 2Z');
  const hind=new Path2D('M10 4 Q6 -5 -12 -17 Q-21 -22 -16 -12 Q-7 4 10 4Z');
  const fore=new Path2D('M15 -6 Q-29 -19 -70 -7 Q-46 4 15 -6');
  const wing=new Path2D('M11 -5 Q-4 -45 -63 -39 Q-52 -13 11 -5');
  const veins=new Path2D('M12 -5 L-58 -37 M10 -5 L-42 -22 M12 -5 L-33 -37 M12 -5 L-23 -13 M-21 -32 Q-10 -20 -15 -11');
  const feelers=new Path2D('M25 -5 Q36 -20 46 -17 M25 -3 Q38 -12 48 -9');
  const frontLegs=new Path2D('M17 6 L18 13 L32 18 L38 17 M9 6 L4 11 L-8 24 L-3 24');
  function insect(c,x,y,s,dir,t){
    c.save();c.translate(x,y);c.scale(s*dir,s);c.rotate(.09*sin(t*2)-.06);
    const beat=sin(t*14.2);
    c.save();c.translate(12,-5);c.rotate(.46*beat);c.translate(-12,5);
    shape(c,wing,'#b9a671a8','#513923',1.4);c.restore();
    shape(c,shell,'#bb7430','#362519',2);
    shape(c,fore,'#a4672dd9','#452a1a',1.8);
    for(let i=0;i<7;i++){
      oval(c,-35+i*5.4,1,.9,2.3+i*.25,'#674321',-.31);
      oval(c,-41+7*i,-7,1.9,1.2,'#dfb254');
    }
    oval(c,19,-2,9,8,'#9f5d27');oval(c,24,-2,7,7,'#dfad4f');
    oval(c,26,-4,3,3,'#24170e');oval(c,27,-5,1,1,'#fffbdc');
    shape(c,feelers,null,'#413425',1.5);
    shape(c,frontLegs,null,'#462911',2);
    c.save();c.translate(9,3);c.rotate(.11*sin(t*4.8));c.translate(-9,-3);
    shape(c,hind,'#d28a45','#4a2f1d',1.8);
    shape(c,new Path2D('M-16 -15 L-44 14 L-53 13 M-21 -9 L-26 -10 M-27 -3 L-32 -4 M-32 3 L-37 2'),null,'#372314',2);
    c.restore();
    c.save();c.translate(11,-5);c.rotate(-.48*beat);c.translate(-11,5);
    shape(c,wing,'#f1d495a6','#4c321ed4',1.55);shape(c,veins,null,'#73532bbd',.95);
    c.restore();c.restore();
  }
  function marker(direction,t,variant){
    const u=t/duration,progress=u+.045*sin(u*PI*2)-.02*sin(u*PI*3);
    const left=variant===1?.28:.105,right=variant===2?.717:.895;
    const x=width*(left+(right-left)*(direction?progress:1-progress));
    const y=235-73*sin(u*PI)+38*sin(u*PI*3+.45)+14*cos(10*u);
    return {x,y,cell:Math.floor(x/200)};
  }
  function knot(c,m,dir,t){
    c.save();c.translate(m.x,m.y);c.scale(dir,1);c.rotate(.19*sin(t*3.6)+.15);
    for(let i=0;i<7;i++){
      c.save();c.rotate((i-3)*.079+.11*sin(t*2+i));c.translate(0,i*2-6);
      shape(c,new Path2D('M-55 1 Q5 -4 62 0'),null,'#553019',6);
      shape(c,new Path2D('M-56 0 Q5 -5 64 -2'),null,i%2?'#ffe996':'#edbb5b',3.4);
      c.restore();
    }
    const ribbon=new Path2D();
    ribbon.moveTo(0,-7);ribbon.quadraticCurveTo(-23,-22,-71,6+16*cos(t*4));
    ribbon.lineTo(-58,9+16*cos(t*4));ribbon.lineTo(-69,25+16*cos(t*4));
    ribbon.quadraticCurveTo(-37,2+11*cos(t*5),0,9);ribbon.closePath();
    shape(c,ribbon,ramp(c,-64,0,0,0,'#aa1c20','#ff6b35','#711211'),'#66190f',2.2);
    oval(c,0,0,22,22,'#fff2bd');oval(c,0,0,19,19,'#98211d');
    oval(c,-2,-3,16,14,'#d63320');oval(c,-6,-9,8,4,'#ff9864',-.24);
    c.restore();
  }
  // 정지한 눈금 위에서 붉은 매듭의 중심을 읽는다. 바람의 출발지나 이동 화살표는 그리지 않는다.
  function renderer(){
    const landscapes=[],stems=reeds(),roll=sequence(830);
    const flock=Array.from({length:480},()=>({
      dx:roll()*1100,y:roll()*271,phase:roll()*PI*2,s:.25+roll()*1.6,noise:roll()*.22
    }));
    const specks=Array.from({length:100},()=>({x:roll(),y:roll(),d:roll()*1.2+.2}));
    return function draw(canvas,d,t,variant,grid=true){
      const c=canvas.getContext('2d'),dir=d?1:-1,u=t/duration,seconds=t*.001;
      c.save();c.scale(canvas.width/width,canvas.height/height);
      c.drawImage(landscapes[d]||=valley(d),0,0);
      // 떼가 덮이는 때와 사라지는 때. 같은 시간 좌표로 되돌리면 같은 메뚜기 위치를 보인다.
      const density=d?1-u:u;
      const shade=c.createLinearGradient(0,0,0,height);
      shade.addColorStop(0,'rgba(50,34,27,'+(.38*density)+')');
      shade.addColorStop(.6,'rgba(82,48,27,'+(.19*density)+')');
      shade.addColorStop(1,'rgba(47,21,19,'+(.4*density)+')');
      c.fillStyle=shade;c.fillRect(0,0,width,height);
      for(const b of flock){
        const x=(d?0:1120)+dir*u*(1210+540*b.noise)+(d?b.dx-82:b.dx-211);
        if(x < -20||x > 1020)continue;
        const y=4+b.y+b.s*9*sin(b.phase+seconds*2.2)+27*sin(x*.006);
        const lift=sin(seconds*11+b.phase)*3;
        c.beginPath();c.moveTo(x-4*b.s,y+lift*b.s);
        c.lineTo(x,y);c.lineTo(x+3*b.s,y+lift*b.s);
        c.strokeStyle=b.s<.85?'#342d2395':'#352417ce';c.lineWidth=.6+b.s;c.stroke();
      }
      for(const p of specks){
        const x=((p.x+seconds*.16*dir*p.d+4)%1)*width;
        oval(c,x,370+120*p.y+9*sin(6*p.x+2*seconds),6*p.d,p.d,'#ffda9b75',-.19*sin(x));
      }
      for(let i=0;i<13;i++){
        const x=d?(i*113%1226)-220+u*(1350+i*67):1130+i*127-u*(1230+i*56);
        if(x<-120||x>1120)continue;
        const y=46+((i*197)%202)+36*sin(i+seconds*2.39);
        insect(c,x,y,(i%5)*.18+.27,dir,seconds+i*2);
      }
      for(let j=0;j<16;j++){
        const x=(j*73+13)%1056,y=height+16+(j%3)*20,s=j===0||j===13?.87:.28+j%5*.08;
        const breeze=.25+.16*sin(2.1*seconds-j*dir*.3)+.09*cos(4*seconds-j*.6);
        c.save();c.translate(x,y);c.rotate(dir*breeze+.12*sin(j*18));c.scale(s,s);
        c.drawImage(stems[j%4],-88,-337);c.restore();
      }
      if(grid){
        c.save();c.setLineDash([8,8]);
        for(let x=200;x<width;x+=200){
          const tick=new Path2D();tick.moveTo(x,0);tick.lineTo(x,height);
          shape(c,tick,null,'#221b16a8',6);shape(c,tick,null,'#fff6bfde',3);
        }
        c.restore();
      }
      const m=marker(d,t,variant);
      knot(c,m,dir,seconds);c.restore();
    };
  }

  function button(label,click,cls=''){
    return app.tapAfterDrag(el('button',{type:'button',class:cls,on:{click}},label));
  }
  function notebook(marks,journal=false,openMediaDialog){
    if(app.state.tier==='t1')return null;
    const assisted=app.state.tier!=='t3';
    const pocket=el('div',{class:'wn-pocket'});
    const trigger=button('바람 수첩',()=>open(marks,assisted,trigger,refresh,openMediaDialog),'pf-action wn-trigger');
    trigger.setAttribute('aria-haspopup','dialog');
    function refresh(){
      const saved=marks.windNotebook?.pages;
      const count=Array.isArray(saved)?saved.filter(p=>p?.kept).length:0;
      trigger.dataset.kept=String(count);
      if(!journal)return;
      pocket.replaceChildren(trigger);
      if(saved){
        const summary=el('span',{},'휴의 관찰 그림 '+count+'/2');
        const pair=el('div',{class:'wn-pair'});
        if(count){
          const draw=renderer();
          saved.slice(0,2).forEach((p,d)=>{
            if(!p?.kept||!Array.isArray(p.kept.times))return;
            const times=p.kept.times.filter(validTime).slice(0,2);
            if(times.length!==2)return;
            const variant=variantOf(p.kept.variant);
            const paper=el('figure',{},el('figcaption',{},directions[d]+' · '+moments[d]+' · 출 '+refs[d]));
            times.forEach(time=>{
              const sample=sheet(320,166);
              sample.setAttribute('role','img');
              sample.setAttribute('aria-label',sec(time)+' 매듭 '+(marker(d,time,variant).cell+1)+'번 칸');
              draw(sample,d,time,variant);paper.append(sample);
            });
            pair.append(paper);
          });
        }
        pocket.append(summary,pair);
      }
    }
    refresh();
    return journal?pocket:trigger;
  }
  function validTime(n){return Number.isFinite(n)&&n>=0&&n<=duration;}
  function variantOf(n){return n===1||n===2?n:0;}
  function pageFrom(raw,d,assisted){
    const variant=variantOf(raw?.variant);
    function validPair(times,v){
      if(!Array.isArray(times)||!times.length||!validTime(times[0]))return assisted?[0]:[];
      const cell=t=>marker(d,t,v).cell;
      return validTime(times[1])&&Math.abs(cell(times[0])-cell(times[1]))>=2?
        times.slice(0,2):[times[0]];
    }
    const times=validPair(raw?.times,variant);
    const keptVariant=variantOf(raw?.kept?.variant);
    const copy=validPair(raw?.kept?.times,keptVariant);
    return {variant,times,t:validTime(raw?.t)?raw.t:assisted?duration:0,
      wind:times.length===2&&!!raw?.wind,done:times.length===2&&!!raw?.done,
      kept:copy.length===2?{times:copy,variant:keptVariant}:null};
  }
  function open(marks,assisted,trigger,refresh,openMediaDialog){
    if(trigger.parentElement?.querySelector('.wn-desk[open]'))return;
    const previous=marks.windNotebook;
    const pages=[0,1].map(d=>pageFrom(previous?.pages?.[d],d,assisted));
    const first=[0,1].includes(previous?.first)?previous.first:Math.floor(Math.random()*2);
    const state={pages,first,active:previous?.active===1?1:0};
    let d=state.active^first,p=pages[d],frame=0,start=0,drag=null;
    const draw=renderer();
    const dlg=el('dialog',{class:'wn-desk','aria-label':'휴의 바람 수첩'});
    const close=button('닫기',()=>dlg.close(),'wn-close');
    const title=el('h2',{},'휴의 바람 수첩',el('small',{},'『탐험대 이야기』 관찰 그림'));
    const tabs=captions.map((_,i)=>button('',()=>{
      pause();state.active=i;d=state.active^first;p=pages[d];render();
    }));
    const canvas=sheet(width,height);
    const board=el('div',{class:'wn-board'},canvas,
      el('span',{'aria-hidden':'true'},'서'),el('span',{'aria-hidden':'true'},'동'));
    canvas.setAttribute('role','img');
    const choices=Array.from({length:5},(_,i)=>{
      const b=button(String(i+1),()=>{pause();stamp(i);});
      b.setAttribute('aria-label',(i+1)+'번 칸 짚기');return b;
    });
    const cells=el('div',{class:'wn-cells',role:'group','aria-label':'매듭의 위치'},choices);
    const play=button('재생',()=>frame?pause():run(),'wn-play');
    const clock=el('output',{'aria-live':'off'});
    const time=el('input',{type:'range',min:0,max:duration,step:100,'aria-label':'관찰 그림 시각'});
    const strip=el('div',{class:'wn-strip'},play,time,clock);
    const jumps=[0,3000,duration].map((to,i)=>button(['처음','가운데','끝'][i],()=>{
      pause();p.t=to;paint();save();hint('');
    }));
    const jumpRow=el('div',{class:'wn-row'},jumps);
    const question=el('p',{class:'wn-prompt'});
    const feedback=el('p',{class:'wn-response',role:'status'});
    const help=button('실마리',()=>{
      pause();
      if(p.times.length<2){
        const knot=marker(d,p.t,p.variant);
        const msg=p.times.length&&Math.abs(knot.cell-cellAt(p.times[0]))<2?
          '처음과 끝에서 한 번씩 살펴봐요. 두 눈금 이상 떨어져야 해요.':
          '빨간 끈을 묶은 짚을 찾아요. 매듭은 '+(knot.y<190?'하늘 위쪽':'하늘 가운데')+'에 있어요.';
        hint(msg);
      }else if(!p.wind)hint('왼쪽이 서쪽이에요. 바람 이름은 불어온 쪽에서 따와요.');
      else hint('처음과 끝의 하늘에 보이는 메뚜기 수를 견줘요.');
    },'wn-help');
    const slips=el('div',{class:'wn-slips'});
    const answers=el('div',{class:'wn-row wn-answers'});
    const challenge=el('div',{class:'wn-challenge'},el('div',{class:'wn-ask'},question,help),slips,answers,feedback);
    const viewer=el('div',{class:'wn-view'},board,cells);
    const work=el('div',{class:'wn-work'},strip,jumpRow,challenge);
    const body=el('div',{class:'wn-body'},viewer,work);
    dlg.append(el('header',{},title,close),el('div',{class:'wn-tabs'},tabs),body);
    trigger.after(dlg);
    const cellAt=t=>marker(d,t,p.variant).cell;
    function save(){marks.windNotebook=state;app.save();}
    function hint(msg,error=false){
      feedback.textContent=msg||(p.done?'두 시점을 골라 매듭이 어디로 갔는지 살펴봐요.':
        p.wind?'처음과 끝에서 메뚜기 떼가 얼마나 보이나요?':
        p.times.length===2?'두 시점의 매듭이 어디에 있었는지 견줘요.':
        p.times.length?'앞서 짚은 칸은 초록색으로 표시했어요.':'빨간 매듭이 보이는 칸을 찾아요.');
      feedback.dataset.retry=String(error);
    }
    function badge(){
      tabs.forEach((tab,i)=>{
        const page=pages[i^first];
        tab.textContent=captions[i]+(page.kept?' ✓':page.times.length?' · '+page.times.length+'/2':'');
        tab.setAttribute('aria-pressed',String(i===state.active));
      });
    }
    function paint(){
      draw(canvas,d,p.t,p.variant);
      time.value=String(p.t);
      clock.textContent=sec(p.t);
      if(frame)return;
      time.setAttribute('aria-valuetext',sec(p.t)+' / 6초');
      const sky=(d?duration-p.t:p.t)/duration;
      const alt=d&&p.t===duration?'메뚜기가 보이지 않는 하늘':sky<.23?'맑은 하늘에 드문드문 보이는 메뚜기':sky<.63?
        '하늘 한쪽을 채운 메뚜기':'하늘을 가득 메운 메뚜기';
      canvas.setAttribute('aria-label',sec(p.t)+' 관찰 그림. '+alt+'. 붉은 매듭은 왼쪽부터 '+(cellAt(p.t)+1)+'번 칸.');
      jumps.forEach((b,i)=>b.setAttribute('aria-pressed',String(p.t===i*3000)));
    }
    function pause(){
      if(!frame)return;
      cancelAnimationFrame(frame);frame=0;
      play.textContent='재생';paint();save();
    }
    function run(){
      if(p.t>=duration)p.t=0;
      play.textContent='멈춤';start=performance.now()-p.t;
      const tick=now=>{
        if(!dlg.isConnected||!dlg.open){cancelAnimationFrame(frame);frame=0;return;}
        p.t=bound(Math.round(now-start),0,duration);
        if(p.t===duration){pause();return;}
        paint();frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    }
    time.addEventListener('input',()=>{
      const value=Number(time.value);
      pause();p.t=value;paint();hint('');
    });
    time.addEventListener('change',save);
    function stamp(cell){
      if(p.times.length===2)return;
      const here=cellAt(p.t);
      if(cell!==here){
        const detail=cell<here?'오른쪽':'왼쪽';
        hint('이 칸엔 매듭이 없어요. 조금 더 '+detail+'을 살펴봐요.',true);return;
      }
      if(p.times.length&&Math.abs(here-cellAt(p.times[0]))<2){
        hint('두 칸 이상 떨어진 다른 순간을 찾아요. 처음이나 끝으로 옮겨 봐요.',true);return;
      }
      p.times.push(p.t);p.times.sort((a,b)=>a-b);
      render(p.times.length===2);
      if(p.times.length===1)hint(sec(p.t)+' · '+(here+1)+'번 칸에 표시했어요.');
    }
    // 그림을 훑으면 시간만 이동한다. 손을 뗀 뒤 합성 click으로 다른 답을 누르지 않도록 한다.
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag)return;
      e.preventDefault();pause();canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:p.t,moved:false};
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      const dx=e.clientX-drag.x;
      if(Math.hypot(dx,e.clientY-drag.y)>8)drag.moved=true;
      if(!drag.moved)return;
      p.t=bound(Math.round((drag.at+dx/canvas.clientWidth*duration)/100)*100,0,duration);
      paint();hint('');
    });
    canvas.addEventListener('pointerup',e=>{
      if(e.pointerId!==drag?.id)return;
      const old=drag;drag=null;
      if(old.moved||p.times.length===2){save();return;}
      const box=canvas.getBoundingClientRect();
      if(e.clientY<box.top||e.clientY>=box.bottom||e.clientX<box.left||e.clientX>=box.right)return;
      const here=marker(d,p.t,p.variant);
      const x=(e.clientX-box.left)/box.width*width;
      stamp(Math.abs(x-here.x)<26?here.cell:Math.floor(x/200));
    });
    canvas.addEventListener('lostpointercapture',()=>{drag=null;});
    canvas.addEventListener('pointercancel',()=>{drag=null;});
    function submit(i){
      pause();
      if(i!==d){
        const text=p.wind?'처음보다 하늘이 더 가려졌나요? 시작과 끝을 한 번 더 견줘요.':
          '바람은 매듭이 있던 쪽에서 불어왔어요. 먼저 찍은 칸을 다시 살펴봐요.';
        hint(text,true);
        [...answers.children].forEach(b=>b.dataset.retry=String(i===Number(b.dataset.choice)));
        return;
      }
      if(!p.wind)p.wind=true;
      else{
        p.done=true;
        p.kept={variant:p.variant,times:p.times.slice()};
      }
      render(true);
    }
    function render(focus=false){
      const complete=p.times.length===2;
      const all=pages.every(page=>page.kept);
      badge();paint();save();hint('');
      slips.replaceChildren();answers.replaceChildren();help.hidden=p.done;
      if(complete)viewer.append(slips);
      else answers.before(slips);
      cells.hidden=complete;
      choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(p.times.some(t=>cellAt(t)===i))));
      for(const t of p.times){
        const mark=button(sec(t)+' · '+(cellAt(t)+1)+'번',()=>{
          pause();p.t=t;paint();save();
        });
        mark.setAttribute('aria-label',sec(t)+' '+(cellAt(t)+1)+'번 칸 다시 보기');slips.append(mark);
      }
      if(!complete){
        question.textContent=!p.times.length?'짚에 묶인 빨간 매듭의 칸을 짚어요.':
          assisted?'처음은 표시했어요. 끝에서 매듭을 찾아요.':'시각을 옮겨 두 칸 이상 떨어진 매듭을 짚어요.';
        if(p.times.length&&!assisted)slips.append(button('지우기',()=>{p.times=[];render(true);}));
        hint(assisted?'그림이나 아래의 번호를 누르세요.':'그림을 옆으로 훑거나 시각을 골라요.');
      }else if(!p.done){
        question.textContent=p.wind?'처음과 끝을 보면, 어느 때일까요?':'어떤 바람이 불어왔을까요?';
        (p.wind?[1,0]:[0,1]).forEach(i=>{
          const b=button((p.wind?moments:directions)[i],()=>submit(i));b.dataset.choice=String(i);answers.append(b);
        });
        hint(p.wind?'하늘을 덮은 떼가 어떻게 달라졌나요?':'처음과 나중에 표시한 칸을 견줘요.');
      }else{
        question.textContent=directions[d]+' · '+moments[d]+' · 출 '+refs[d];
        const turn=button(all?'다른 그림 보기':'남은 기록 살피기',()=>{const tab=tabs[1-state.active];tab.click();tab.focus();});
        const retry=button('다른 짚 찾기',()=>{
          pause();p.variant=(p.variant+1)%3;
          p.t=assisted?duration:0;p.times=assisted?[0]:[];
          p.done=false;p.wind=false;render(true);
        });
        answers.append(turn,retry);
        hint((all?'두 기록을 일지에 남겼어요. ':'')+(d?'서쪽에서 불어온 바람에 떼가 떠났어요.':'동쪽에서 불어온 바람에 떼가 날아왔어요.'));
      }
      dlg.scrollTop=0;
      if(focus){
        const target=complete?answers.firstElementChild:choices[0];
        target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
      }
    }
    function hide(){if(document.hidden)pause();}
    // Escape도 중첩된 일지가 아닌 현재 수첩 한 곳에서만 처리한다.
    dlg.addEventListener('keydown',e=>e.stopPropagation());
    function end(){
      pause();document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',pause);
      dlg.remove();refresh();
      if(trigger.isConnected){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest'});}
    }
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',pause);
    dlg.addEventListener('close',end,{once:true});
    render();
    if(openMediaDialog)openMediaDialog(dlg);
    else dlg.showModal();
  }
  app.locustNotebook=notebook;
})();
