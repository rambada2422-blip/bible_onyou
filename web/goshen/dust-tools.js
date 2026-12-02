/* 휴의 확대경과 심지 조립 도구. 지면 위의 렌즈 위치를 손가락·키보드로 바꾼다. */
(function(){
  'use strict';
  const W=640,H=360, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function oval(g,x,y,rx,ry,color,angle=0){
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);g.fill();
  }
  function line(g,points,color,width){
    g.beginPath();g.moveTo(...points[0]);
    for(const p of points.slice(1))g.lineTo(...p);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  function pad(box,name){
    const canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;canvas.className='dust-pad';canvas.tabIndex=0;
    canvas.setAttribute('aria-label',name);canvas.setAttribute('role','group');
    const status=document.createElement('p');status.className='dust-readout';status.setAttribute('role','status');
    box.append(canvas,status);
    function point(e){const r=canvas.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)];}
    return {canvas,g:canvas.getContext('2d'),status,point};
  }
  function soilPlate(){
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const g=c.getContext('2d');let seed=8317;
    function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
    const sand=g.createLinearGradient(0,0,W,H);
    sand.addColorStop(0,'#ba956b');sand.addColorStop(.47,'#caad80');sand.addColorStop(1,'#897352');
    g.fillStyle=sand;g.fillRect(0,0,W,H);
    for(let i=0;i<2400;i++){
      const x=rand()*W,y=rand()*H,r=.35+rand()**3*3;
      oval(g,x,y,r,r*.55,['#95734f88','#edd5a5bb','#80644766','#f7dfa280'][i%4],rand()*3);
    }
    for(let i=0;i<18;i++){
      let x=rand()*W,y=rand()*H;const points=[[x,y]],angle=rand()*6.28;
      for(let k=0;k<6;k++){x+=Math.cos(angle)*9+(rand()-.5)*14;y+=Math.sin(angle)*7+(rand()-.5)*10;points.push([x,y]);}
      line(g,points,'#715a415f',1.4);
    }
    for(const [x,y,l,a] of [[160,265,52,.5],[452,102,35,-.48],[409,191,18,.4],[90,75,34,.26],[535,302,25,-.65]]){
      g.save();g.translate(x,y);g.rotate(a);line(g,[[-l,1],[-4,-2],[l,3]],'#685338',4);
      line(g,[[-l,-1],[-4,-4],[l,1]],'#d9be84',2);g.restore();
    }
    return c;
  }
  function insect(g,x,y,angle,t){
    g.save();g.translate(x,y);g.rotate(angle);
    for(let k=0;k<3;k++)for(const side of [-1,1]){
      const dx=(k-1)*2.6;
      line(g,[[dx,side*1.6],[dx+1.1,side*3.7],[dx-1+Math.sin(t*5+k+side),side*5]],'#503724',.85);
    }
    oval(g,-1.1,0,4.5,2.6,'#73533a');oval(g,1.2,-.45,2.7,1.7,'#a18055');oval(g,4.3,0,1.5,1.7,'#493627');
    for(let k=0;k<3;k++)line(g,[[-3+k*1.5,-1.7],[-3.2+k*1.5,1.6]],'#c09a65',.46);
    g.restore();
  }
  function lens(box,options){
    const {canvas,g,status,point}=pad(box,'티끌 확대경 · 손으로 밀거나 방향키로 이동');
    const soil=soilPlate(),radius=options.lamp?92:70;
    let [x,y]=options.pos,matched=false,raf=0,t=0,focus=options.focus;
    const tolerance=options.lamp?.21:{young:.17,middle:.14,older:.11}[options.tier];
    function sharp(){return Math.abs(focus-.68)<=tolerance;}
    function insects(){
      [[0,0,.5],[-18,10,2.1],[15,-12,1.4],[8,9,-.5]].forEach(([dx,dy,a],i)=>insect(g,.69*W+dx+3*Math.sin(t*.8+i),.38*H+dy+2*Math.cos(t*.7+i),a,t+i));
    }
    function paint(){
      const px=x*W,py=y*H;
      g.drawImage(soil,0,0);insects();
      g.fillStyle='#27221f46';g.fillRect(0,0,W,H);
      g.save();g.beginPath();g.arc(px,py,radius,0,2*Math.PI);g.clip();
      g.translate(px,py);g.scale(3.35,3.35);g.translate(-px,-py);
      g.drawImage(soil,0,0);
      const blur=Math.max(0,Math.abs(focus-.68)-tolerance)*6;
      if(blur>0){
        g.save();g.globalAlpha=.22;g.translate(-blur,-blur*.5);insects();g.translate(2*blur,blur);insects();g.restore();
      }
      g.save();g.globalAlpha=Math.max(.37,1-blur*.38);insects();g.restore();g.restore();
      line(g,[[px+radius*.65,py+radius*.65],[px+radius+22,py+radius+24]],'#5c3f2b',12);
      g.beginPath();g.arc(px,py,radius,0,2*Math.PI);g.strokeStyle=options.lamp?'#f9d787':'#bc9b6c';g.lineWidth=7;g.stroke();
      g.strokeStyle='#4b4436';g.lineWidth=2;g.stroke();
      matched=Math.hypot((x-.69)*W,(y-.38)*H)<radius*.78;
    }
    function move(nx,ny){
      x=clamp(nx,.03,.97);y=clamp(ny,.05,.95);paint();options.move([x,y]);
      const message=!matched?'짧은 지푸라기 곁의 움직임을 찾아보세요.':sharp()?'작은 다리가 또렷하게 움직여요.':'움직이는 윤곽이 보여요. 초점 바퀴를 돌려 보세요.';
      if(status.textContent!==message)status.textContent=message;
    }
    canvas.onpointerdown=e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);move(...point(e));};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))move(...point(e));};
    canvas.onkeydown=e=>{
      const step={ArrowLeft:[-.045,0],ArrowRight:[.045,0],ArrowUp:[0,-.06],ArrowDown:[0,.06]}[e.key];
      if(step){e.preventDefault();move(x+step[0],y+step[1]);}
    };
    const focusLabel=document.createElement('label');focusLabel.className='dust-focus';
    const name=document.createElement('span');name.textContent='초점 바퀴';
    const wheel=document.createElement('input');wheel.type='range';wheel.min=0;wheel.max=100;wheel.value=Math.round(focus*100);
    wheel.setAttribute('aria-label','초점 바퀴');
    function turn(){focus=Number(wheel.value)/100;options.turn(focus);move(x,y);}
    wheel.oninput=turn;
    focusLabel.append(name,wheel);box.append(focusLabel);
    const shutter=document.createElement('button');shutter.type='button';shutter.className='dust-shutter';shutter.textContent='확대경 사진 찍기';
    shutter.onclick=()=>{
      if(matched&&sharp()){paint();options.shot(canvas.toDataURL('image/jpeg',.84));}
      else if(matched){status.textContent='윤곽이 겹쳐요. 다리가 또렷해질 때까지 초점 바퀴를 돌려요.';wheel.focus({preventScroll:true});}
      else{status.textContent='이 자리에는 흙 알갱이가 보여요. 렌즈를 옆으로 옮겨 봐요.';canvas.focus({preventScroll:true});}
    };
    box.append(shutter);move(x,y);
    let last=0;function frame(time){if(!document.hidden&&time-last>100){last=time;t=time/1000;paint();}raf=requestAnimationFrame(frame);}
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)raf=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(raf);
  }
  function workbench(box,options){
    const {canvas,g,status,point}=pad(box,'토기 등잔과 심지 · 심지를 골라 등잔 주둥이에 끼우기');
    let held=options.held,drag=null;
    function paint(){
      const sky=g.createLinearGradient(0,0,W,H);sky.addColorStop(0,'#374e4c');sky.addColorStop(1,'#152c30');
      g.fillStyle=sky;g.fillRect(0,0,W,H);
      for(let y=36;y<H;y+=70)line(g,[[0,y],[W,y-16]],'#768c782c',1.4);
      oval(g,362,271,174,19,'#112a2acc');
      const clay=g.createLinearGradient(320,129,380,270);clay.addColorStop(0,'#ffe1a9');clay.addColorStop(.4,'#cf8552');clay.addColorStop(1,'#83482f');
      g.fillStyle=clay;g.beginPath();g.moveTo(233,180);g.bezierCurveTo(249,292,445,307,470,211);
      g.lineTo(526,132);g.quadraticCurveTo(469,158,432,143);g.bezierCurveTo(341,111,248,134,233,180);g.fill();
      oval(g,339,173,99,33,'#965a39');oval(g,339,167,89,22,'#493c2d');
      line(g,[[447,174],[481,161],[507,145]],'#573c2d',9);
      const pos=drag||[116,175];
      g.save();g.translate(...pos);g.rotate(-.45);g.lineCap='round';
      line(g,[[-36,3],[-20,-2],[0,1],[24,0],[37,3]],'#ceb58b',13);
      for(let i=-32;i<37;i+=7)line(g,[[i,-3],[i+4,5]],'#876842',2);g.restore();
      g.lineWidth=3;g.setLineDash([6,5]);g.strokeStyle='#ffe3a4';g.beginPath();
      if(held)g.ellipse(493,151,29,22,-.47,0,Math.PI*2);else g.ellipse(116,175,56,31,-.4,0,Math.PI*2);
      g.stroke();g.setLineDash([]);
    }
    function choose(){held=true;options.select();status.textContent='등잔 오른쪽의 좁은 주둥이에 끼워요.';paint();}
    function place(x,y){
      if(held && Math.hypot((x-.77)*W,(y-.42)*H)<63){options.done();return true;}return false;
    }
    canvas.onpointerdown=e=>{
      e.preventDefault();const [x,y]=point(e);
      if(x<.38&&Math.abs(y-.49)<.27){choose();canvas.setPointerCapture(e.pointerId);drag=[x*W,y*H];paint();}
      else if(!place(x,y)){status.textContent=held?'토기의 좁은 주둥이를 찾아봐요.':'왼쪽에 놓인 꼬인 심지를 먼저 골라요.';}
    };
    canvas.onpointermove=e=>{if(drag&&canvas.hasPointerCapture(e.pointerId)){const [x,y]=point(e);drag=[x*W,y*H];paint();}};
    canvas.onpointerup=e=>{if(drag){drag=null;if(!place(...point(e)))paint();}};
    canvas.onpointercancel=()=>{drag=null;paint();};
    canvas.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(held)options.done();else choose();}};
    status.textContent=held?'등잔 오른쪽의 좁은 주둥이에 끼워요.':'꼬인 심지를 찾아 토기에 끼워요.';paint();
  }
  function fitWick(box,{tier,done}){
    const range={young:.24,middle:.17,older:.12}[tier];
    const track=document.createElement('div');track.className='dust-notch';track.setAttribute('aria-hidden','true');
    const band=document.createElement('span'),needle=document.createElement('i');
    band.style.left=(.5-range)*100+'%';band.style.width=range*200+'%';track.append(band,needle);
    const button=document.createElement('button');button.type='button';button.className='dust-shutter';button.textContent='심지 고정하기';
    const status=document.createElement('p');status.className='dust-readout';status.setAttribute('role','status');
    status.textContent='움직이는 눈금이 가운데 홈에 닿을 때 눌러요.';box.append(track,button,status);
    let raf=0,value=.5;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,begin=performance.now();
    function draw(now){value=reduced?.5:.5+.47*Math.sin((now-begin)/580);needle.style.left=value*100+'%';raf=requestAnimationFrame(draw);}
    draw(begin);
    button.onclick=e=>{
      if(e.detail===0||Math.abs(value-.5)<=range)done();
      else status.textContent='심지가 느슨해요. 가운데 홈에서 한 번 더 눌러요.';
    };
    return ()=>cancelAnimationFrame(raf);
  }
  window.DustTools={lens,workbench,fitWick};
})();
