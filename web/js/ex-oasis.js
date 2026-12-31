/* 출애굽기 탐험대 · 호렙 / 마라와 엘림 / 르비딤
   세 놀이는 창작 활동이다. 아래 수치와 지도는 성경 본문 및 원정 기록과 독립적이다. */
(() => {
  'use strict';
  const games=window.EX10=window.EX10||{};
  const tau=Math.PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const seeds=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const style=`
.exOasis{position:absolute;inset:0;isolation:isolate;display:flex;flex-direction:column;overflow:hidden;background:#f4d28a;color:#2e3428;font-family:inherit;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;container-type:size}
.exOasis *{box-sizing:border-box}
.exOasis .eo-top{position:relative;display:flex;align-items:center;justify-content:space-between;gap:7px;padding:8px 12px 14px;background:linear-gradient(#fff8df,#ffedbe);border-bottom:2px solid #bc8846;box-shadow:0 2px 9px #6841234a;z-index:1}
.exOasis .eo-state{min-width:0;display:grid;gap:3px;font-weight:850}
.exOasis .eo-name{font-size:clamp(14px,4.4cqw,19px);line-height:1.25;letter-spacing:-.4px;color:#174639}
.exOasis .eo-count{font-size:clamp(12px,3.7cqw,15px);color:#704326;line-height:1.23;letter-spacing:-.2px;font-variant-numeric:tabular-nums}
.exOasis .eo-minute{font-size:clamp(12px,3.25cqw,14px);font-weight:800;color:#1b6055;line-height:1.24;font-variant-numeric:tabular-nums}
.exOasis .eo-minute[data-done=true]{color:#963b21}
.exOasis .eo-top button{appearance:none;font-family:inherit;cursor:pointer;flex-shrink:0;border:2px solid #fff9d2;padding:6px 12px;min-width:84px;min-height:44px;letter-spacing:-.3px;font-size:clamp(13px,3.7cqw,16px);font-weight:850;background:linear-gradient(#267662,#10504d);box-shadow:0 2px 0 #743c1c,0 3px 5px #5b311e40;color:#fff8df;border-radius:15px;line-height:1.25}
.exOasis .eo-top button:active{transform:translateY(2px)}
.exOasis .eo-top button[data-wait=true]{background:#685d46}
.exOasis .eo-top button:focus-visible,.exOasis canvas:focus-visible{outline:3px solid #2d71b5;outline-offset:-3px}
.exOasis .eo-track{position:absolute;left:12px;right:12px;bottom:5px;border-radius:6px;height:4px;background:#dbc08b;overflow:hidden}
.exOasis .eo-track div{height:100%;background:#1f9077;border-radius:6px;transform-origin:left}
.exOasis .eo-field{position:relative;flex:1;min-width:0;min-height:0}
.exOasis canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:pointer;touch-action:none}
.exOasis .eo-toast{position:absolute;z-index:2;pointer-events:none;text-align:center;top:8px;left:50%;transform:translateX(-50%);background:#123c37f2;color:#fff4cb;box-shadow:0 3px 8px #5a341b44;border:1px solid #ffd977;border-radius:16px;padding:6px 14px;font-size:clamp(12px,3.7cqw,16px);font-weight:800;max-width:94%;width:max-content;word-break:keep-all}
@container (min-aspect-ratio: 5/4){
  .exOasis .eo-top{padding:14px 10px 18px;flex-direction:column;justify-content:center;text-align:center;gap:15px;width:clamp(137px,21cqw,215px);border-bottom:0;border-left:2px solid #bc8846}
  .exOasis .eo-state{gap:10px}
  .exOasis .eo-name{font-size:clamp(15px,2.55cqw,20px);word-break:keep-all;text-wrap:balance}
  .exOasis .eo-count{font-size:clamp(13px,2.1cqw,16px);word-break:keep-all;line-height:1.6}
  .exOasis .eo-track{bottom:7%;height:6px}
  .exOasis .eo-minute{font-size:clamp(12px,1.85cqw,15px);white-space:nowrap}
  .exOasis .eo-name{font-size:clamp(14px,2.38cqw,19px)}
  .exOasis .eo-state{gap:7px}
  .exOasis .eo-top{gap:12px}
  .exOasis .eo-top button{font-size:clamp(13px,2.1cqw,16px);padding:6px 10px}
}
.exOasis.eo-wide{flex-direction:row-reverse}
`;
  function create(host,api,s,id,title,setup) {
    // 같은 지도 생성기, 저장 좌표와 채점 규칙을 두 화면에서 공유한다.
    if((id===6||id===8)&&window.BOExpSprings){
      const play=window.BOExpSprings({host,api,s,id,title,setup});
      if(play)return play;
    }
    const root=document.createElement('div');root.className='exOasis';
    root.innerHTML='<style>'+style+'</style><div class="eo-top"><div class="eo-state"><strong class="eo-name"></strong><span class="eo-count"></span><span class="eo-minute"></span></div><button type="button"></button><div class="eo-track"><div></div></div></div><div class="eo-field"><canvas tabindex="0" role="application"></canvas><div class="eo-toast" role="status" hidden></div></div>';
    host.append(root);
    const $=q=>root.querySelector(q), field=$('.eo-field'), canvas=$('canvas'), button=$('button'), toast=$('.eo-toast');
    const a=$('.eo-name'),b=$('.eo-count'),bar=$('.eo-track div');
    const back=document.createElement('canvas');
    const ink=canvas.getContext('2d',{alpha:false}),paper=back.getContext('2d',{alpha:false});
    let g=ink, w=0,h=0,unit=1,x0=0,y0=0,dirty=true,dead=false,t=0,ttl=0,captured=null;
    let course=api.stage(), lastRatio=-1, freeze=0;
    const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const keys=new Set(), sparks=[];
    const ctl=new AbortController();
    const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:ctl.signal});
    const halted=()=>dead||host.inert||host.closest('[inert]')||document.hidden;
    const paintText=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    function hud(label,detail,action,ratio,wait=false){
      paintText(a,label);paintText(b,detail);paintText(button,action);
      if((button.dataset.wait==='true')!==wait)button.dataset.wait=String(wait);
      if(lastRatio!==ratio){lastRatio=ratio;bar.style.transform='scaleX('+clamp(ratio,0,1)+')';}
    }
    const minuteLabel=$('.eo-minute'),goalWord={2:'마리',6:'판',8:'동이'}[id];
    function minute(amount=0){
      if(!s.minute||s.minute.stage!==course){
        const quota=id===2?4+course:id===6?(course<5?2:1):4+Math.floor(course/2);
        s.minute={stage:course,value:0,quota};
      }
      const m=s.minute;m.value+=amount;
      if(amount&&m.value===m.quota)api.add(15);
      minuteLabel.dataset.done=String(m.value>=m.quota);
      paintText(minuteLabel,m.value>=m.quota?'★ 목표 달성 '+m.value+goalWord:'1분 목표 '+m.value+'/'+m.quota+goalWord);
    }
    function notice(str,life=1.35){toast.textContent=str;ttl=life;toast.hidden=false;}
    const move=(p,d,speed,dt)=>{
      const len=distance(p,d);
      if(len<.001)return true;
      const step=Math.min(len,speed*dt)/len;
      p.x+=(d.x-p.x)*step;p.y+=(d.y-p.y)*step;
      return step===1;
    };
    function at(x,y,scale,fn,angle=0){
      g.save();g.translate(x,y);if(angle)g.rotate(angle);g.scale(scale,scale);fn();g.restore();
    }
    function finish(c,stroke,lw){
      if(c){g.fillStyle=c;g.fill();}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1;g.stroke();}
    }
    function ellipse(c,x,y,rx,ry=rx,angle=0,outline=null,lw=1){
      g.beginPath();g.ellipse(x,y,rx,ry,angle,0,tau);finish(c,outline,lw);
    }
    function poly(c,v,stroke,lw){
      g.beginPath();g.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);
      if(c)g.closePath();finish(c,stroke,lw);
    }
    function line(c,lw,...v){poly(null,v,c,lw);}
    function box(c,x,y,w,h,r=0,edge,lw){
      g.beginPath();if(r)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);finish(c,edge,lw);
    }
    function grad(y,z,...colors){
      const f=g.createLinearGradient(0,y,0,z);colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f;
    }
    function label(str,x,y,size=14,c='#fff8d6',stroke='#553e30'){
      g.font='850 '+size+'px "Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
      if(stroke){g.lineWidth=Math.max(2,size*.22);g.strokeStyle=stroke;g.strokeText(str,x,y);}
      g.fillStyle=c;g.fillText(str,x,y);
    }
    function sparkle(x,y,r,c='#fff2a9'){
      poly(c,[x,y-r,x+r*.24,y-r*.18,x+r*.79,y,x+r*.21,y+r*.17,x,y+r,x-r*.21,y+r*.17,x-r*.79,y,x-r*.24,y-r*.18]);
    }
    function burst(x,y,amount=10){
      if(quiet)return;
      for(let i=0;i<amount;i++)sparks.push({x,y,a:i*2.4,age:0,s:15+(i%4)*9});
    }
    function reward(n,p,win=false){
      api.add(n);api.fx(win?'win':'good');burst(p.x,p.y,win?20:9);
      if(!quiet)sparks.push({x:clamp(p.x,25,395),y:Math.max(28,p.y-8),age:0,text:'+'+n});
    }
    function pooled(x,y,w,h,ink,angle=0){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
      const ramp=g.createRadialGradient(0,0,0,0,0,1);
      ramp.addColorStop(0,ink);ramp.addColorStop(1,'transparent');
      g.fillStyle=ramp;g.fillRect(-1,-1,2,2);g.restore();
    }
    function palm(x,y,s,turn=0){
      at(x,y,s,()=>{
        pooled(13,3,34,10,'#34243b9e',.2);ellipse('#6138203b',4,0,22,6);
        poly('#79432b',[-4,0,-4,-18,2,-39,6,-40,2,-15,4,0]);
        poly('#d28a45',[-4,0,-4,-18,2,-39,4,-38,-1,-16,1,0]);
        for(let i=0;i<4;i++)line('#934e2d',1.5,-3+i,-7-i*7,2+i,-5-i*7);
        for(let i=0;i<8;i++)at(3,-39,1,()=>{
          const l=i%2?27:33;
          poly(i<3?'#1c6654':'#276746',[0,0,6,-6,16,-8,l-4,-5,l,3,l-8,-1,l-9,3,16,-1,14,2,10,-1,7,1]);
          poly(i%2?'#89a83e':'#57a14f',[0,0,6,-6,16,-8,l-4,-5,l,3,l-7,-3,15,-5]);
        },i*.78-.5);
        for(let j=0;j<6;j++)at(3,-39,1,()=>{poly('#a2c55c',[0,0,9,-4,18,-5,23,-3,12,-2]);line('#ffdf8566',1.2,2,0,11,-3,19,-4);},j*1.04-.5);ellipse('#df8033',2,-38,3.6,4.7);ellipse('#f9bd4b',7,-35,2.9,4.2);
      },turn);
    }
    function rock(x,y,s){
      at(x,y,s,()=>{
        pooled(5,2,23,9,'#5c292bab',.07);ellipse('#67361940',2,2,17,6);
        poly('#874d34',[-15,-3,-12,-13,2,-20,11,-16,16,-4,10,2,-4,4]);
        poly(grad(-15,3,'#e09a55','#ad5337'),[-15,-3,-12,-13,2,-20,9,-15,4,-2,-5,2]);
        poly('#f6bd75',[-12,-13,2,-20,10,-16,1,-10,-7,-9]);
        poly('#aa5c37',[4,-2,10,-16,14,-5,10,0]);
      });
    }
    function tuft(x,y,size,flower=false){
      at(x,y,size,()=>{
        pooled(3,1,13,4,'#383126a5',.21);ellipse('#66462431',0,0,9,3);
        poly('#488044',[-3,0,-10,-10,-3,-6,-1,-15,3,-5,9,-9,4,0]);
        poly('#9ab446',[-4,0,-8,-6,-1,-2,0,-9,3,-3,7,-4,4,0]);
        if(flower){ellipse('#fff6c9',-4,-9,3,2.8);ellipse('#ed8533',-4,-9,1.5);}
      });
    }
    function person(x,y,s,facing,walking,load=false){
      at(x,y,s,()=>{
        pooled(5,10,23,8,'#3a2422cf',.08);ellipse('#5a321f50',0,10,15,5);
        if(facing<0)g.scale(-1,1);
        const step=walking&&!quiet?Math.sin(t*15)*3:0;
        ellipse('#5f3825',-5+step,9,4.4,2.65);ellipse('#5f3825',5-step,9,4.4,2.65);
        poly('#184956',[-9,-10,6,-11,11,6,-3,9,-11,5]);
        poly('#258079',[-8,-10,2,-11,-1,6,-10,4]);
        line('#ffd075',3,-8,-1,7,-2);
        if(load){ellipse('#804125',-9,-7,7,9);ellipse('#c86b3b',-11,-7,5,7);ellipse('#6ee1fa',-10,-14,5,2.2,0,'#ffe7ae',1.5);}
        else {line('#6e4327',2.7,12,9,14,-17,11,-20,8,-18);ellipse('#f4a76f',10,-5,3.5);}
        ellipse('#4a2e2d',0,-18,12,12);
        ellipse('#f1ae79',2,-16,10,9);
        ellipse('#704131',3,-11,8,4);
        ellipse('#3c2425',7,-16,1.45,1.85);ellipse('#3c2425',0,-16,1.45,1.85);
        ellipse('#f0aa4b',-1,-24,13,7,-.13,'#803a23',1.5);
        line('#fff3af',3,-12,-21,-4,-24,9,-24);
        poly('#c9532d',[-8,-12,-13,-6,-21,-9,-14,-11,-12,-16]);
      });
    }
    // A painted horizon and foreground stay cached across frames. The playable area
    // remains the same size when a phone is turned or a saved game is reopened.
    function panorama(left,right,sky,horizon,rnd){
      const height=horizon-sky;
      if(height<19)return;
      const morning=course<=3,noon=course<8;
      const top=morning?'#339ab3':noon?'#3988bf':'#615c9b';
      const low=morning?'#ffeaa1':noon?'#ffedbf':'#ffb56b';
      box(grad(sky,horizon,top,noon?'#8ad2d3':'#e4918c',low),left,sky,right-left,height);
      const sun=morning?309:noon?128:307,sunY=sky+height*(morning?.45:noon?.35:.53);
      ellipse('#fff19625',sun,sunY,37);ellipse('#fff19655',sun,sunY,28);
      ellipse('#fff5be',sun,sunY,19);
      for(let j=0;j<7;j++){
        const x=left+rnd()*(right-left),y=sky+height*(.12+rnd()*.29);
        ellipse('#fff8d794',x,y,15+rnd()*29,2.2);
        ellipse('#fffbda8c',x-4,y-3,10+rnd()*11,4);
      }
      const mesa=id===8;
      for(let j=0;j<2;j++){
        const fill=mesa?(j?'#9e523c':'#cf7965'):id===2?(j?'#365c5c':'#79979a'):(j?'#c27649':'#dd965d');
        const light=mesa?'#ed9c5a':id===2?'#b7b77b':'#efb464';
        let x=left-43;
        while(x<right){
          const u=x+56+rnd()*48,y=horizon-height*(.17+(.6-.12*j)*rnd());
          poly(fill,[x,horizon,u-18,y+2,u,y,u+43,horizon]);
          poly(light,[u-18,y+2,u,y,u+43,horizon,u+13,horizon,u+5,y+13]);
          if(mesa)poly('#743f3944',[u-15,y+4,u+3,y+4,u+8,y+10,u-21,y+11]);
          else if(id===2)poly('#f1e4c2',[u-23,y+6,u-18,y+2,u,y,u+6,y+6,u-6,y+5,u-10,y+8]);
          x=u-7;
        }
      }
      for(const [x,y,r] of [[65,.35,5],[81,.25,4],[90,.4,3],[220,.3,4],[235,.25,3]]){
        const v=sky+height*y;line('#39585d',1.5,x-r,v,x-1,v+2.5,x+r,v-1);
      }
      if(id!==2){
        const n=id===6?13:6;
        for(let i=0;i<n;i++)palm(8+i*405/n,horizon+7,.26+(.17*rnd()),.12-rnd()*.22);
      }
    }
    function stream(left,right,y,low,rnd){
      if(low-y<22)return;
      const river=id===6;
      const z=y+6;
      const f=x=>z+Math.sin(x*.028)*6+Math.cos(x*.05)*3;
      for(const [d,c] of [[-6,'#dca56a'],[-3,'#fff1b6'],[0,'#75d4be'],[5,'#289ca5'],[15,'#217d8f']]){
        let pts=[left,low];
        for(let x=left;x<right+15;x+=12)pts.push(x,f(x)+d);
        poly(c,pts.concat(right,low));
      }
      for(let j=0;j<84;j++){
        const x=left+rnd()*(right-left),v=f(x)+2+rnd()*(low-y);
        line('#b9efe285',1.8,x,v,x+3+rnd()*15,v);
      }
      if(river)for(let i=0;i<4;i++){
        const x=38+i*102,v=f(x)+20;
        ellipse('#47945d',x,v,10,4);ellipse('#a6ca4a',x-8,v+4,8,3);
        for(const j of [-1,0,1])ellipse(j===0?'#ffe9d0':'#f29493',x+j*3,v-4,2.6,5,.65*j);
      }
      for(let j=0;j<26;j++){const x=left+(right-left)*rnd();tuft(x,f(x)-4,.41+rnd()*.48,j%3===0);}
    }
    function camp(left,right,bottom){
      // Low dunes and a little line of tents beyond the playing field.
      if(bottom<457)return;
      for(let i=0;i<3;i++){
        const y=bottom-39+i*14;
        const pts=[left,bottom];
        for(let x=left;x<right+20;x+=15)pts.push(x,y+Math.sin(x*.028+i*2)*8);
        poly(['#d5925a','#b86643','#995238'][i],pts.concat(right,bottom));
      }
      for(let j=0;j<3;j++){
        const x=80+106*j,y=bottom-32+j*3;
        ellipse('#77362366',x,y,31,5);
        poly('#774339',[x-24,y,x-12,y-14,x+5,y-17,x+22,y,x+8,y]);
        poly(j%2?'#c65d30':'#f5c27b',[x-28,y-4,x-15,y-19,x+7,y-22,x,y-1,x-16,y-3]);
        poly('#ffd98e',[x+7,y-22,x+27,y,x+14,y]);
        line('#8f4933',2,x-22,y-6,x-23,y+2,x-23,y);
        line('#d38442',2,x+8,y-19,x+6,y-3);
      }
    }
    function scenery(){
      const rnd=seeds(id*1271),meadow=id===2,sky=-y0/unit;
      const left=-x0/unit,right=420-left,bottom=420-sky;
      const horizon=Math.min(3,sky+(id===8?92:98));
      box('#ffe8b6',left,sky,right-left,bottom-sky);
      panorama(left,right,sky,horizon,rnd);
      box(grad(horizon,bottom,...(meadow?['#c2cf70','#93ba5d','#a5c05e','#6c9a4e']:['#efd597','#f7cf8b','#e7ae6f','#c87e4e'])),left,horizon,right-left,bottom-horizon);
      pooled(60,horizon+100,331,225,'#fff9ad72',-.22);
      pooled(394,385,270,230,meadow?'#265f5c5e':'#a34d395e');
      const flecks=seeds(id*901);
      for(let i=0;i<312;i++){
        const x=left+(right-left)*flecks(),y=horizon+(bottom-horizon)*flecks();
        if(meadow){
          line('#55873377',1.25,x-3,y-4,x,y,x+1,y-5);
          line('#e7ed85b0',1.1,x+1,y,x+4,y-4);
        }else{
          const w=4+flecks()*17;
          line('#a065393d',1.3,x-w,y+1,x,y,x+w*.63,y-3);
          line('#fff2c268',1,x-w,y,x,y-1,x+w*.63,y-4);
        }
      }
      for(let i=0;i<145;i++){
        const x=left+(right-left)*rnd(),y=horizon+(bottom-horizon)*rnd();
        ellipse(i%3?'#ffedb31c':'#87461513',x,y,4+rnd()*32,1+rnd()*10);
      }
      for(let i=0;i<530;i++){
        const x=left+(right-left)*rnd(),y=horizon+(bottom-horizon)*rnd();
        ellipse(i%2?'#ffefbd73':'#7e4a372b',x,y,.7+rnd()*2.5,.6+rnd());
      }
      for(let i=0;i<54;i++){
        const x=left+(right-left)*rnd(),y=horizon+(bottom-horizon)*rnd();
        if(x>22&&x<398&&y>12&&y<408)continue;
        if(i%5===0)rock(x,y,.5+rnd()*.6);else tuft(x,y,.55+rnd(),i%3===0);
      }
      for(let i=0;i<5;i++){
        const x=i%2?left+rnd()*Math.max(12,-left):right-rnd()*Math.max(12,-left);
        if(meadow)rock(x,horizon+26+rnd()*30,1.05+rnd()*.8);
        else palm(x,horizon+35+rnd()*44,.66+rnd()*.45,i%2?.17:-.24);
      }
      if(id!==8)stream(left,right,id===6?439:457,bottom,rnd);else camp(left,right,bottom);
      if(id!==8&&bottom>496){
        const y=bottom-10;
        poly('#614938',[left,bottom+1,left,y+1,left+28,y+6,left+115,y+4,165,y-2,231,y+3,333,y,right,y+1,right,bottom+1]);
        poly('#94b354',[left,bottom+1,left,y+3,131,y+5,164,y+1,239,y+7,336,y+3,right,y+1,right,bottom+1]);
      }
      if(bottom>451){
        for(let i=0;i<10;i++){
          const x=left+(i+.37)*(right-left)/10,y=bottom-rnd()*15;
          if(i%3===0&&id===6)palm(x,y,.9+.45*rnd(),i%2?-.1:.2);
          else if(i%2===0)rock(x,y,.7+rnd()*.7);else tuft(x,y,1.15,true);
        }
      }
    }
    function redraw(){
      if(!w||!h||dead)return;
      if(dirty){
        g=paper;g.save();g.translate(x0,y0);g.scale(unit,unit);scenery();game.paint?.();g.restore();dirty=false;
      }
      g=ink;g.drawImage(back,0,0);g.save();g.translate(x0,y0);g.scale(unit,unit);
      game.draw();
      if(!quiet&&id!==8&&-y0/unit>84){
        for(let i=0;i<8;i++){
          const x=25+i*53;
          const y=(id===6?456:474)+6*Math.sin(.028*x)+3*Math.cos(.05*x);
          const r=Math.sin(t*2.7+i*1.7);
          if(r>.1)sparkle(x,y,5*r,'#e7fff8');
        }
      }
      for(const f of sparks){
        g.globalAlpha=Math.min(1,(1-f.age)*2);
        if(f.text)label(f.text,f.x,f.y-f.age*36,19);
        else sparkle(f.x+Math.sin(f.a)*f.s*f.age,f.y-Math.cos(f.a)*f.s*f.age-f.age*24,5*(1-f.age),f.s===15?'#fffdea':'#ffec75');
      }
      g.restore();
    }
    function resize(){
      root.classList.toggle('eo-wide',root.clientWidth>=root.clientHeight*1.25);
      const rect=field.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const dpr=Math.min(2,devicePixelRatio||1);
      w=canvas.width=back.width=Math.round(rect.width*dpr);
      h=canvas.height=back.height=Math.round(rect.height*dpr);
      unit=Math.min(w,h)/420;
      x0=(w-unit*420)/2;y0=(h-unit*420)/2;
      ink.lineCap=paper.lineCap=ink.lineJoin=paper.lineJoin='round';dirty=true;redraw();
    }
    function locate(e){
      const r=canvas.getBoundingClientRect();
      return {x:((e.clientX-r.left)*w/r.width-x0)/unit,y:((e.clientY-r.top)*h/r.height-y0)/unit};
    }
    const game=setup({s,api,pooled,ctx:()=>g,quiet,keys,at,box,ellipse,line,poly,label,grad,palm,tuft,rock,person,sparkle,burst,notice,reward,move,hud,
      time:()=>quiet?0:t,stage:()=>course,refresh:()=>{dirty=true;},minute,finish:delay=>{freeze=delay;}});
    canvas.setAttribute('aria-label',title+' · '+game.help);
    api.hint(game.help);minute();game.start();
    on(canvas,'pointerdown',e=>{
      if(halted()||freeze||captured!==null||e.button!==0)return;
      captured=e.pointerId;canvas.focus({preventScroll:true});canvas.setPointerCapture(captured);
      game.tap(locate(e));e.preventDefault();
    });
    on(canvas,'pointermove',e=>{if(e.pointerId===captured&&!halted()&&!freeze)game.drag?.(locate(e));});
    on(canvas,'lostpointercapture',()=>{captured=null;});
    on(button,'click',()=>{if(!halted()&&!freeze)game.action();});
    const dir={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3,KeyW:0,KeyD:1,KeyS:2,KeyA:3};
    on(window,'keydown',e=>{
      if(halted()||freeze||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code in dir){e.preventDefault();if(document.activeElement!==canvas)canvas.focus({preventScroll:true});keys.add(dir[e.code]);game.key?.(dir[e.code],e.repeat);}
      if(e.code==='Space'||e.code==='Enter'){
        if(e.target?.closest?.('button,a,input'))return;
        e.preventDefault();if(!e.repeat)(game.enter||game.action)();
      }
      if(e.code==='KeyH'&&!e.repeat)game.action();
    });
    on(window,'keyup',e=>keys.delete(dir[e.code]));
    on(window,'blur',()=>{keys.clear();captured=null;});
    const reset=new MutationObserver(()=>{if(host.inert){keys.clear();captured=null;}});
    reset.observe(host,{attributes:true,attributeFilter:['inert']});
    const observer=new ResizeObserver(resize);observer.observe(root);resize();
    return {
      tick(dt){
        if(halted())return;
        t+=dt;
        if(ttl>0&&(ttl-=dt)<=0)toast.hidden=true;
        if(course!==api.stage()){course=api.stage();minute();game.advance?.();dirty=true;}
        if(freeze>0){freeze-=dt;if(freeze<=0){freeze=0;game.next();dirty=true;}}
        else game.step(dt);
        for(let i=sparks.length-1;i>=0;i--)if((sparks[i].age+=dt)>=1)sparks.splice(i,1);
        redraw();
      },
      destroy(){dead=true;ctl.abort();observer.disconnect();reset.disconnect();root.remove();}
    };
  }
  // 호렙 · 가까이 다가가 부르고, 따라오는 양을 우리 안까지 데려간다.
  games[2]=(host,api,state)=>create(host,api,state,2,'호렙 양 떼 돌보기',tools=>{
    const {s,api,ctx,keys,at,box,ellipse,line,poly,label,grad,tuft,rock,person,sparkle,burst,notice,reward,move,hud,time,stage,refresh,finish}=tools;
    const names=['첫 산책','언덕 너머','방울 양','풀꽃 언덕','바람길','돌담 너머','쌍둥이 양','노을 목장','달리는 양','별빛 고개'];
    let target=null,walk=false,facing=1,pulse=0,shock=null,combo=0;
    const corners=[[65,73],[353,342],[351,69],[64,343],[207,65],[208,349]];
    function reset(){
      const level=stage(),rnd=seeds(1237+s.wave*139+level*23);
      const [x,y]=corners[(s.wave+(level>4?level:0))%corners.length];
      s.home={x,y};s.hero={x,y:y+(y<200?17:-8)};s.herd=[];s.cool=0;s.found=0;
      const count=[4,4,5,5,6,6,7,7,8,8][level-1];
      for(let i=0;i<count;i++){
        let a;
        for(let j=0;j<70;j++){
          a={x:34+rnd()*351,y:34+rnd()*348,follow:false,phase:rnd()*tau,bell:level>=3&&(i===(s.wave%count)||(level>=7&&i===(s.wave+1)%count))};
          if(distance(s.hero,a)>127&&s.herd.every(p=>distance(p,a)>70))break;
        }
        s.herd.push(a);
      }
      target=null;shock=null;refresh();
      if(level>=3)api.hint('금빛 양은 보너스! 휘파람으로 불러 목초지에 데려와요.');
    }
    function start(){
      if(!s.hero||!Array.isArray(s.herd)||!s.herd.length){s.wave=s.wave||0;s.total=s.total||0;reset();}
      status();
    }
    function status(){
      const following=s.herd.filter(a=>a.follow).length;
      hud(names[stage()-1]+' · '+(s.wave+1)+'판','목초지 '+s.found+'/'+(s.found+s.herd.length)+'  ·  동행 '+following,
        s.cool>0?'휘파람 '+Math.ceil(s.cool)+'초':'휘파람 불기',s.found/(s.found+s.herd.length),s.cool>0);
    }
    function pen(){
      const {x,y}=s.home;
      ellipse('#527c44',x,y+4,64,55);ellipse('#e5b95d',x,y,64,55);
      ellipse('#a4cd5e',x,y,59,50);ellipse('#76a44c',x,y,54,45);
      const sign=y<200?1:-1;
      for(const dy of [0,8])line('#83522b',5,x-53,y-27*sign-dy,x-30,y-43*sign-dy,x+28,y-43*sign-dy,x+53,y-27*sign-dy);
      for(let i=0;i<5;i++){
        const u=x+(i-2)*26,v=y-sign*(i===0||i===4?27:43);
        box('#834f2b',u-4,v-17,8,22,2);
        box('#e3a959',u-4,v-17,5,20,2);
        ellipse('#ffdc96',u,v-17,4.4,2.2);
      }
      for(let i=0;i<6;i++)tuft(x+(i%2?1:-1)*(44-i*3),y+Math.floor(i/2)*7*sign,.72,i%2===0);
      const cy=y-(sign>0?38:-36);
      box('#154b3e',x-35,cy-11,70,22,9,'#ffedaa',2);
      label('목초지',x,cy+1,14,'#fff1b8',null);
    }
    function paint(){
      const rnd=seeds(818+s.wave);
      const g=ctx();g.save();
      for(let i=0;i<26;i++){
        const x=rnd()*404+8,y=20+rnd()*382;
        ellipse(i%2?'#c2df793f':'#54844722',x,y,23+rnd()*32,13+rnd()*18,-.14);
      }
      for(let i=0;i<45;i++)tuft(7+rnd()*406,16+rnd()*397,.4+.45*rnd(),i%3===0);
      for(let i=0;i<7;i++){
        const x=i%2?411:7,y=i*62+24;
        rock(x,y,1.19);rock(x+(i%2?-8:8),y+12,.62);tuft(x,y+20,.8,true);
      }
      for(let i=0;i<3;i++){
        const x=60+i*145;
        line('#805335',4,x,411,x+74,411);
        for(let j=0;j<3;j++)box('#c59253',x+j*37,402,6,15,2,'#88542d',1.3);
      }
      g.restore();pen();
    }
    function drawSheep(a,i){
      const t=time(),dir=a.follow?(s.hero.x<a.x?-1:1):Math.sin(a.phase+t*.53)<0?-1:1;
      const bob=(!a.follow?.8:1.7)*Math.sin(t*(a.follow?13:3)+i);
      at(a.x,a.y+bob,a.bell?1.2:1,()=>{
        tools.pooled(4,10,24,8,'#30301ecc');ellipse('#44342547',1,10,18,5);
        if(a.follow)ellipse(null,0,5,21,11,0,'#ffe876',2.5);
        ctx().scale(dir,1);
        for(const x of [-8,6])line('#614338',3.8,x,3,x+Math.sin(t*11)*2,10);
        const fleece=a.bell?grad(-11,10,'#fffad9','#ffe079','#e6983b'):grad(-11,10,'#fffef7','#fff8e9','#d7b798');
        ellipse('#c49e72',-1,0,16,11);
        for(let k=0;k<8;k++)ellipse(fleece,-3+Math.cos(k*tau/8)*9.8,-2+Math.sin(k*tau/8)*5.8,6.5,5.6);
        ellipse(fleece,-4,-3,13,9);
        ellipse('#faedcc',-11,2.4,5.8,3.6);ellipse('#fffef2',-11,.2,5.7,3.4);
        ellipse('#f6dfa873',-4,3.2,4.1,3.4);ellipse(fleece,-4,1.7,4.4,3.3);
        ellipse('#fffef5',-6,-8,6,3,-.25);ellipse('#fffef5',1,-9,4,3);ellipse(grad(-12,5,'#855847','#4d302b'),11,-3,8,9);
        ellipse('#724835',4,-6,5,3,.42);ellipse('#714333',17,-6,5,3,-.5);
        ellipse('#231f24',10,-3,1.9,2.6);ellipse('#fff8d0',10,-4,1);
        ellipse('#231f24',15,-3,1.6,2.1);ellipse('#ffe1c0',13,1,3.1,1.9);
        ellipse(fleece,9,-10,7,4.5);ellipse(fleece,14,-9,4,3.4);
        if(a.bell){line('#b54221',2.7,7,3,10,6,14,6);ellipse('#ffcc34',11,8,3.6,3.6,0,'#884a1d');sparkle(-6,-22+Math.sin(t*4)*2,7);}
        if(a.follow){line('#176247',3,-9,-16,-6,-13,1,-20);line('#d7ffad',1.5,-9,-16,-6,-13,1,-20);}
      });
    }
    function draw(){
      const t=time();
      if(target){
        const g=ctx();g.setLineDash([3,9]);line('#fff3b8b8',3,s.hero.x,s.hero.y,target.x,target.y);g.setLineDash([]);
        ellipse(null,target.x,target.y,10+Math.sin(t*5)*2,7,0,'#ffe586',3);
      }
      if(!tools.quiet&&shock&&pulse>0)ellipse(null,shock.x,shock.y,128*(1-pulse)+6,128*(1-pulse)+6,0,'rgba(255,251,193,'+pulse+')',4);
      for(let i=0;i<Math.min(s.found,7);i++)drawMini(s.home.x-23+(i%4)*15,s.home.y+(i<4?10:20)*(s.home.y<200?1:-1));
      s.herd.forEach(drawSheep);
      person(s.hero.x,s.hero.y,1,facing,walk);
      if(s.herd.some(a=>a.follow)){
        const a=Math.atan2(s.home.y-s.hero.y,s.home.x-s.hero.x);
        if(distance(s.hero,s.home)>78)at(s.hero.x+32*Math.cos(a),s.hero.y+32*Math.sin(a),1,()=>{
          poly('#ffe66b',[-8,-7,7,0,-8,7,-4,0],'#754822',2);
        },a);
      }
    }
    function drawMini(x,y){ellipse('#fff7dc',x,y,7,5);ellipse('#624733',x+5,y,3,3);}
    function call(a){
      a.follow=true;burst(a.x,a.y-8,5);
    }
    function action(){
      if(s.cool>0){notice('휘파람이 준비될 때까지 양 가까이 가요.');return;}
      shock={...s.hero};pulse=1;
      let count=0;
      for(const a of s.herd)if(!a.follow&&distance(s.hero,a)<134){call(a);count++;}
      if(count){api.fx('good');s.cool=6;notice(count+'마리가 따라와요. 목초지로!');}
      else notice('양에게 조금 더 가까이 가요.');
      status();
    }
    function tap(p){target={x:clamp(p.x,16,404),y:clamp(p.y,26,405)};}
    function step(dt){
      const dx=Number(keys.has(1))-Number(keys.has(3)),dy=Number(keys.has(2))-Number(keys.has(0));
      const p=s.hero;
      pulse=Math.max(0,pulse-dt*1.42);s.cool=Math.max(0,s.cool-dt);
      if(dx||dy)tap({x:p.x+dx*64,y:p.y+dy*64});
      if(target&&Math.abs(target.x-p.x)>1)facing=target.x<p.x?-1:1;
      walk=target&&!move(p,target,103+stage()*1.4,dt);
      if(!walk||dx||dy)target=null;
      const home=distance(p,s.home)<56;
      let followers=0;
      for(let i=s.herd.length-1;i>=0;i--){
        const a=s.herd[i];
        if(!a.follow&&distance(a,p)<37){call(a);api.fx('good');}
        if(!a.follow){
          a.phase+=dt*(.55+stage()*.025);
          const speed=4+stage()*1.55;
          a.x=clamp(a.x+Math.sin(a.phase*1.72)*speed*dt,25,395);
          a.y=clamp(a.y+Math.cos(a.phase*.92)*speed*dt,28,392);
          if(distance(a,s.home)<79)move(a,{x:210,y:210},speed*1.7,dt);
          continue;
        }
        const angle=followers++*2.4+a.phase*.27;
        const radius=followers>4?64:36;
        const dest=home?s.home:{x:clamp(p.x+radius*Math.cos(angle),20,400),y:clamp(p.y+radius*Math.sin(angle),21,400)};
        move(a,dest,104,dt);
        if(distance(a,s.home)<49){
          combo++;s.found++;s.total++;tools.minute(1);s.herd.splice(i,1);
          reward((a.bell?17:10)+Math.min(3,combo-1),a);
        }
      }
      if(!home)combo=0;
      if(!s.herd.length){s.wave++;reward(16,s.home,true);notice('모두 돌아왔어요!  총 '+s.total+'마리',1.6);finish(1.2);}
      status();
    }
    return {help:'양 곁에 갔다가 목초지로 돌아와요. 터치나 방향키로 걸어요.',start,tap,drag:tap,step,draw,paint,action,
      advance(){notice(names[stage()-1]+'! 다음 무리는 새 목초지에서 만나요.');},
      next(){reset();status();}
    };
  });
  const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
  const turn=m=>((m<<1)&15)|(m>>3);
  function neighbour(i,d,n){
    const x=i%n+dirs[d][0],y=Math.floor(i/n)+dirs[d][1];
    return x<0||x>=n||y<0||y>=n?-1:y*n+x;
  }

  // 엘림 · 먼저 이어진 길을 만든 뒤 회전한다. 다른 해법도 실제 통수 상태로 판정한다.
  games[6]=(host,api,state)=>create(host,api,state,6,'마라에서 엘림으로',tools=>{
    const {s,api,ctx,at,box,ellipse,line,poly,label,grad,palm,tuft,sparkle,burst,notice,reward,hud,time,stage,refresh,finish}=tools;
    const names=['샘을 열어요','두 번째 샘','갈대 물길','작은 싹 하나','굽이치는 길','햇살 가득','두 그루의 나무','종려나무 숲','세 곳의 샘','엘림의 정원'];
    const width=342,left=39;
    let cursor=-1,mark=-1,shine=0,water=[],won=false,spin=0;
    const pos=i=>({x:left+(i%s.n+.5)*width/s.n,y:left+(Math.floor(i/s.n)+.5)*width/s.n});
    const startId=()=>s.route[0],endId=()=>s.route[s.route.length-1];
    function makeRoute(n,rnd,level){
      const start=(level===1?0:Math.floor(rnd()*n))*n;
      const exit=(level===1?n-1:Math.floor(rnd()*n))*n+n-1;
      const short=n+Math.abs(Math.floor(exit/n)-Math.floor(start/n));
      const desired=Math.min(n*n-2,short+2*Math.floor(level/2));
      const path=[start];
      let budget=2500;
      function visit(i,goal){
        if(i===exit)return path.length>=goal;
        if(--budget<=0)return false;
        const available=[];
        for(let d=0;d<4;d++){
          const j=neighbour(i,d,n);
          if(j<0||path.includes(j))continue;
          const gap=Math.abs(Math.floor(j/n)-Math.floor(exit/n))+(n-1-j%n);
          const worth=rnd()*3+Math.abs(path.length+1+gap-goal);
          available.push({j,worth});
        }
        available.sort((a,b)=>a.worth-b.worth);
        for(const {j} of available){
          path.push(j);if(visit(j,goal))return true;path.pop();
        }
        return false;
      }
      if(!visit(start,desired)){budget=300;visit(start,short);}
      return path;
    }
    function roll(){
      const level=stage(),rnd=seeds((s.round+1)*2353+level*437);
      const n=s.n=level<=2?3:level<=5?4:5;
      const path=s.route=makeRoute(n,rnd,level);
      s.want=Array(n*n).fill(0);
      s.want[startId()]|=8;s.want[endId()]|=2;
      for(let k=1;k<path.length;k++){
        const a=path[k-1],b=path[k],d=dirs.findIndex((_,d)=>neighbour(a,d,n)===b);
        s.want[a]|=1<<d;s.want[b]|=1<<((d+2)%4);
      }
      const count=level>=9?3:level>=7?2:level>=4?1:0;
      s.sprouts=Array.from({length:count},(_,i)=>path[Math.floor((path.length-1)*(i+1)/(count+1))]);
      s.tiles=s.want.map(m=>{
        const k=1+Math.floor(rnd()*3);
        let t=m||[3,6,9,12,5,10][Math.floor(rnd()*6)];
        for(let j=0;j<k;j++)t=turn(t);
        return t;
      });
      while(s.tiles[startId()]&8)s.tiles[startId()]=turn(s.tiles[startId()]);
      s.turns=0;s.assists=0;s.best=0;s.done=false;
      won=false;cursor=-1;mark=-1;shine=0;flow();refresh();
      api.hint(s.sprouts.length?'표시된 싹을 모두 적시고 오른쪽 나무까지 물을 보내요.':'블록을 눌러 샘과 나무를 이어요. 방향키와 Enter도 돼요.');
    }
    function flow(){
      const wet=[];
      water=Array(s.n*s.n).fill(false);
      if(s.tiles[startId()]&8){wet.push(startId());water[startId()]=true;}
      for(let k=0;k<wet.length;k++){
        const i=wet[k];
        for(let d=0;d<4;d++){
          const j=neighbour(i,d,s.n);
          if(j<0||water[j]||!(s.tiles[i]&(1<<d))||!(s.tiles[j]&(1<<((d+2)%4))))continue;
          water[j]=true;wet.push(j);
        }
      }
      const linked=water[endId()]&&(s.tiles[endId()]&2);
      const complete=s.sprouts.every(i=>water[i]);
      const finishing=linked&&complete&&!won;
      const finalExtra=finishing?Math.max(0,(wet.length-s.best)*3):0;
      if(!finishing&&wet.length>s.best){
        const growth=wet.length-s.best;
        s.best=wet.length;
        reward(growth*3,pos(wet[wet.length-1]));
      }
      if(linked&&complete&&!won){
        won=true;s.done=true;s.round++;tools.minute(1);
        const bonus=Math.max(0,31-s.assists*6-Math.max(0,s.turns-s.route.length*2));
        reward(34+s.n*6+bonus+finalExtra,pos(endId()),true);notice('물길이 열렸어요!  '+s.round+'번째 샘',1.4);finish(1.3);
      }else if(linked&&!complete)notice('싹에도 물이 닿도록 물길을 바꿔요.');
      const status=s.sprouts.length?'싹 '+s.sprouts.filter(i=>water[i]).length+'/'+s.sprouts.length:'물길 '+wet.length+'칸';
      hud(names[stage()-1]+' · '+(won?s.round:s.round+1)+'판',status+'  ·  '+s.turns+'번 돌림','한 칸 도움',won?1:Math.min(.95,wet.length/s.route.length));
    }
    function rotate(i,suggest=false,perfect=false){
      if(won||i<0||i>=s.tiles.length)return;
      cursor=i;s.turns++;mark=i;shine=.5;
      spin=1;
      if(suggest||perfect){
        while(turn(s.tiles[i])!==s.want[i]){s.tiles[i]=turn(s.tiles[i]);spin++;}
        if(suggest)s.assists++;
      }
      s.tiles[i]=turn(s.tiles[i]);
      flow();
    }
    function help(){
      const i=s.route.find(i=>s.tiles[i]!==s.want[i]);
      if(i===undefined)return;
      rotate(i,true);if(!won)notice('반짝이는 칸을 맞췄어요. 다음 칸은 어디일까요?',1.2);
    }
    function paint(){
      const a=pos(startId()),b=pos(endId());
      box('#8d4f35',left-9,left-5,width+18,width+18,21);
      box('#ab683b',left-9,left-9,width+18,width+18,21,'#fff2b8',2);
      box('#704530',left-3,left-3,width+6,width+6,14);
      for(let i=0;i<4;i++){
        const x=left+i*width/3;
        for(const y of [left-4,left+width+4])ellipse('#f0c366',x,y,2.7);
      }
      for(const [x,y] of [[12,a.y],[404,b.y]]){
        tuft(x,y+26,.7);tuft(x+6,y+34,.64,true);
      }
      line('#553c2c',24,16,a.y,left+6,a.y);
      line('#23829b',18,16,a.y,left+6,a.y);
      line('#6ee9de',6,16,a.y,left+6,a.y);
      ellipse('#256079',17,a.y,17,25,0,'#ffe1a0',3);
      ellipse(grad(a.y-20,a.y+19,'#095e94','#17c3d1','#8ef6eb'),17,a.y,14,21);
      line('#765033',24,414,b.y,left+width,b.y);
      line('#b08a54',15,414,b.y,left+width,b.y);
      ellipse('#87633d',405,b.y,15,18);
      tuft(401,b.y+22,.9);
      palm(405,b.y-2,.74,-.12);
    }
    function drawTile(i){
      const {x,y}=pos(i),tile=s.tiles[i],wet=water[i];
      const scale=width/s.n/80;
      at(x,y,scale,()=>{
        const c=wet?'#f7dfa5':'#f2ca86';
        box('#945230',-38,-34,76,73,10);
        box(grad(-35,34,'#fff0bd',c,wet?'#d5b477':'#db9955'),-38,-38,76,73,10,wet?'#fff5bf':'#eeb879',1.8);
        for(const a of [-1,1])for(const b of [-1,1]){
          ellipse('#c28d52',a*29,b*28,2.4);ellipse('#fcdd95',a*29,b*28-1,1.45);
        }
        const d=[];
        for(let j=0;j<4;j++)if(tile&(1<<j))d.push(dirs[j]);
        const [[x1,y1],[x2,y2]]=d;
        const g=ctx();
        const trench=(c,size,offset=0)=>{
          g.beginPath();g.moveTo(x1*40,y1*40+offset);g.lineTo(x1*19,y1*19+offset);
          g.quadraticCurveTo(0,offset,x2*19,y2*19+offset);g.lineTo(x2*40,y2*40+offset);
          g.lineWidth=size;g.strokeStyle=c;g.stroke();
        };
        g.save();g.lineCap='butt';box(null,-40,-40,80,80);g.clip();
        trench('#ffecb5',31,1);trench('#975733',27);trench('#5f4130',21,-1);
        trench(wet?'#057ea5':'#9f7146',18,1);
        if(wet){
          trench(grad(-40,40,'#6cfff1','#0fc4da','#0c9dbf'),14,1);trench('#8df7ee',5,1);trench('#ffffffa1',1.7,-5);
          g.setLineDash([6,12]);g.lineDashOffset=-time()*22;trench('#e4ffff',2.1,-1);
        }else trench('#bc8550',7,2);
        g.restore();
        if(s.sprouts.includes(i)){
          ellipse(wet?'#238157':'#604d30',22,-20,14,14,0,wet?'#c3fd7b':'#ffdf90',2);
          line('#fff6a0',2,22,-13,22,-21);
          ellipse(wet?'#9be877':'#e7af50',18,-22,5,2.8,.63);
          ellipse(wet?'#d4ff86':'#ffdb7d',26,-25,5.7,3.1,-.65);
        }
        if(i===cursor)box(null,-37,-37,74,74,10,mark===i&&shine>0?'#fffbd1':'#0b6559',3);
        if(mark===i&&shine>0)sparkle(-21,-23,9*shine*2);
      },mark===i&&shine>.29&&!tools.quiet?-spin*Math.PI*.5*Math.pow((shine-.29)/.21,2):0);
    }
    function draw(){
      for(let i=0;i<s.tiles.length;i++)if(i!==mark)drawTile(i);
      if(mark>=0)drawTile(mark);
      const a=pos(startId()),b=pos(endId());
      if(!tools.quiet&&!water[startId()]){
        const glow=3+Math.sin(time()*4)*1.7;
        ellipse(null,a.x,a.y,width/s.n*.29,width/s.n*.29,0,'#fffbc8',glow);
        poly('#fff4a6',[a.x+width/s.n*.27,a.y-16,a.x+width/s.n*.37,a.y-2,a.x+width/s.n*.18,a.y-4],'#ab671e',1.2);
      }
      poly('#e7fbff',[8,a.y-7,25,a.y,8,a.y+7],'#164459',1.5);
      if(water[endId()]&&(s.tiles[endId()]&2)){
        line('#2096ad',15,left+width,b.y,407,b.y);
        line('#84e9f2',7,left+width,b.y,407,b.y);sparkle(405,b.y-16,10);
      }
      ellipse(won?'#2b8f72':'#235444',402,b.y,15.2,15.2,0,'#ffedac',2.3);
      poly('#ffdf6d',[394,b.y-8,411,b.y,394,b.y+8],'#663016',1.4);
    }
    function tap(p){
      const x=Math.floor((p.x-left)*s.n/width),y=Math.floor((p.y-left)*s.n/width);
      if(x>=0&&x<s.n&&y>=0&&y<s.n)rotate(y*s.n+x);
    }
    return {help:'블록을 돌려 왼쪽 샘과 오른쪽 나무를 이어요.',start(){
      if(!s.route||s.done){s.round=s.round||0;roll();}
      else {flow();if(s.sprouts.length)api.hint('싹을 모두 적시고 오른쪽 나무까지 물을 보내요.');}
    },paint,draw,tap,action:help,next:roll,
    // A stroke must really fit every straight and elbow. Backtracking is handled
    // in the gesture preview; no changes are made until the entire stroke is legal.
    drawChannel(path,preview){
      if(won||path.length<2||path.length>s.tiles.length||path[0]!==startId()||
        path.some(i=>!Number.isInteger(i)||i<0||i>=s.tiles.length)||new Set(path).size!==path.length)return false;
      const full=path.at(-1)===endId(),replacements=[];
      if(full&&s.sprouts.some(i=>!path.includes(i)))return false;
      for(let k=0;k<path.length;k++){
        const i=path[k],dir=j=>dirs.findIndex((_,d)=>neighbour(i,d,s.n)===j);
        const from=k?dir(path[k-1]):3,to=k+1<path.length?dir(path[k+1]):full?1:-1;
        if(from<0||from===to)return false;
        // The last tile on an unfinished route can still turn either way.
        if(to===-1&&k===path.length-1)break;
        if(to<0)return false;
        const mask=(1<<from)|(1<<to),old=s.tiles[i];
        if(old!==mask&&turn(old)!==mask&&turn(turn(old))!==mask&&turn(turn(turn(old)))!==mask)return false;
        if(mask!==old)replacements.push([i,mask]);
      }
      if(preview)return true;
      if(!replacements.length)return false;
      for(const [i,mask] of replacements){s.tiles[i]=mask;s.turns++}
      flow();
      return true;
    },
    // A timed kick uses the same connectivity, reward and victory checks as a tap.
    kick(i,perfect){
      if(!s.want[i]||s.tiles[i]===s.want[i]||won)return false;
      rotate(i,false,perfect);
      return true;
    },
    key(d){if(cursor<0){cursor=startId();return;}const j=neighbour(cursor,d,s.n);if(j>=0)cursor=j;},
    enter(){rotate(cursor<0?startId():cursor);},step(dt){shine=Math.max(0,shine-dt);},
    advance(){notice('다음 판은 '+names[stage()-1]+'!');}};
  });
  // 르비딤 · 연결된 미로를 파서 장막과 바위를 잇는다. 모래밭과 물동이의 수를
  // 보고 다음 배달을 정한다. 가려는 칸을 짚으면 열린 길만 따라 달린다.
  games[8]=(host,api,state)=>create(host,api,state,8,'르비딤 물 배달',tools=>{
    const {s,api,keys,ctx,at,box,ellipse,line,poly,label,grad,palm,tuft,rock,person,sparkle,burst,notice,reward,move,hud,time,stage,refresh,finish}=tools;
    const names=['첫 심부름','두 물동이','모래 언덕','먼 장막','새 지름길','깊은 골짜기','낙타 길','세 물동이','마지막 고개','함께 나누기'];
    const width=404,left=8;
    let facing=1,walk=false,queue=[],next=null;
    const pos=i=>({x:left+width/s.n*(i%s.n+.5),y:left+width/s.n*(Math.floor(i/s.n)+.5)});
    const cell=p=>{
      const x=Math.floor((p.x-left)*s.n/width),y=Math.floor((p.y-left)*s.n/width);
      return x>=0&&x<s.n&&y>=0&&y<s.n?x+s.n*y:-1;
    };
    function newMap(){
      const level=stage(),rnd=seeds((s.round+1)*7919+level*293);
      const n=s.n=level<6?7:9;
      const grid=s.grid=Array(n*n).fill(0);
      // 0 rock, 1 sand path, 2 deep sand, 3 date basket
      const stack=[0];grid[0]=1;
      while(stack.length){
        const i=stack[stack.length-1],options=[];
        for(let d=0;d<4;d++){
          const j=neighbour(i,d,n),k=j>=0?neighbour(j,d,n):-1;
          if(k>=0&&!grid[k])options.push([j,k]);
        }
        if(!options.length){stack.pop();continue;}
        const [middle,dest]=options[Math.floor(rnd()*options.length)];
        grid[middle]=grid[dest]=1;stack.push(dest);
      }
      const mid=(n-1)>>1;
      const spring=s.spring=mid*n+mid;
      grid[spring]=1;dirs.forEach((_,d)=>grid[neighbour(spring,d,n)]=1);
      const crossings=[];
      for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
        const i=y*n+x;
        if(!grid[i]&&((grid[i-1]&&grid[i+1])||(grid[i-n]&&grid[i+n])))crossings.push(i);
      }
      for(let i=0;i<(n===7?3:5)&&crossings.length;i++)grid[crossings.splice(Math.floor(rnd()*crossings.length),1)[0]]=1;
      const options=[0,n-1,n*(n-1),n*n-1,mid,n*(n-1)+mid,mid*n,mid*n+n-1];
      const count=[3,4,4,5,5,5,6,6,7,8][level-1];
      s.tents=[];
      for(let j=0;j<count;j++){
        const a=options.splice(Math.floor(rnd()*options.length),1)[0];
        grid[a]=1;s.tents.push(a);
      }
      for(let i=0;i<grid.length;i++){
        if(!grid[i]||i===spring||s.tents.includes(i))continue;
        if(level>=3&&rnd()<.1)grid[i]=2;
        else if(level>=5&&rnd()<.09)grid[i]=3;
      }
      s.capacity=level===1?1:level>=8?3:2;s.jars=s.capacity;s.since=0;
      s.waiting=s.tents.slice();s.star=level>=3?s.tents[Math.floor(rnd()*s.tents.length)]:-1;s.current=spring;s.p=pos(s.current);s.boost=0;
      s.done=false;queue=[];next=null;walk=false;refresh();
      s.relay=freshRelay();
      api.hint(level<3?'물방울 장막을 눌러 배달해요. 바위에 오면 물이 차요.':
        level<5?'물결무늬 모래는 느려요. 금별 장막은 5점 보너스!':
        '대추야자를 주우면 빨라져요. 물방울 장막에 한 동이씩 배달해요.');
    }
    function status(){
      const count=s.tents.length-s.waiting.length;
      hud(names[stage()-1]+' · '+(s.done?s.round:s.round+1)+'판','물 '+s.jars+'/'+s.capacity+'  ·  배달 '+count+'/'+s.tents.length,
        s.jars===s.capacity?'가까운 장막':'물 채우러',count/s.tents.length);
    }
    // Positive travel costs let a short clear path beat a deep-sand detour.
    function route(start,end){
      const cost=Array(s.grid.length).fill(Infinity),prev=Array(s.grid.length).fill(-1),open=new Set([start]);
      cost[start]=0;
      while(open.size){
        let u;for(const v of open)if(u===undefined||cost[v]<cost[u])u=v;
        open.delete(u);if(u===end)break;
        for(let d=0;d<4;d++){
          const v=neighbour(u,d,s.n);if(v<0||!s.grid[v])continue;
          const nd=cost[u]+(s.grid[v]===2?2:s.grid[v]===3?.67:1);
          if(nd<cost[v]){cost[v]=nd;prev[v]=u;open.add(v);}
        }
      }
      const path=[];
      if(Number.isFinite(cost[end]))for(let p=end;p!==start;p=prev[p])path.push(p);
      return path.reverse();
    }
    function choose(i){
      if(i<0||s.done)return;
      if(!s.grid[i]){notice('바위가 있어요. 밝은 길을 짚어요.',1);return;}
      // A bird can empty the last jar while the player is already standing at the spring.
      // Refilling by a zero-length walk would otherwise never call arrive().
      if(s.jars<s.capacity&&s.current===s.spring&&next===null&&
         (i===s.spring||(!s.jars&&s.waiting.includes(i))))arrive(s.spring);
      if(!s.jars&&s.waiting.includes(i)){
        const first=route(next??s.current,s.spring);
        queue=first.concat(route(s.spring,i));notice('바위에서 물을 담고 갈게요.');
        return;
      }
      queue=route(next??s.current,i);
    }
    // Store destinations, not the transient search queue. Older saves simply start with
    // no queued hand-off. A path is recomputed from the last reached square on resume.
    function freshRelay(){
      return {round:s.round,dest:null,link:null,chain:0,earned:0,stamp:-1,bonus:0};
    }
    function stopRelay(){
      const r=s.relay;r.dest=r.link=null;r.chain=0;
    }
    function dispatch(i){
      if(s.done||i<0||!s.grid[i]){choose(i);return}
      const r=s.relay;
      if(!s.waiting.includes(i)){stopRelay();choose(i);return}
      if(s.waiting.includes(r.dest)&&r.dest!==i){
        r.link=r.link===i?null:i;api.fx('good');
        notice(r.link===null?'다음 배달을 취소했어':'두 번째 장막도 골랐어!',.85);
        return
      }
      if(r.dest===i){r.link=null;notice('이 장막부터 갈게!',.68);return}
      stopRelay();r.dest=i;choose(i);
    }
    function action(){
      if(s.jars!==s.capacity){stopRelay();choose(s.spring);return;}
      const start=next??s.current;
      const sorted=s.waiting.map(i=>[i,route(start,i).length]).sort((a,b)=>a[1]-b[1]);
      if(sorted.length)dispatch(sorted[0][0]);
    }
    function arrive(i){
      const p=pos(i);s.current=i;next=null;
      if(i===s.spring&&s.jars<s.capacity){
        s.jars=s.capacity;api.fx('good');burst(p.x,p.y);notice('물이 가득 찼어요!',.9);
      }else if(s.grid[i]===3){
        s.grid[i]=1;s.boost=3.5;reward(4,p);notice('대추야자! 잠깐 더 빨라져요.',1.2);
      }else if(s.waiting.includes(i)){
        if(!s.jars){notice('가운데 바위에서 물을 채워요.');return;}
        deliver(i,p);
      }
      status();
    }
    // The falcon carries a real jar. Use exactly the same tent, minute, completion and
    // streak accounting as walking, without teleporting the explorer to the tent.
    function deliver(i,p){
        const quick=s.since<7,star=i===s.star;
        s.jars--;s.total++;s.since=0;tools.minute(1);
        s.waiting.splice(s.waiting.indexOf(i),1);
        reward((quick?18:13)+(star?5:0),p);
        const relay=s.relay;
        if(i===relay.dest){
          // A link pays only on delivery to a still-waiting tent. Replaying an
          // animation, pressing the same tent, or just reserving it never pays.
          if(relay.chain>0){
            relay.bonus=8+4*Math.min(relay.chain,4);
            relay.stamp=api.time();relay.earned+=relay.bonus;
            api.add(relay.bonus);api.fx('win');burst(p.x,p.y,22);
          }
          if(s.waiting.includes(relay.link)){
            relay.chain++;relay.dest=relay.link;relay.link=null;
            s.boost=Math.max(2.31,s.boost);
          }else stopRelay();
        }else if(i===relay.link)relay.link=null;
        if(s.waiting.includes(relay.dest))choose(relay.dest);
        if(!s.waiting.length){
          s.done=true;s.round++;queue=[];walk=false;
          notice('모든 장막에 물이 도착했어요!',1.6);reward(16,s.p,true);finish(1.35);
        }else if(star)notice('금별 장막에 도착! 5점 보너스',1.3);
        else if(!s.jars)notice('물이 비었어요. 바위로 돌아가요.',1.3);
        else notice(quick?'빠른 배달! 다음 장막을 골라요.':'한 동이 배달했어요!',1.1);
    }
    function zipTo(i){
      if(s.done||!s.jars||!s.waiting.includes(i)||s.cableRound===s.round)return false;
      stopRelay();queue=[];next=null;walk=false;
      s.cableRound=s.round;s.cables=(s.cables||0)+1;
      s.current=i;s.p=pos(i);deliver(i,s.p);status();return true;
    }
    function airDrop(i){
      if(s.done||!s.jars||!s.waiting.includes(i))return false;
      stopRelay();next=null;queue=[];walk=false;s.p=pos(s.current);
      deliver(i,pos(i));
      status();return true;
    }
    function step(dt){
      s.since+=dt;s.boost=Math.max(0,s.boost-dt);
      if(next===null){
        if(keys.size){
          const d=Array.from(keys).at(-1),v=neighbour(s.current,d,s.n);
          if(v>=0&&s.grid[v])queue=[v];
        }
        if(!queue.length){walk=false;return;}
        next=queue.shift();
      }
      const dest=pos(next);walk=true;
      if(Math.abs(s.p.x-dest.x)>1)facing=s.p.x<dest.x?1:-1;
      if(move(s.p,dest,(s.boost>0?232:148)*(s.grid[next]===2?.55:1),dt))arrive(next);
    }
    function waterDrop(x,y,scale){
      at(x,y,scale,()=>{
        ctx().beginPath();ctx().moveTo(0,-13);
        ctx().bezierCurveTo(1,-9,10,1,9,5);ctx().bezierCurveTo(8,15,-9,15,-9,5);ctx().bezierCurveTo(-10,1,-1,-9,0,-13);
        ctx().fillStyle='#188aca';ctx().fill();ctx().strokeStyle='#fffbd9';ctx().lineWidth=2.2;ctx().stroke();
        ellipse('#a6fbff',-2,2,2.7,4.3,.44);
      });
    }
    function tent(x,y,k,idx){
      const need=s.waiting.includes(idx);
      at(x,y,k,()=>{
        tools.pooled(6,12,31,13,'#713321b0');ellipse('#713b2444',1,14,24,8);
        box('#7e3b25',-18,-5,36,21,2);
        poly('#aa4928',[-18,-6,1,-10,-4,15,-18,15]);
        poly('#f5c488',[1,-10,18,-6,18,15,9,15]);
        poly('#4e302f',[-9,15,1,-9,10,15]);
        poly(need?'#b7432f':'#147c6f',[-25,-4,-13,-15,1,-21,12,-16,24,-6,18,-1,3,-5,-7,0],'#764329',1.4);
        poly('#ffdf99',[-16,-3,1,-21,-8,-1]);poly('#fff0ba',[1,-21,18,-1,10,-3]);
        line('#834122',2,-19,-4,-20,16);line('#834122',2,18,-3,19,16);
        if(need){
          waterDrop(1,-16+Math.sin(time()*4+idx)*2,.9);
          if(idx===s.star){
            const pts=[];
            for(let i=0;i<10;i++){
              const a=i*tau/10,r=i%2?5:11;
              pts.push(-14+Math.sin(a)*r,6-Math.cos(a)*r);
            }
            poly('#ffe055',pts,'#95510a',1.6);
          }
        }
        else {ellipse('#1a6e58',1,-14,10,10,0,'#e7ffb0',2);line('#fff4a5',3,-4,-14,0,-10,6,-18);}
      });
    }
    function paint(){
      const size=width/s.n,rnd=seeds(248+s.round);
      box('#ac5f34',3,8,414,411,20);
      box(grad(3,414,'#e0a358','#b96339','#a65c37'),3,3,414,411,20,'#ffedb8',3);
      for(let i=0;i<s.grid.length;i++){
        if(!s.grid[i])continue;
        const p=pos(i);
        for(let d=0;d<4;d++){
          const j=neighbour(i,d,s.n);
          if(j<0||!s.grid[j])continue;
          const q=pos(j);line('#fbe1a1',size*.78,p.x,p.y,q.x,q.y);
        }
      }
      for(let i=0;i<s.grid.length;i++){
        const {x,y}=pos(i),k=size/58;
        if(s.grid[i]&&i%s.n&&i>=s.n&&s.grid[i-1]&&s.grid[i-s.n]&&s.grid[i-s.n-1]){
          box('#fbe1a1',x-size*.67,y-size*.67,size*.34,size*.34);
        }
        if(!s.grid[i]){
          const v=(i*57+s.n)%5;
          rock(x-(v+1)*k,y+5*k,(1.08+.12*v)*k);
          rock(x+10*k,y+13*k,(.78+.07*v)*k);
          if(v===0)palm(x-7*k,y+9*k,.57*k,-.15);
          if(rnd()>.45)tuft(x-12*k,y+18*k,1.07*k,rnd()>.38);
        }else{
          ellipse('#ffeab452',x-4*k,y-5*k,size*.31,size*.26);line('#bf7f4347',1.5,x-10*k,y+9*k,x,y+8*k,x+5*k,y+6*k);line('#fff1be',1.8,x-8*k,y+7*k,x,y+6*k);
          for(let j=0;j<9;j++)ellipse(j%3?'#c18f584f':'#fff2be',x+(rnd()-.5)*size*.66,y+(rnd()-.5)*size*.62,1+rnd(),.8);
          if(s.grid[i]===2){
            ellipse('#e4ae62',x,y,size*.35,size*.31);
            for(let j=-1;j<=1;j++)line('#bb7338',2,x-11,y+j*6,x-3,y+j*6-3,x+6,y+j*6,x+10,y+j*6-2);
          }
        }
      }
      const {x,y}=pos(s.spring);
      at(x,y,size/58,()=>{
        rock(-6,-5,1.4);rock(13,0,.9);
        ellipse('#1e6b79',0,9,25,14,0,'#fff7be',2);ellipse('#24bbce',1,7,22,11);
        line('#168ab6',9,-5,-12,-6,-6,0,6);line('#b7ffff',3,-5,-12,-6,-6,0,6);
        tuft(-21,11,.8,true);
      });
    }
    function draw(){
      const size=width/s.n,scale=size/58;
      if(next!==null||queue.length){
        const path=[s.p.x,s.p.y];
        for(const i of (next===null?queue:[next,...queue])){const p=pos(i);path.push(p.x,p.y);}
        ctx().setLineDash([4,7]);line('#276a6a',4,...path);ctx().setLineDash([]);
        ellipse(null,path[path.length-2],path[path.length-1],size*.45,size*.43,0,'#fffbcc',3);
      }
      for(const i of s.tents){const {x,y}=pos(i);tent(x,y,scale,i);}
      for(let i=0;i<s.grid.length;i++)if(s.grid[i]===3){
        const {x,y}=pos(i);
        at(x,y,scale,()=>{
          ellipse('#ad4d26',-4,1,5,9,-.4,'#783823');ellipse('#d97827',5,2,6,9,.3,'#783823');
          poly('#508644',[0,-4,-10,-7,-8,-14,2,-9,8,-13,13,-10,3,-5]);sparkle(9,-6,5);
        });
      }
      if(!s.jars){const p=pos(s.spring);ellipse(null,p.x,p.y,24+Math.sin(time()*4)*2,22,0,'#fff8a3',4);}
      person(s.p.x,s.p.y,scale*.95,facing,walk,s.jars>0);
      if(s.jars)for(let i=0;i<s.jars;i++)waterDrop(s.p.x+(i-(s.jars-1)/2)*10*scale,s.p.y-33*scale,.41*scale);
      if(s.boost>0)sparkle(s.p.x-15,s.p.y-14,7);
    }
    return {help:'물방울 장막을 눌러 배달하고 가운데 바위에서 물을 채워요.',start(){
      if(!s.grid||s.done){s.round=s.round||0;s.total=s.total||0;newMap();}
      else {s.p=pos(s.current);if(stage()>=5)api.hint('대추야자를 주우면 빨라져요. 물방울 장막에 한 동이씩 배달해요.');}
      if(s.relay?.round!==s.round)s.relay=freshRelay();
      if(s.waiting.includes(s.relay.dest)&&!s.falcon?.air)choose(s.relay.dest);
      else stopRelay();
      status();
    },action,airDrop,zipTo,tap:p=>dispatch(cell(p)),routePath(){return next===null?queue.slice():[next,...queue]},key(d,repeated){
      if(repeated)return;
      const v=neighbour(next??s.current,d,s.n);
      if(v>=0&&s.grid[v]){stopRelay();queue=[v]}
    },step,paint,draw,next(){newMap();status();},advance(){notice('다음 배달은 '+names[stage()-1]+'!');status();}};
  });
})();
