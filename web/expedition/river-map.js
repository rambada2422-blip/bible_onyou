// 부두와 세 마당의 간편 지도 그림. 화면에 찍은 사람과 이름표만 같은 자리에서 선택한다.
(() => {
  'use strict';
  const cache=new Map(),painted=new WeakMap();
  const tau=Math.PI*2;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // 그림의 원점은 발밑이다. 작은 기기에서도 걷는 동안 머리·옷·소품의 곡선을 매번 그리지 않는다.
  function tile(key,paint){
    if(cache.has(key))return cache.get(key);
    const c=document.createElement('canvas');c.width=160;c.height=160;
    const g=c.getContext('2d');g.scale(2,2);g.translate(40,72);g.lineCap='round';g.lineJoin='round';
    const fill=(color,edge,width)=>{
      if(color){g.fillStyle=color;g.fill();}
      if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
    };
    const oval=(x,y,w,h,color,edge,width=1.4)=>{
      g.beginPath();g.ellipse(x,y,w,h,0,0,tau);fill(color,edge,width);
    };
    const shape=(points,color,edge,width=1.4)=>{
      g.beginPath();for(let i=0;i<points.length;i+=2)g[i?'lineTo':'moveTo'](points[i],points[i+1]);
      if(color)g.closePath();fill(color,edge,width);
    };
    const line=(points,color,width=2)=>shape(points,null,color,width);
    paint({g,oval,shape,line});cache.set(key,c);return c;
  }

  function child(i,gesture){
    return tile('kid'+i+gesture,({g,oval,shape,line})=>{
      const coat=['#128a82','#eb6344','#4056b0','#a76839','#fcf0d3','#c48343','#d5bc8b'][i];
      const shade=['#145b54','#aa3a2f','#2c3778','#70402a','#af7149','#774528','#805534'][i];
      const skin=i<3?'#ffca95':'#bd794c',skinEdge=i<3?'#9f5b37':'#6b4132';
      const hair=i===2?'#292138':'#472a21';
      const pants=['#865238','#567ba0','#debc85','#e4b475','#957353','#fbdda0','#8c6841'][i];
      const wave=gesture==='wave',low=gesture==='low';
      for(const a of [-1,1]){
        const step=gesture==='stride'?a*4:gesture==='other'?-a*4:0;
        line([a*5,-21,a*6,-11,a*7+step,-5],shade,9);
        line([a*5,-21,a*6,-11,a*7+step,-5],i===1?skin:pants,6);
        oval(a*7+step,-3,5.5,3,i===1?'#ebb342':shade,'#53392e');
      }
      g.save();if(low){g.translate(0,10);g.scale(1,.83);}
      if(i===1)oval(0,-43,17,17,hair);
      for(const a of [-1,1]){
        const hand=wave&&a===1;
        const x=hand?22:a*14,y=hand?-47:-22;
        line([a*7,-33,a*14,hand?-34:-28,x,y],shade,8);
        line([a*7,-33,a*14,hand?-34:-28,x,y],coat,5);
        oval(x,y,3.6,4,skin,skinEdge);
      }
      shape([-8,-37,7,-37,11,-18,0,-16,-11,-18],coat,shade,2);
      line([-7,-33,0,-28,7,-33],i===3?'#f5c060':'#fff1c9',3);
      if(i===1){
        line([-7,-33,6,-20],'#ffbd48',3.4);
        shape([-10,-22,-4,-24,-4,-18,-9,-18],'#ffab64',shade);
        line([10,-24,18,-38],'#e2a13a',4.6);
        line([15,-39,19,-37],'#3b8e85',3);
      }else if(i===0||i===2){
        shape([1,-29,10,-31,11,-18,2,-17],i?'#96512f':'#ffba3b','#683a25',1);
        line([3,-27,8,-28],'#ffeab2');
      }else{
        line([-9,-20,10,-20],'#72442e',3);
      }
      oval(0,-48,15,15,hair,hair);
      for(const a of [-1,1])oval(a*13,-43,3.4,4.1,skin,skinEdge,1);
      oval(0,-45,13.7,12.2,skin,skinEdge,1);
      if(i===1){
        shape([-16,-38,-16,-53,-10,-61,8,-61,15,-53,16,-36,11,-40,10,-51,6,-49,5,-53,2,-50,-11,-50,-12,-36],hair);
        line([9,-55,14,-55],'#ff8b72',3);
      }else if(i===2){
        shape([-14,-41,-14,-55,-4,-63,9,-61,15,-54,14,-43,7,-55,-4,-48,-11,-47],hair);
        line([-9,-55,0,-59],'#504762',3);
      }else if(i===0){
        shape([-14,-43,-14,-54,-6,-61,6,-65,4,-61,12,-58,15,-49,6,-49,-4,-55,-9,-50,-12,-49],hair);
        line([-8,-56,-2,-59],'#725243',2.6);
      }else if(i===3){
        shape([-16,-47,-13,-60,-3,-65,11,-61,15,-48,5,-55,-6,-55],hair);
        line([-14,-52,-2,-55,13,-52],'#e3ad52',4);
      }else{
        shape([-15,-46,-16,-55,-10,-62,3,-65,14,-60,16,-52,11,-48,5,-51,-8,-49],i===4?'#fff3cd':'#e2b875',shade,1.4);
        line([-12,-54,12,-57],shade,2);
      }
      for(const a of [-1,1]){
        if(i===0)oval(a*6,-44,5.6,5.2,'#ffdbb0','#273e46',1.9);
        oval(a*5.7,-44,1.7,2.3,'#372538');
        oval(a*5.7+.3,-45,.55,.7,'white');
      }
      if(i===0)line([-1,-45,1,-45],'#273e46');
      line([-2,-39,0,-38,3,-39],skinEdge,1.6);
      if(gesture==='nose'){
        line([-13,-25,-11,-33,-3,-41],shade,6);
        oval(-3,-41,5,3.3,skin,skinEdge);
      }
      g.restore();
    });
  }

  function box(x,y,w,h){return {x,y,w,h};}
  const overlap=(a,b,pad=0)=>a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;
  function inside(p,x,y,pad=0){return x>=p.x-pad&&x<=p.x+p.w+pad&&y>=p.y-pad&&y<=p.y+p.h+pad;}
  function stamp(g,tile,x,y,h){g.drawImage(tile,x-h*.625,y-h*1.125,h*1.25,h*1.25);}
  // 탐험대 세 친구(0 휴, 1 최온, 2 온우)는 승인된 원화를 그대로 쓴다. 단독 파일에서는 빌드가 데이터 주소로 바꾼다.
  // 전신 그림은 450×780이고 발끝이 750 줄에 닿는다. 키는 그림 속 사람의 실제 높이다.
  const approved=[
    {full:'assets/char/nile-1213/hyu-full.webp',avatar:'assets/char/nile-1213/hyu-avatar.webp',tall:690},
    {full:'assets/char/nile-1213/choeon-full.webp',avatar:'assets/char/nile-1213/choeon-avatar.webp',tall:640},
    {full:'assets/char/nile-1213/onwoo-full.webp',avatar:'assets/char/nile-1213/onwoo-avatar.webp',tall:727}
  ].map(art=>({...art,full:picture(art.full),avatar:picture(art.avatar)}));
  function picture(src){const img=new Image();img.decoding='async';img.src=src;return img;}
  const ready=img=>img.complete&&img.naturalWidth>0;
  function figure(g,x,y,i,h,gesture){
    const art=approved[i],img=art.full;
    if(!ready(img))return;
    const k=h/art.tall,low=gesture==='low'?.8:1;
    const lean=gesture==='stride'?-.035:gesture==='other'?.035:0;
    g.save();g.translate(x,y);g.rotate(lean);
    g.drawImage(img,-225*k,-750*k*low,450*k,780*k*low);
    // 손을 흔드는 동료와 냄새를 맡는 최온은 얼굴 옆의 작은 물결로 알린다.
    if(gesture==='wave'||gesture==='nose'){
      g.strokeStyle=gesture==='wave'?'#ffe59b':'#ab7757';g.lineWidth=Math.max(1,h*.035);g.lineCap='round';
      for(let n=0;n<2;n++){g.beginPath();g.arc(h*.16,-h*.76,h*(.09+n*.055),-.95,.15);g.stroke();}
    }
    g.restore();
  }
  function face(canvas,i,after){
    const img=approved[i].avatar;
    const paint=()=>{
      const g=canvas.getContext('2d'),size=Math.min(canvas.width,canvas.height),x=(canvas.width-size)/2,y=(canvas.height-size)/2;
      g.clearRect(0,0,canvas.width,canvas.height);g.save();
      g.beginPath();g.arc(x+size/2,y+size/2,size/2-1,0,tau);g.fillStyle='#f6ecd6';g.fill();g.clip();
      if(ready(img))g.drawImage(img,x,y,size,size);
      g.restore();after?.(g);
    };
    paint();
    if(!ready(img))img.addEventListener('load',paint,{once:true});
  }
  function actor(g,x,y,i,h,gesture){
    g.beginPath();g.ellipse(x,y,h*.27,h*.076,0,0,tau);g.fillStyle='#4028184d';g.fill();
    if(i<3)figure(g,x,y,i,h,gesture);else stamp(g,child(i,gesture),x,y,h);
    return box(x-h*.28,y-h,h*.56,h*1.08);
  }
  function crew(g,points,scale,t,low=false,nose=false,gear=null,locals=[]){
    const rects=[],hits=[];
    const h=Math.max(40,Math.min(76,scale)),w=h*.56;
    // 발자국이 거의 한 곳이면 뒤따르는 두 사람의 그림만 옆으로 벌린다.
    // 화면 그림의 위치는 고르기에 쓰고 실제 걷기와 거리 판정은 원래 좌표로 한다.
    const group=points.map(([x,y,moving],i)=>{
      const height=h*[1,.88,1.09][i];
      const conflict=at=>rects.some(r=>overlap(box(at-w*.5,y-height*.9,w,height*.86),r,-w*.03));
      let u=x;
      if(conflict(u)){
        for(let d=1;d<14;d++){
          const side=x>points[0][0]?1:-1;
          if(!conflict(x+side*d*w*.18)){u=x+side*d*w*.18;break;}
          if(!conflict(x-side*d*w*.18)){u=x-side*d*w*.18;break;}
        }
      }
      rects.push(box(u-w*.5,y-height*.9,w,height*.86));
      const walk=moving&&!reduce.matches;
      const phase=Math.sin(t*10+i*1.3);
      const gesture=nose&&i===1?'nose':waving(g,i)?'wave':low?'low':walk?(phase>0?'stride':'other'):'idle';
      return {u,y:y-(walk?Math.abs(phase)*h*.047:0),height,i,gesture};
    });
    for(const [point,id,i,height] of locals){
      let [x,y]=point;
      const size=Math.max(41,Math.min(85,height));
      const blocked=u=>rects.some(r=>overlap(box(u-size*.23,y-size*.94,size*.46,size*.96),r));
      // 만날 사람이 동료 뒤에 가려지면 바로 옆자리에 서서 손짓한다.
      if(blocked(x)){
        for(const offset of [1,-1,1.7,-1.7,2.2,-2.2]){
          const next=x+offset*size*.56;
          if(!blocked(next)){x=next;break;}
        }
      }
      const rect=actor(g,x,y,i,size,waving(g,id)?'wave':'idle');
      hits.push({...rect,id});
    }
    group.sort((a,b)=>a.y-b.y).forEach(({u,y,height,i,gesture})=>{
      const area=actor(g,u,y,i,height,gesture);
      if(i===0&&gear)kit(g,u+height*.21,y-height*.37,gear,t);
      hits.push({...area,member:i});
    });
    painted.set(g.canvas,hits);
    return hits;
  }
  function choose(canvas,x,y,items){
    const visible=painted.get(canvas);
    if(!visible||!items.some(item=>item.member!==undefined))return null;
    for(let i=visible.length-1;i>=0;i--){
      const rect=visible[i];
      if(!inside(rect,x,y))continue;
      const item=items.find(b=>rect.id?b.id===rect.id:b.member===rect.member);
      if(item){ping(canvas,rect.id??rect.member);return item;}
    }
    return null;
  }
  const signals=new WeakMap();
  function ping(canvas,id){
    if(canvas)signals.set(canvas,{id,at:performance.now()});
  }
  function waving(g,id){
    const signal=signals.get(g.canvas);
    return signal?.id===id&&performance.now()-signal.at<2200;
  }
  // 단서를 들은 뒤 한 방향만 알려 준다. 이동은 사용자가 직접 한다.
  function route(g,start,end,t,gear){
    if(!end)return;
    const dx=end[0]-start[0],dy=end[1]-start[1],d=Math.hypot(dx,dy);
    if(d<58)return;
    const pulse=reduce.matches?0:(t*1.6)%1;
    const signal=signals.get(g.canvas);
    const trail=signal?.id===1&&performance.now()-signal.at<7500;
    g.save();g.translate(start[0],start[1]+4);g.rotate(Math.atan2(dy,dx));
    if(trail){
      const stop=Math.min(d-14,126);
      for(let n=0;75+n*13<stop;n++){
        const x=75+n*13+(reduce.matches?0:pulse*4),y=n%2?3:-3;
        g.fillStyle='#70411a';g.beginPath();g.ellipse(x,y,4,2.4,.05,0,tau);g.fill();
        g.fillStyle='#fff1af';g.beginPath();g.ellipse(x+5,y,1.4,2.6,0,0,tau);g.fill();
      }
    }
    for(let k=0;k<3;k++){
      const at=31+(k+pulse)*14;
      if(at>d-12)break;
      g.globalAlpha=(k===2?.85-pulse*.7:k===0?.36+pulse*.48:.86);
      g.lineJoin='round';g.lineCap='round';
      g.beginPath();g.moveTo(at-5,-3.8);g.lineTo(at+1,0);g.lineTo(at-5,3.8);
      g.lineWidth=5;g.strokeStyle='#59472f';g.stroke();
      g.lineWidth=2.3;g.strokeStyle=gear?'#ffdd55':'#fff5cc';g.stroke();
    }
    g.restore();
  }
  function kit(g,x,y,id,t){
    g.save();g.translate(x,y);
    const flicker=reduce.matches?1:1+Math.sin(t*5)*.08;
    if(id==='lamp'){
      const glow=g.createRadialGradient(0,0,2,0,0,24*flicker);
      glow.addColorStop(0,'#ffea7fce');glow.addColorStop(1,'#ffbf3800');
      g.fillStyle=glow;g.fillRect(-28,-28,56,56);
      g.fillStyle='#764026';g.fillRect(-5,1,10,3);
      g.fillStyle='#ffde5b';g.beginPath();g.ellipse(1,-2,3,4.7*flicker,.17,0,tau);g.fill();
    }else{
      g.lineWidth=2.8;g.strokeStyle='#805127';g.beginPath();g.ellipse(0,0,4,3,-.24,0,tau);g.stroke();
      g.strokeStyle='#ffdf74';g.lineWidth=1.6;g.stroke();
    }
    g.restore();
  }

  function landmark(id){
    return tile(id,({g,oval,shape,line})=>{
      const dark='#795033',light='#e9b869',pale='#ffdea0';
      function jar(x,y,k){
        g.save();g.translate(x,y);g.scale(k,k);
        oval(0,-1,14,4,'#78523668');
        for(const a of [-1,1])oval(a*10,-23,5,7,null,dark,3);
        oval(0,-16,13,16,'#ae5737',dark,2);
        oval(-4,-18,7,12,'#ce7650');
        shape([-8,-34,8,-34,7,-24,-7,-24],'#ba6041',dark);
        oval(0,-34,10,4,'#6c3525',light,2.5);
        line([-11,-20,-5,-17,6,-17,11,-20],pale,2.4);
        line([-11,-15,-5,-12,6,-12,11,-15],pale,1.7);
        g.restore();
      }
      if(id==='dock'){
        for(let i=0;i<7;i++){
          const y=-56+i*9;
          shape([-21,y,22,y-1,22,y+8,-22,y+9],i%2?'#b17a4a':'#c59057',dark,1.8);
          line([-17,y+4,-5+i*3,y+3],light,1);
          for(const a of [-1,1])oval(16*a,y+4,1.6,1.6,dark);
        }
        for(const x of [-22,22])for(const y of [-52,-5]){
          line([x,y,x,y-13],dark,8);oval(x,y-13,4,2.5,light,dark);
        }
        oval(8,-17,8,5,null,pale,3);oval(8,-17,5,3,null,pale,1);
      }else if(id==='boatman'||id==='flax'||id==='pots'){
        if(id==='pots'){jar(-16,-5,1.25);jar(14,-6,1.05);jar(1,1,.86);}
        else{
          jar(0,-4,1.18);
          if(id==='flax'){
            for(let i=0;i<4;i++)oval(14,-8-i*2,12,4,null,i%2?pale:dark,2);
            line([24,-8,28,-5,22,-1],pale,2.5);
          }
        }
      }else if(id==='reed'){
        for(let i=0;i<14;i++){
          const x=i*3-21,y=-Math.sin(i*5)*8-31;
          line([x,-4,x+(i-7)*.8,y],i%2?'#637039':'#426746',2.3);
          if(i%3===0)line([x+(i-7)*.8,y,x+(i-7)*.8,y-7],'#94572c',4);
          else shape([x,-3,x-6,-22,x-1,-18],i%2?'#88a24c':'#b6a148');
        }
      }else if(id==='bank'){
        oval(0,-10,30,13,'#be894c',light,3);oval(0,-10,23,9,'#86542f');
        oval(-2,-7,17,6,'#593b24');
        line([5,-11,18,-44],dark,5);
        shape([-4,-8,-2,-21,12,-17,7,-6],'#986c4d','#533325');
        line([17,-42,13,-48,25,-44,18,-41],dark,3);
        for(let i=0;i<7;i++)oval(i*7-21,Math.sin(i*9)*2,5,3,'#d6a065');
      }else if(id==='palace'){
        for(const x of [-18,18]){
          shape([x-12,-6,x-9,-42,x+8,-42,x+12,-6],'#cd9d63',dark);
          line([x-8,-32,x+8,-32],'#497473',5);
          line([x-9,-26,x+9,-26],light,3);
        }
        shape([-8,-30,8,-30,9,-6,-9,-6],'#805437');
        shape([-13,-38,12,-38,10,-29,-10,-29],'#f0c57e',dark);
        oval(0,-34,3,3,'#a15032');
      }else if(id==='fish'){
        shape([-6,-11,-15,-16,-13,-10,-15,-4,-6,-8],'#ffdfac',dark,1);
        oval(1,-10,12,5,'#fff0d9',dark,1.5);oval(8,-10,1.4,1.4,'#4c392b');
        line([-5,-10,3,-10],'#d5a47a',1.3);
      }
    });
  }
  function harbor(g,{W,H,k,xy,t,spots,sites,cover,guard,team,angle,sign,low,nose,gear,focus}){
    const shore=xy({x:0,z:-3.45})[1];
    const speed=reduce.matches?0:t;
    g.fillStyle='#ddbc84';g.fillRect(0,0,W,H);
    const river=g.createLinearGradient(0,shore-155,0,shore);
    river.addColorStop(0,'#8d383a');river.addColorStop(1,'#ad5147');
    g.fillStyle=river;g.fillRect(0,0,W,shore);
    g.fillStyle='#f4d596';g.fillRect(0,shore,W,4);
    const anchor=xy({x:0,z:0})[0];
    function curve(x,y,width,d,color,weight){
      g.lineWidth=weight;g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+width*.4,y+d,x+width,y);g.stroke();
    }
    for(let n=0;n<42;n++){
      const x=(n*137+speed*4)%(W+60)-60;
      curve(x,shore-5-(n*37)%185,18+n%22,Math.sin(n+speed)*4,n%3?'#ffc99866':'#f6b89444',1.6);
    }
    for(let n=-16;n<=16;n++){
      const x=anchor+n*k;
      if(x< -k||x>W)continue;
      for(let m=0;m<7;m++){
        const d=Math.sin(n*11+m*17);
        curve(x+d*k*.32,shore+(m+.68+d*.3)*k,k*(.43+d*.19),2,m%2?'#f6dda6':'#cda970',1.7);
      }
    }
    const forbidden=[],targets=[];
    for(const f of spots){
      const [x,y]=xy(f);
      stamp(g,landmark('fish'),x,y+8,49);
      forbidden.push(box(x-13,y-6,26,11));
    }
    const [gx,gy]=xy(guard);
    g.save();g.translate(gx,gy);g.scale(1,.82);g.fillStyle='#b766296b';g.beginPath();g.moveTo(0,0);
    g.arc(0,0,3.4*k,Math.PI/2-guard.angle-angle,Math.PI/2-guard.angle+angle);
    g.closePath();g.fill();g.restore();
    const unit=Math.max(38,Math.min(k*1.55,64));
    const [cx,cy]=xy(cover);
    stamp(g,landmark('pots'),cx,cy+unit*.18,unit*1.34);
    forbidden.push(box(cx-unit*.56,cy-unit*.68,unit*1.12,unit*.93));
    const entries=Object.entries(sites);
    for(const [id,spot] of entries){
      const [x,y]=xy(spot);
      const h=id==='dock'?unit*1.24:unit;
      const ry=id==='dock'?.16:.22;
      const half=id==='boatman'?.27:.45;
      const rect=box(x-h*half,y-h*(id==='dock'?.84:.55),h*half*2,h*(id==='dock'?1:.8));
      if(spot===sign||waving(g,id)){
        g.beginPath();g.ellipse(x,y,h*.60,h*.36,0,0,tau);
        g.lineWidth=3;g.strokeStyle='#fff2ad';g.stroke();
      }
      stamp(g,landmark(id),x,y+h*ry,h);
      forbidden.push(rect);targets.push({...rect,id});
    }
    const [bx,by]=xy(sites.boatman);
    const locals=[[[bx-unit*.58,by],'boatman',4,unit*1.12],[[gx,gy],'guard',3,unit*1.04]];
    const start=xy(team[0]),end=sign&&xy(sign);
    if(!focus)route(g,start,end,t,gear);
    const heroes=crew(g,team.map(p=>[...xy(p),p.moving]),unit,t,low,nose,gear,locals);
    forbidden.push(...heroes);
    // 글이 닿을 자리가 없는 경우에는 지물만 남긴다. 현장 행동과 안내는 항상 같은 위치를 가리킨다.
    g.font='bold '+(W<370?12:13)+'px sans-serif';g.textBaseline='middle';g.textAlign='center';
    const margin=H<430?96:115;
    forbidden.push(box(W*.5-78,63,156,42));
    if(!focus)for(const [id,spot] of entries.sort((a,b)=>Number(b[1]===sign)-Number(a[1]===sign))){
      const [x,y]=xy(spot);
      if(x<3||x>W-3||y<52||y>H-margin*.7)continue;
      const width=Math.ceil(g.measureText(spot.name).width)+12;
      const place=targets.find(s=>s.id===id);
      const candidates=[[x,place.y-15],[x,place.y+place.h+15],[place.x+place.w+width/2+5,y],[place.x-width/2-5,y]];
      for(const [u,v] of candidates){
        const a=Math.min(W-width/2-5,Math.max(width/2+5,u));
        const rect=box(a-width/2,v-11,width,22);
        if(rect.y<62||rect.y+22>H-margin||forbidden.some(r=>overlap(rect,r,2)))continue;
        g.fillStyle=spot===sign?'#184d48':'#684328';g.beginPath();if(g.roundRect)g.roundRect(rect.x,rect.y,width,22,6);else g.rect(rect.x,rect.y,width,22);g.fill();
        g.fillStyle='#fff5d6';g.fillText(spot.name,a,v+1);
        forbidden.push(rect);targets.push({...rect,id});break;
      }
    }
    painted.set(g.canvas,targets.concat(heroes));
  }

  // 얼굴을 직접 짚기 어려운 작은 지도에서는 같은 동료를 가방에서도 고를 수 있다.
  // 별도의 해금과 보상은 없고 현장의 현재 위치와 실제 장비만 사용한다.
  function friends({canvas,dialog,dismiss,button,observe,guide,journal,gear}){
    const open=button('동료 고르기',()=>{
      const row=document.createElement('div');row.className='map-friends';
      const jobs=['곁 살피기','길 찾기','수첩 보기'];
      ['휴','최온','온우'].forEach((name,i)=>{
        const portrait=document.createElement('canvas');
        portrait.width=134;portrait.height=144;portrait.setAttribute('aria-hidden','true');
        face(portrait,i,!i&&gear?g=>kit(g,112,118,gear,0):null);
        const pick=button('',()=>{
          dismiss();ping(canvas,i);[observe,guide,journal][i]();
        });
        pick.dataset.friend=String(i);
        const label=document.createElement('strong');label.textContent=name;
        pick.append(portrait,label,jobs[i]);row.append(pick);
      });
      const note=gear==='band'?'아마끈 손목띠가 관측틀을 잡아 줘요.':gear==='lamp'?'기름 등불로 수첩을 읽을 수 있어요.':'그림 속 친구를 눌러요.';
      dialog('『탐험대 이야기』','누구와 함께할까요?',[row,note],[button('현장으로',dismiss)],dismiss);
      row.firstElementChild.focus({preventScroll:true});
    });
    open.className='map-friends-open';
    return open;
  }
  window.BO.riverMap={friends,crew,choose,harbor,route,waving,ping};
})();
