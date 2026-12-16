/* EX-00 · 애굽의 일터. 탐험대가 그린 두 장면.
 * 1280×720 좌표와 초 단위 재생 시계를 공유한다. 시간이나 크기를 바꿔도
 * 같은 손과 바구니를 볼 수 있도록 모든 무늬에 고정된 씨앗을 쓴다.
 */
(function () {
  'use strict';
  const W=1280, H=720, cut=3.4, end=8;
  const pi=Math.PI, tau=pi*2, {sin,cos}=Math;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,u)=>a+(b-a)*u;
  const approach=(t,a,b)=>ease((t-a)/(b-a));
  function random(seed) {
    return (a=0,b=1)=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return a+(b-a)*seed/4294967296;
    };
  }

  // 가깝고 먼 곳의 흙빛, 햇빛을 받은 면과 그늘을 미리 칠한다.
  function studio(canvas) {
    const paper=canvas.getContext('2d',{alpha:false});
    const res=canvas.width/W;
    let c=paper;
    const cache=new Map(), paths=new Map();
    function stock(name,w,h,paint,scale=res){
      if(cache.has(name))return cache.get(name);
      const panel=document.createElement('canvas');
      panel.width=Math.ceil(w*scale);panel.height=Math.ceil(h*scale);
      const parent=c;
      c=panel.getContext('2d');
      c.scale(panel.width/w,panel.height/h);
      c.lineCap=c.lineJoin='round';
      paint();
      c=parent;
      cache.set(name,panel);
      return panel;
    }
    function path(d){
      if(!paths.has(d))paths.set(d,new Path2D(d));
      return paths.get(d);
    }
    function paint(shape,fill,line,width=1){
      if(fill){c.fillStyle=fill;c.fill(shape);}
      if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(shape);}
    }
    const ink=(d,...args)=>paint(path(d),...args);
    function poly(points,fill,line,width){
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      if(fill){c.fillStyle=fill;c.closePath();c.fill();}
      if(line){c.strokeStyle=line;c.lineWidth=width||1;c.stroke();}
    }
    function stroke(points,color,width=1){poly(points,null,color,width);}
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function oval(x,y,w,h,fill,angle=0){
      c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
    }
    function transform(x,y,s,angle,fn){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);fn();c.restore();
    }
    function linear(x1,y1,x2,y2,...colors){
      const g=c.createLinearGradient(x1,y1,x2,y2);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    const vertical=(y1,y2,...colors)=>linear(0,y1,0,y2,...colors);
    function halo(x,y,r,...colors){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      rect(x-r,y-r,r*2,r*2,g);
    }
    function dust(x,y,w,h,alpha){
      if(alpha<=0)return;
      c.save();c.globalAlpha*=alpha;c.translate(x,y);c.scale(1,h/w);
      halo(0,0,w,'#ffde8b94','#ffab6700');
      c.restore();
    }
    function marks(seed,count,x,y,w,h,k=1){
      const r=random(seed);
      const flecks=[new Path2D(),new Path2D()];
      for(let i=0;i<count;i++){
        const u=r(x,x+w),v=r(y,y+h),s=r(.2,1.4)*k;
        const layer=flecks[i%3?0:1];
        layer.moveTo(u,v);layer.lineTo(u+r(.7,4)*s,v+r(-1,1)*s);
      }
      paint(flecks[0],null,'#32142b21',k);
      paint(flecks[1],null,'#ffeda735',k);
    }
    function palm(x,y,s,angle=0){
      const tree=stock('palm',224,228,()=>{
        c.translate(108,220);
        ink('M-6 0Q-11 -73 1 -154L8 -154Q0 -65 8 0Z','#654641');
        ink('M1 -151 Q-10 -55 -5 -1L-1 -3Q-6 -64 5 -148Z','#c7814c');
        for(let j=0;j<22;j++)stroke([-5-2*sin(j*.25),-j*6.8,4,-j*6.8+3],'#311c257d',2.1);
        const r=random(449);
        for(let j=0;j<19;j++){
          const direction=(j%2?-1:1)*r(.26,1);
          c.save();c.translate(4,-145);c.scale(direction,1);c.rotate(r(-.4,.55));
          const length=r(49,86),lift=r(30,130);
          const leaf=j<9?'#304a40':j<15?'#596134':'#8e863a';
          for(let n=1;n<=31;n++){
            const t=n/31,dx=t*length,dy=-lift*t*(1-t)+14*t*t,K=sin(pi*t);
            stroke([dx,dy,dx+K*8,dy+K*r(10,25)],leaf,1.5);
            if(!(n%3))stroke([dx+1,dy,dx+K*8+2,dy+K*r(8,17)],'#f3cd7299',.8);
          }
          c.restore();
        }
      },Math.min(1,res*1.45));
      transform(x,y,s,angle,()=>c.drawImage(tree,-108,-220,224,228));
    }
    function clayWall(x,y,w,h,tilt,face,rows,seed){
      c.save();c.translate(x,y);c.transform(w,tilt,0,h,0,0);
      rect(0,0,1,1,face?'#784737':'#51333a');
      const r=random(seed), dh=1/rows, dw=dh*h/w*1.86;
      for(let j=0;j<rows;j++){
        const bottom=(j+1)*dh,top=j*dh;
        for(let i=j%2?-.58*dw:0;i<1;i+=dw){
          const a=Math.max(i,0),b=Math.min(1,i+dw),t=top+dh*r(-.04,.05),m=dh*.1;
          if(b-a<.005)continue;
          const red=Math.floor((face?175:118)+r(-13,13));
          const brick='rgb('+red+','+Math.floor(red*.605)+','+Math.floor(red*(face ? .31 : .50))+')';
          poly([a,t+m,a+dw*.05,t,b-dw*.05,t,b,t+m,b,bottom-m,b-dw*.05,bottom,a+dw*.07,bottom,a,bottom-m],brick);
          poly([a,t+m,a+dw*.05,t,b,t,b,t+.04*dh,a+.04*dw,t+m,a+.03*dw,bottom-m],face?'#ffd4849f':'#d58b5484');
          poly([b-dw*.07,bottom-dh*.12,b,t+m,b,bottom,a+.08*dw,bottom],face?'#5f30215d':'#3b202e69');
          for(let k=0;k<8;k++)rect(r(a,b),r(t,bottom),dw*r(.02,.08),dh*.05,k%3?'#361c211f':'#ffdc955e');
        }
      }
      rect(0,0,1,1,vertical(0,1,face?'#ffcf8952':'#91738432','#371d3344'));
      c.restore();
    }
    function desert(){
      const r=random(96);
      rect(0,0,W,H,vertical(0,420,'#4587c6','#98c4e6','#ffe9bf','#ffcd8c'));
      for(let j=0;j<30;j++){
        const x=r(0,700),y=r(2,230);
        for(let n=0;n<6;n++)oval(x+r(-60,60),y+r(-6,8),r(10,110),r(2,8),'#fff9eb15',-.16);
      }
      halo(149,88,340,'#fff2af65','#ffd88c00');
      poly([0,265,50,238,91,244,133,219,170,228,202,216,281,247,440,227,580,261,580,307,0,307],'#bca79e');
      rect(0,262,570,82,'#c49873');rect(0,294,550,20,'#70a4b4');
      for(let i=0;i<100;i++){
        const x=r(0,550);
        oval(x,282+r(-9,8),r(6,22),r(3,15),'#706d4b');
        rect(x,r(294,314),r(2,23),1,'#fff4c891');
      }
      for(let i=0;i<18;i++)palm(r(12,480),r(279,290),r(.09,.32),r(-.18,.16));
      rect(0,200,555,150,vertical(200,360,'#fff2d100','#ffe7b766','#e6a566a3'));
      for(let i=0;i<10;i++)clayWall(i*50,320+r(-8,20),66,90,r(-5,4),true,13,26+i);
      palm(80,372,1.3,-.14);palm(124,350,.97,.08);
      palm(336,338,.73,-.02);palm(312,350,.53,-.21);
      clayWall(187,278,154,151,-12,true,16,214);clayWall(341,266,123,156,8,false,15,344);
      rect(211,328,28,48,'#482532');rect(308,284,10,20,'#523433');
      rect(0,255,570,184,vertical(260,447,'#ffe8bc00','#ffd68b61'));
      rect(0,390,W,330,vertical(390,720,'#be7644','#ffc47c','#d8884f','#a04d2b'));
      for(let i=0;i<2250;i++){
        const x=r(0,W),y=r(395,720),s=(y-270)/300;
        oval(x,y,r(1,21)*s,r(.4,1.6)*s,i%3?'#78392922':'#fff19d54',r(-.1,.07));
      }
      marks(270,1800,0,413,1280,307,1.3);
      clayWall(407,154,459,345,-113,false,15,26);
      clayWall(866,41,440,336,69,true,15,29);
      for(let j=0;j<5;j++){
        clayWall(407+j*99,132-j*24.4,54,24,-13.3,false,1,220+j);
        clayWall(866+j*94,20+j*14.7,54,24,8,true,1,159+j);
      }
      poly([407,382,860,346,867,377,693,433,371,477,230,432],'#4a283941');
      // 사다리 대신 넓은 나무 운반길. 판자의 끝과 지지대는 따로 그린다.
      function pole(x,y,x2,y2,w){
        stroke([x+6,y+3,x2+6,y2+3],'#47232b7a',w+5);
        stroke([x,y,x2,y2],'#633318',w);
        stroke([x-w*.24,y,x2-w*.24,y2],'#b47342',w*.45);
        stroke([x-w*.36,y,x2-w*.36,y2],'#f0b166',w*.14);
        for(let i=0;i<4;i++)stroke([x-w*.56,y+i*4,x+w*.6,y+i*4-4],i%2?'#6d4027':'#d99e59',3);
      }
      for(let j=0;j<4;j++)pole(880+j*111,241+j*5,880+j*110,449,15);
      for(let j=0;j<3;j++)pole(880+j*111,420,986+j*111,252,9);
      pole(815,236,1290,252,20);
      poly([1030,488,1206,262,1280,263,1280,357,1162,489],'#5f392f');
      for(let j=0;j<21;j++){
        const t=j/21, x=1205-174*t,y=258+226*t,l=94+46*t;
        poly([x,y,x+l,y+7,x+l-8,y+18,x-9,y+10],j%2?'#cd824b':'#b86935');
        stroke([x-8,y+9,x+l-9,y+17],'#ffcf7f',2.5);
      }
      pole(1137,477,1137,534,13);
      marks(33,1750,401,160,853,211);
      dust(633,410,540,180,.54);
      for(let j=0;j<3;j++)clayWall(640+j*67,438-j*15,67,46+j*13,3,true,3+j,90+j);
      for(let i=0;i<30;i++)straw(r(0,1280),r(480,710),r(4,37),r(-.5,.5),r(1,3));
    }
    function straw(x,y,length,angle,w=2){
      const dx=cos(angle)*length,dy=sin(angle)*length;
      const points=[x,y,x+dx*.5,y+dy*.53-w*1.4,x+dx,y+dy];
      stroke(points,'#683312b5',w*1.4);
      stroke(points,'#e7a344',w);
      stroke([x,y-w*.45,x+dx*.5,y+dy*.53-w*1.85],'#fff1a0',w*.43);
    }
    function bundle(x,y,s,angle,seed){
      transform(x,y,s,angle,()=>{
        const r=random(seed);
        oval(3,44,187,56,'#54241955');
        oval(0,0,161,49,'#9b5125');
        for(let j=0;j<225;j++){
          const v=r(-35,45),K=1-Math.abs(v/60);
          straw(r(-207,-122),v,140+K*r(80,233),r(-.1,.12),r(1.6,5));
        }
        for(let j=0;j<12;j++)stroke([44+j,-45,52+j,-17,55+j,12,42+j,52],j%3?'#87502c':'#ffdb83',2);
        for(let j=0;j<35;j++)straw(r(-211,-178),r(-38,46),r(40,96),r(-.35,.4),r(1,3));
      });
    }
    function wicker(back){
      const edge='M-125 0 Q-122 90 -84 124 Q0 166 84 124 Q122 90 125 0 Q0 45 -125 0Z';
      if(back){
        oval(0,0,126,40,'#4a2217');
        for(let i=0;i<11;i++)oval(0,0,131-i,43-i,i%3?'#a85c27':'#ffca68');
        oval(0,0,120,33,vertical(-28,32,'#4b2116','#8f5126'));
        return;
      }
      c.save();c.clip(path(edge));
      ink(edge,linear(-120,42,119,25,'#703514','#e6a04b','#bf6d2b','#572316'));
      for(let j=0;j<17;j++){
        for(let i=-11;i<12;i++){
          const x=i*12+(j%2)*6, y=j*8+21-x*x*.0014;
          const a=x*(1-j*.015);
          stroke([a-5,y-3,a+1,y-5,a+6,y-3],'#5627159d',4);
          stroke([a-5,y+2,a,y,a+6,y+1],i%3?'#804418':'#623315',2.7);
          stroke([a-4,y+2,a-1,y+2,a+5,y+3],'#ffe19477',2.5);
        }
      }
      rect(-125,0,250,160,vertical(10,155,'#ffbf5b44','#6c341200','#371425ba'));
      c.restore();
      for(let j=0;j<2;j++)for(let i=-25;i<=25;i++){
        const x=5*i,y=35-x*x*.0021+5*j;
        stroke([x-5,y+3,x+2,y-2],'#733715',7);
        stroke([x-4,y+1,x+1,y-3],'#e5a752',4);
        stroke([x-5,y,x,y-3],'#ffdf8a',1.5);
      }
    }
    function head(man,scarf,band){
      // 옆모습. 이마와 코, 눈썹뼈, 턱의 밝기는 옷감과 분리한다.
      ink('M-16 -9Q-10 -22 9 -18L18 -7L16 1L21 8L16 9L15 15Q15 22 10 22L-2 20L-6 25L-12 17L-13 6Z',
        linear(-9,-9,20,8,'#683621','#ae5425','#dc8042','#7f371d'),'#562317',.8);
      ink('M3 -11L16 -9L17 -5L13 -3L3 -4Z M-3 6L8 0L14 2L10 7Z','#f7af68ab');
      ink('M6 2Q10 -2 15 -1L12 2L9 2Z','#763419');
      ink('M7 .5L13 -.5L11 1.2Z','#ffe6b8');
      oval(11,0,1.1,1.4,'#2f1718');
      ink('M4 -4Q10 -5 15 -2L10 -2L6 -2Z','#3d2322');
      ink('M15 1L20 8L15 7Z','#ec9853');
      stroke([13,8,16,9,17,8],'#622417',.9);stroke([16,11,11,11.5],'#52201e',.86);
      const hair='#342025',light='#664237';
      ink('M-20 6Q-29 -16 -14 -21Q3 -31 16 -17L19 -9L11 -10Q9 -8 3 -9L-4 -3L-5 6L-10 8L-14 13L-22 11Z',hair);
      if(man)ink('M-7 0Q-4 12 3 11L10 9L16 10L16 12L10 12L10 14L16 14Q18 21 10 27Q-6 23 -8 10Z',hair);
      const r=random(man?9:17);
      for(let i=0;i<56;i++){
        const a=r(-3.71,-.36),dist=r(.65,.97);
        const x=cos(a)*dist*21,y=-3+sin(a)*dist*18;
        oval(x,y,r(1.8,4),r(1,4),hair);
        stroke([x-2,y,x-1,y-1.7,x+.6,y-2],light,.73);
      }
      if(man)for(let i=0;i<19;i++){
        const x=r(-5,14),y=20+x*.24+r(-5,2);
        oval(x,y,r(1,2),r(2,4),hair);
        stroke([x-1,y,x,y+2],'#7e4933',.6);
      }
      oval(-10,4,4.5,6,'#a45329',-.6);
      ink('M-13 3Q-11 -2 -7 4Q-12 2 -9 8Z','#633222');
      ink('M-15 5Q-17 -2 -11 -1',null,'#e09359',1.5);
      if(band){
        ink('M-22 -3 Q-5 -18 18 -12L18 -9Q-5 -13 -21 4Z',band);
        ink('M-25 1Q-3 -12 17 -11',null,'#dfba7d',.7);
        ink('M-20 -1L-24 8L-34 13L-28 16L-16 3Z',band);
      }else if(scarf){
        ink('M-22 7Q-40 2 -39 15L-27 10Q-25 20 -37 27L-29 28L-16 13Z','#98704a');
        ink('M-22 8Q-32 -17 -3 -24Q13 -24 19 -13L17 -8Q-1 -11 -19 9Z',
          linear(-22,6,4,-22,'#8a5734','#ddb06d','#ffe1a6'),'#814324',.8);
        ink('M-25 0 Q-14 -18 15 -15 Q-9 -14 -21 2 M-24 -9Q-12 -19 4 -22L-6 -22Z','#995737');
        ink('M-17 5Q-2 -13 17 -11',null,'#ffe1a0',1.6);
      }
    }

    // 팔·다리의 끝을 짐과 바닥에 고정한 상태로 중간 관절을 푼다.
    function joint(x,y,X,Y,size,side){
      const dx=X-x,dy=Y-y;
      const d=Math.max(.001,Math.hypot(dx,dy));
      const length=side*Math.sqrt(Math.max(0,size*size-d*d*.25))/d;
      return [(x+X)*.5-dy*length,(y+Y)*.5+dx*length];
    }
    function muscle(x,y,u,v,a,b,far=false){
      const angle=Math.atan2(v-y,u-x),length=Math.hypot(u-x,v-y);
      transform(x,y,1,angle,()=>{
        const g=far?vertical(-a,a,'#532523','#944621','#6c311d'):
          vertical(-a,a,'#72311c','#c66b32','#df8545','#a15025','#59251c');
        c.beginPath();c.moveTo(0,-a);
        c.quadraticCurveTo(length*.59,-a-.8,length,-b);
        c.arc(length,0,b,-pi*.5,pi*.5);
        c.quadraticCurveTo(length*.4,a+1,0,a);
        c.arc(0,0,a,pi*.5,pi*1.5);
        c.fillStyle=g;c.fill();
        if(!far){
          stroke([length*.06,a*.37,length*.48,a*.56,length*.78,b*.38],'#ffa66480',.92);
          stroke([length*.18,-a*.36,length*.42,-a*.56,length*.64,-a*.4],'#7a311863',1.2);
        }
      });
    }
    function limbs(origin,pivot,tip,far,leg=false){
      muscle(...origin,...pivot,leg?11:9,leg?8:6,far);
      muscle(...pivot,...tip,leg?8:6.4,leg?5:4.8,far);
    }
    function heel(x,y,far){
      transform(x,y,1,0,()=>{
        ink('M-5 -3L5 -3L9 1L21 4Q25 6 20 8L-4 8Q-9 6 -5 -3Z',far?'#622c1b':'#ac5529');
        ink('M-5 6Q9 4 21 7L17 9H-4Z','#472221');
        stroke([7,1,5,6],'#683319',2.5);
      });
    }
    function rope(x,y,X,Y,w){
      const length=Math.hypot(X-x,Y-y),angle=Math.atan2(Y-y,X-x);
      transform(x,y,1,angle,()=>{
        stroke([0,0,length,0],'#613216',w+2);
        stroke([0,0,length,0],'#cca25d',w);
        for(let j=0;j<length;j+=w*.63){
          stroke([j,-w*.36,j+w*.56,w*.35],'#7d441d',w*.25);
          stroke([j+w*.16,-w*.37,j+w*.72,w*.33],'#f8d68c',w*.2);
        }
      });
    }
    const clothes=[
      ['#714a34','#b28854','#edc884','#fff1bb'],
      ['#354337','#687054','#9c9b62','#d8c784'],
      ['#4c3041','#794142','#bb6651','#ffa67a'],
      ['#624339','#a56d43','#d39158','#f1c17f'],
      ['#434050','#76696a','#9e8981','#e0bda0']
    ];
    function worker(stride,lead,task='pair',bend=0,style=lead?1:0){
      const wave=sin(stride), side=lead?1:-1;
      const sx=(lead?20:11)+2*wave+17*bend, sy=(lead?-65:-71)+12*bend;
      const laying=task==='lay', paired=task==='pair';
      const fist=paired?[sx+(lead?12:22),sy+(lead?19:12)]:laying?[sx+28,sy+24+34*bend]:
        task==='straw'?[sx-43,sy-18]:[sx-33,sy-3];
      for(let leg=0;leg<2;leg++){
        const phase=stride+pi*leg;
        const foot=laying?[leg?16:-16,98]:[24*cos(phase),98-Math.max(0,-sin(phase))*17];
        const hip=[leg?-9:8,2];
        limbs(hip,joint(...hip,...foot,54,-1),foot,!leg,true);
        heel(...foot,!leg);
      }
      const cloth=clothes[style];
      const shade=linear(-24,0,24,-10,cloth[0],cloth[2],cloth[1],cloth[3]);
      const reach=laying?[fist[0]+18,fist[1]-3]:lead?[sx+24+11*wave,sy+65]:[sx+20,sy+54];
      limbs([sx+10,sy],joint(sx+10,sy,...reach,33,-1),reach,true);
      transform(...reach,1,.19-.3*wave,()=>{
        ink('M-4 -2 Q-7 6 -5 10L-3 7L-2 16Q5 18 5 6L4 -4Z','#8c3c20','#693021',1);
        stroke([2,5,2,14],'#5c291d');
      });
      transform(0,0,1,Math.atan2(sx,-sy),()=>{
        ink('M-14 -51Q-13 -76 7 -76Q37 -65 23 -34L21 4L-24 3L-17 -24Z',shade,'#734424',.9);
        ink('M-17 -42Q15 -44 9 -73Q2 -36 -17 -34L-5 -37L-18 -25L20 -38L-21 -15L7 -18L-20 -7L-21 -30Z','#552d2582');
        ink('M23 -55Q21 -30 -14 -19L14 -32L5 -23L21 -31Z',cloth[3]);
        c.transform(1,0,-wave*.11,1,0,0);
        ink('M-19 -3L21 -6Q26 14 37 42L21 43L17 50L10 46Q-7 48 -21 39L-34 42L-28 20Z',shade);
        ink('M-20 0L14 -5Q-9 -1 -34 42M-9 44L-1 12L5 4L1 30L9 17L6 45Z M23 42L15 9L22 15Z',cloth[0]+'aa');
        ink('M-23 27L-9 9L-3 8L-22 33Z M11 9L21 36L14 28Z',cloth[3]);
        ink('M-23 -7Q3 1 23 -11L21 -3Q1 10 -26 -1Z','#7a3420');
        ink('M-20 -6Q1 3 20 -9',null,'#b96031',2.2);
        ink('M-22 -4L-27 20L-36 27L-29 4Z','#913822');
      });
      const hx=sx+(lead?12:15),hy=sy-28+2*sin(2*stride+.5);
      muscle(sx+5,sy+4,hx-6,hy+14,11,9,true);
      const face=stock('profile'+style,68,64,()=>{
        c.translate(42,31);
        head(!lead,style!==4,style===1?'#973c24':style===3?'#46534c':null);
      },Math.max(1.7,res*2.4));
      transform(hx,hy,lead ? .98 : 1.05,(lead ? .28 : .1)+wave*.055+bend*.17,()=>c.drawImage(face,-42,-31,68,64));
      const grip=fist;
      if(paired){
        rope(sx-16,sy+4,sx+3,sy-8,5);
        rope(sx+3,sy-8,grip[0]+5,grip[1]+6,5);
      }else if(laying)brick(fist[0]+9,fist[1]-5,-.08,.62);
      else rope(fist[0]-3,fist[1]-4,sx+3,sy-8,6);
      const shoulder=[sx-4,sy+5];
      limbs(shoulder,joint(...shoulder,...grip,lead?30:33,paired||laying?1:-1),grip,false);
      if(lead){
        transform(...shoulder,1,.62,()=>{
          ink('M-10 2Q-9 -11 2 -11Q10 -10 11 -1L13 10L-9 14Z',linear(-9,0,11,0,cloth[0],cloth[2],cloth[1]));
          ink('M-7 14Q5 9 13 9',null,cloth[3],2);
          ink('M0 -10L-2 4L-6 9L-5 -3Z',cloth[0]);
        });
      }
      transform(...grip,1,-.38+side*.06,()=>{
        oval(0,0,7,9,'#ad5229');
        for(let k=0;k<4;k++){
          oval(3,-6+k*3.65,5.2,2.55,'#69311c',-.2);
          oval(3,-7+k*3.65,5.2,2.05,'#e18b4d',-.2);
        }
        stroke([-4,2,-1,-6,5,-8],'#f4a560',3);
      });
    }

    function basket(x,y,s,angle,which){
      transform(x,y,s,angle,()=>{
        const layer=stock('basket'+which,270,205,()=>{
          c.translate(135,46);
          wicker(which==='back');
        },Math.max(1,res*1.85));
        c.drawImage(layer,-135,-46,270,205);
      });
    }
    function brick(x,y,angle,s=1){
      transform(x,y,s,angle,()=>{
        ink('M-32 -10L-24 -19L31 -18L41 -13L33 12L-29 12L-34 8Z','#9d4d29','#5d291d',1.2);
        ink('M-32 -10L-24 -19L31 -18L41 -13L31 -8Z','#dc8c46');
        ink('M31 -8L41 -13L38 6L31 12Z','#6e301e');
        ink('M-31 -9L31 -7',null,'#ffc079',1.5);
        marks(45,32,-30,-9,58,17,.74);
      });
    }
    function loadedBasket(x,y,s,angle){
      const full=stock('full',270,260,()=>{
        c.translate(135,101);
        basket(0,0,1,0,'back');
        for(let j=0;j<3;j++)for(let i=0;i<3;i++)
          brick((i-1)*70+j%2*8,-1-j*27,(i===1?-.02:.04)*(j%2?1:-1),1.05);
        basket(0,0,1,0,'rim');
      },Math.max(1,res*1.2));
      transform(x,y,s,angle,()=>c.drawImage(full,-135,-101,270,260));
    }
    function farWorker(x,y,s,phase,style,bend=0,task='basket'){
      oval(x,y+s*106,58*s,7*s,'#55293655');
      const standing=task==='lay';
      const bob=standing?0:3*Math.abs(cos(phase));
      transform(x,y+s*bob,s,0,()=>{
        const lead=style%2!==0;
        c.scale(style===3 ? 1.2 : style===4 ? .86 : 1,1);
        if(standing)c.scale(style%2?1:-1,1);
        const sx=(lead?20:11)+2*sin(phase)+17*bend;
        const sy=(lead?-65:-71)+12*bend;
        if(task==='basket'){
          loadedBasket(sx-40,sy-34,.25,.065*sin(phase));
        }
        if(task==='straw'){
          const sheaf=stock('bundle',440,200,()=>{
            c.translate(223,99);bundle(0,0,1,0,78);
          });
          transform(sx-85,sy-39,.44,.16+.035*sin(phase),()=>c.drawImage(sheaf,-224,-99,440,200));
        }
        worker(phase,lead,task,bend,style);
      });
    }
    function caravan(t){
      const stage=stock('desert',W,H,desert);
      c.drawImage(stage,0,0,W,H);
      const step=t*4.2;
      farWorker(483,110,.245,1.37,1,.47+.28*sin(t*2),'lay');
      farWorker(754,45,.244,2.1,2,.25+.36*sin(1+t*2.3),'lay');
      farWorker(1032,43,.23,.3,3,.38+.44*sin(.5+t*2.6),'lay');
      farWorker(903,186,.42,3.7,0,.33+.37*sin(t*2),'lay');
      farWorker(1030,191,.41,.9,3,.31+.35*sin(t*2.6+pi),'lay');
      farWorker(51+t*16,398,.32,step+1,2);
      farWorker(117+t*17,394,.3,step,1,.25,'straw');
      farWorker(734+t*31,464,.74,t*3.9+.8,0,.26);
      farWorker(898+t*29,430,.59,t*4.5-.5,3,.11);
      for(let i=0;i<2;i++){
        const a=i*.5+.055+t*.113;
        farWorker(1080+158*a,425-207*a,.58-.15*a,t*(3.6+i)+i*2.3,4-i,.43+i*.15);
      }
      dust(662,488,370,102,.26);
      // 공터의 일꾼이 짚을 지고 지나간다.
      const farX=388+27*t,farY=407+2*sin(step*2);
      farWorker(farX,farY,.54,step+.35,2,.2,'straw');

      const heelPhase=t*4.32-1.05;
      const x=242+t*51;
      const origin=x+9*sin(heelPhase-.73), y=491+7*cos(heelPhase*2-.5)+t*3;
      const angle=.025*sin(heelPhase+.43);
      const left=x-151,right=x+184;
      const leftY=568+6*sin(heelPhase*2),rightY=575+5*sin(heelPhase*2+1.97);
      oval(origin,712,407,32,'#6a321c58');
      transform(right,rightY,2.15,0,()=>worker(heelPhase+.98,true));
      const shoulderX=right+2.15*(4+2*sin(heelPhase+.98));
      loadedBasket(origin,y,.96,angle);
      rope(origin+95,y+31,shoulderX,rightY-130,12);
      transform(left,leftY,2.3,0,()=>worker(heelPhase,false));
      rope(origin-92,y+34,left+82+4*sin(heelPhase),leftY-128,13);
      const strawLayer=stock('front',W+36,H,()=>{
        bundle(1181,499,1.05,-.1,177);
        bundle(1195,616,1.34,.07,198);
        bundle(1314,566,.95,-.2,200);
        const r=random(68);
        for(let j=0;j<42;j++)straw(r(775,1270),r(552,711),r(30,102),r(-.76,.43),r(1.2,3.2));
        for(let j=0;j<29;j++){
          const u=r(-38,85);
          poly([u,740,u+r(-73,68),r(576,699),u+15,738],j%2?'#574721':'#9a7427');
        }
      });
      c.drawImage(strawLayer,-7*t,0,W+36,H);
      return [origin,y+43];
    }

    function clod(seed){
      return stock('earth'+seed,266,184,()=>{
        const r=random(seed);
        c.translate(133,92);
        const shape=new Path2D();
        for(let j=0;j<78;j++){
          const a=j*tau/78,s=r(.94,1.055);
          const x=Math.sign(cos(a))*Math.abs(cos(a))**.72*113*s;
          const y=Math.sign(sin(a))*Math.abs(sin(a))**.74*67*s+6*sin(a*4+seed);
          shape.lineTo(x,y);
        }
        shape.closePath();
        paint(shape,linear(35,-77,76,70,'#dc8c43','#aa5932','#8f4527','#56291e','#40201b'));
        c.save();c.clip(shape);
        // 켜진 흙살과 빗겨 나간 자국 위에 짚 섬유를 묻는다.
        for(let j=0;j<28;j++){
          const x=r(-145,98),y=r(-62,43);
          transform(x,y,r(.56,1.42),r(-.32,.21),()=>{
            ink('M0 2Q13 -15 30 -13Q46 -14 66 -23Q52 -10 39 -10Q23 -7 0 2Z','#fca65b45');
            ink('M-2 5Q23 -7 46 -8Q77 -13 82 -25Q76 -6 43 -4Q9 0 -2 5Z','#53211a44');
          });
        }
        for(let j=0;j<196;j++){
          const x=r(-116,114),y=r(-74,70),s=r(.2,1.22);
          const w=s*r(2,14),h=s*r(1,7);
          poly([x-w,y+1,x-w*.7,y-h,x,y-h,x+w,y-h*.44,x+w*.65,y,x,y+h*.2],'#e4794727');
          stroke([x-w*.75,y-h,x-w*.22,y-h*.96,x+w*.41,y-h*.75],'#ffd07769',s*1.53);
          stroke([x-w,y,x+w*.21,y+2,x+w*.6,y+.66],'#421b1569',s*1.83);
        }
        marks(seed,476,-119,-71,238,142,1.46);
        c.restore();
        for(let j=0;j<35;j++){
          const x=r(-110,102),y=r(-56,52),angle=r(-2.2,2.2);
          straw(x,y,r(3,19),angle,r(.66,2));
        }
      },Math.max(1,res));
    }
    function lump(x,y,w,h,angle,seed=80){
      transform(x,y,1,angle,()=>c.drawImage(clod(seed),-w,-h,w*2,h*2));
    }
    const basketX=365;
    function mixingTable(){
      const r=random(890);
      rect(0,0,W,H,linear(1100,0,800,H,'#9a5831','#d78745','#f1b773','#ce8746'));
      for(let i=0;i<485;i++){
        const x=r(0,W),y=r(0,H),w=r(3,49);
        oval(x,y,w,r(2,5),i%3?'#883d2723':'#fff19c36',r(-.21,.15));
      }
      marks(117,3300,0,0,W,H,2);
      // 길 너머 말림터. 바구니 앞전은 손과 흙이 움직인 뒤에 그린다.
      for(let i=0;i<4;i++)for(let j=0;j<2;j++){
        const x=90+252*i-72*j,y=24+87*j-26*i;
        oval(x+38,y+31,148,58,'#49212457');
        brick(x,y,-.09,3.18);
        marks(26+i*31+j*39,133,x-91,y-40,174,63,2.1);
      }
      for(let j=0;j<76;j++)straw(r(-120,W),r(168,H),r(12,89),r(-1,1),r(1.1,3));
      for(let j=0;j<3;j++)bundle(1268,166+j*144,1.31,.34-j*.11,16+j);
      // 바구니와 짚 섞인 반죽 더미가 바닥에 드리우는 그늘.
      oval(383,633,259,79,'#622e208c',-.075);
      oval(273,655,220,55,'#5c2a205b',-.095);
      oval(791,510,273,85,'#70382463');
      for(let j=0;j<19;j++){
        const x=r(615,975),y=r(381,559);
        lump(x,y,r(38,97),r(31,74),r(-.44,.44),80+j%3);
      }
      lump(825,431,256,125,-.2,81);
      for(let i=0;i<79;i++){
        const x=r(559,1021),y=r(372,601);
        if(y<501&&x>615&&x<978)continue;
        oval(x,y+3,r(1,9),r(1,5),'#6c3723a6');
        oval(x,y,r(1,7),r(1,6),'#8c4b2a');
      }
      bundle(1253,591,1.21,-.52,76);
      bundle(1145,730,1.24,-.32,100);
      for(let j=0;j<77;j++)straw(r(613,1300),r(539,740),r(12,70),r(-1.4,.25),r(1.5,3.7));
      basket(basketX,427,1.69,-.035,'back');
      lump(basketX-90,424,89,57,.25);
      lump(basketX+39,425,132,56,0);
      rect(0,0,W,H,vertical(0,265,'#1c1b2987','#35213600'));
    }

    function arm(x,y,u,v,side) {
      const len=Math.hypot(u-x,v-y);
      transform(x,y,1,Math.atan2(v-y,u-x),()=>{
        const w=68;
        c.beginPath();
        c.moveTo(0,-w);c.bezierCurveTo(.44*len,-w-15,.61*len,-55,len,-40);
        c.arc(len,0,40,-pi/2,pi/2);c.bezierCurveTo(len*.7,50,len*.3,99,0,w);
        c.closePath();
        c.fillStyle=vertical(-w,w,...(side>0?
          ['#51251e','#834021','#ba6630','#d98b46','#ecaa59','#99502b']:
          ['#783a23','#e8a061','#c77b3c','#ae5b2c','#823b20','#562418']));
        c.fill();
        const r=random(416);
        c.save();c.clip();
        for(let k=0;k<107;k++){
          const a=r(.12,.98)*len,b=r(-58,60);
          stroke([a,b,a+r(1,8),b+r(-3,4)],k%4?'#58241127':'#f9cd8570',r(.5,1.7));
        }
        for(let k=0;k<4;k++){
          const b=side*(k*8-23);
          stroke([len*r(.21,.43),b-19,len*.72,b-7,len-2,b],k%2?'#81321933':'#ffc26b2e',r(1,4));
        }
        c.restore();
      });
    }
    function phalanx(x,y,u,v,w,q,shadow){
      const a=Math.atan2(v-y,u-x),length=Math.hypot(u-x,v-y);
      transform(x,y,1,a,()=>{
        c.beginPath();c.moveTo(0,-w);
        c.quadraticCurveTo(length*.53,-w*.94,length,-q);c.arc(length,0,q,-pi/2,pi/2);
        c.lineTo(0,w);c.arc(0,0,w,pi/2,pi*1.5);
        c.fillStyle=shadow?'#592816':vertical(-w,w,'#853a20','#d77835','#e48d47','#ac592a','#6c2f19');
        c.fill();
        if(!shadow){
          stroke([0,w*.72,length*.56,w*.69,length,q*.72],'#57211869',1.3);
          stroke([length*.11,-w*.25,length*.63,-w*.31],'#ffcc8359',1.65);
          stroke([length-1,-q*.5,length-3,q*.11,length,q*.54],'#82391c56',1.7);
        }
      });
    }
    function nail(x,y,angle,s){
      transform(x,y,s,angle,()=>{
        ink('M-4 -7 Q-6 1 -3 6L7 6Q12 0 7 -6Z','#cb7e50','#733219',.84);
        ink('M-3 -5L7 -5L9 -2Q6 -4 -3 -2Z','#f2b571');
        ink('M6 -6L8 -6L9 5L5 5Q8 1 6 -6Z','#783a1b');
      });
    }
    function fingers(closed,side,stained){
      // 주먹을 하나로 돌리지 않고 손가락마다 마디의 굽힘과 힘을 따로 준다.
      for(let i=0;i<4;i++){
        let x=-39+23*i, y=35+7*sin(i*.8);
        const length=[65,82,92,83][i],w=[9,11,11.6,10][i];
        const base=1.58-i*.078-closed*.48;
        for(let j=0;j<3;j++){
          const a=base-closed*j*.68-.09*j+(i===0 ? .23 : 0);
          const d=length*[.435,.322,.243][j]*(1-(i===0 ? .1 : 0)*closed);
          const X=x+d*cos(a),Y=y+d*sin(a);
          phalanx(x,y,X,Y,w*(1-j*.105),w*(.9-j*.09),j===2&&closed>.68);
          if(j===2){
            nail(X,Y,a,w/12);
            if(stained)oval(X+3,Y,6,3,'#69341b',a);
          }
          x=X;y=Y;
        }
      }
    }
    function palmAndThumb(closed,side,stained){
      const surface='M-37 -45Q-56 -21 -52 27Q-52 47 -39 49Q-28 59 -15 51Q-6 64 5 53Q21 56 38 43Q51 30 42 -3L37 -47Q-1 -37 -37 -45Z';
      ink(surface,linear(-52,8,42,-13,'#7f371d','#bc5c29','#e59851','#ce6b31','#ae562b'));
      ink('M-31 -37 Q-4 -27 29 -38 M-20 -32 Q-5 -28 11 -32',null,'#7e391c73',1.5);
      ink('M-32 -38Q-51 -23 -40 20Q-40 -11 -32 -15L-23 -3L-27 -26Z M-11 -43Q4 -30 11 1L16 30Q11 -10 7 -28Z','#fcb8668c');
      ink('M-29 37Q-16 38 -21 0L-13 27L-4 38Z M-17 -29Q-1 -18 -2 27L1 5Z','#8a3b2075');
      for(let j=0;j<4;j++){
        const x=-39+23*j,y=33+6*sin(j*.76);
        stroke([x-6,y-4,x,y-7,x+6,y-5],'#ffd79a82',2.2);
        if(stained)oval(x-3,y+6,7,2,'#823a1c',-.5);
      }
      const x=43+4*closed, y=-3-6*closed;
      const u=x+21, v=y+28-12*closed;
      phalanx(24,-17,x,y,19,16,false);
      phalanx(x,y,u,v,15.5,13,false);
      nail(u-1,v-3,1.2,1.25);
      if(stained)oval(u+3,v+3,9,5,'#7c381d',-.4);
    }

    function closeup(t){
      const backdrop=stock('mix',W,H,mixingTable);
      c.drawImage(backdrop,0,0,W,H);
      const second=t>=5.68;
      const n=t-(second?5.68:cut);
      const reach=approach(n,0,.49);
      const lift=approach(n,.5,1.36);
      const open=approach(n,1.4,1.73);
      const back=approach(n,1.64,2.28);
      const closed=approach(n,.18,.53)-open;
      const angle=.055*sin(n*5.5);
      const offset=second?-42:29;
      const source=806+offset, target=basketX+offset;
      const x=mix(mix(724,source,reach),target,lift)+(724-target)*back-(second?64*sin(pi*back):0);
      const y=mix(mix(160,425,reach),271,lift)-(second?63:108)*sin(lift*pi)-111*back+
        (second?64*sin(pi*back)-28*back:0);
      const separation=174-85*closed-18*open+18*back;
      const contact=approach(n,.17,.44);
      const fall=clamp((n-1.452)/.309);
      const land=435-(second?46:0);
      const ready=lift>0;
      const height=ready?mix(y,land,fall*fall):425;
      const dirtX=ready?mix(source,target,lift):source;
      const spread=approach(n,1.73,1.89);
      if(second)lump(basketX+29,435,132,59,.14,80);
      else lump(780,425,113,82,0,81);
      if(ready)oval(source,437,96,48,'#582e1e69',-.12);
      const twist=angle-.09*closed;
      const shadowY=443-.14*(425-height);
      oval(dirtX+3,shadowY,121,46,'#2a111442');
      const sweep=second?sin(pi*reach)*22-sin(pi*back)*74:0;
      const wrist=side=>[x+side*(separation+sweep*.4),y-21+side*(4+sweep)];
      // 손이 흙을 감싸는 동안 손가락이 흙 뒤로 돌아간다. 손등과 엄지는 항상 앞.
      for(let side of [-1,1]){
        const [px,py]=wrist(side);
        c.save();c.translate(px+14,py+75);c.scale(.8,1.14);
        halo(0,0,129,'#3718215d','#37182137','#37182100');c.restore();
        const theta=side*(.18+closed*.24)+twist;
        const wx=px+side*39*sin(theta*side),wy=py-32;
        arm(619+side*246,-126,wx,wy,side);
        transform(px,py,1,theta,()=>{
          c.scale(-side,1);
          fingers(closed,side,second||contact>.5);
        });
      }
      lump(dirtX,height,111+16*spread,84-25*spread,.14*sin(lift*pi),second?81:80);
      for(let side of [-1,1]){
        transform(...wrist(side),1,side*(.18+closed*.24)+twist,()=>{
          c.scale(-side,1);
          palmAndThumb(closed,side,second||contact>.5);
        });
      }
      // 토막은 손을 떠난 다음 포물선을 그리며 떨어진다. 앞 테보다 낮은 흙은 가린다.
      const r=random(second?579:234);
      for(let j=0;j<52;j++){
        const since=n-r(1.397,1.68),dx=r(-114,96),dy=r(-13,30),vx=r(-61,49),w=r(2,8);
        const xx=target+dx+vx*since,yy=300+dy+1530*since*since;
        if(since>0&&yy<land+18){
          oval(xx,yy,w,w*.8,j%2?'#914820':'#582315',since*8);
          stroke([xx-w*.6,yy-w*.4,xx,yy-w*.58],'#e78846',1.3);
        }
      }
      basket(basketX,427,1.69,-.035,'rim');
      for(let j=0;j<5;j++)straw(227+j*31,610+j*6,102-j*4,-.4+j*.19,2.3);
      const puff=approach(n,1.726,1.81)-approach(n,1.83,2.2);
      dust(target+69,395,95+(n-1.73)*126,62,puff*.47);
      return [basketX,540];
    }

    function texture(){
      // 얇은 종이의 요철은 한 번만 만든다.
      const r=random(997);
      const film=c.createImageData(256,192);
      const d=film.data;
      for(let i=0;i<d.length;i+=4){
        const noise=r()-.5;
        d[i]=noise>0?255:32;
        d[i+1]=noise>0?231:16;
        d[i+2]=noise>0?176:12;
        d[i+3]=Math.abs(noise)*28;
      }
      for(let y=0;y<c.canvas.height;y+=film.height)for(let x=0;x<c.canvas.width;x+=film.width)c.putImageData(film,x,y);
      const vignette=c.createRadialGradient(578,340,350,610,346,727);
      vignette.addColorStop(0,'#3b122100');vignette.addColorStop(1,'#220d1b68');
      rect(0,0,W,H,vignette);
      halo(133,42,508,'#ffe59549','#ffaf4700');
    }
    function drawScene(t){
      c.save(); c.scale(res,res);c.lineJoin=c.lineCap='round';
      let basket;
      if(t<cut){
        basket=caravan(t);
        // 먼지는 짐꾼 발밑에서 가라앉고 성벽 쪽으로 천천히 옆바람을 탄다.
        for(let i=0;i<5;i++){
          const u=(t*.78+i*.17)%1;
          dust(794+94*i-56*u,549-36*i-20*u,72+55*u,23+11*u,.46*sin(u*pi));
        }
      }else basket=closeup(t);
      const r=random(t<cut?952:954);
      for(let i=0;i<95;i++){
        const x=(W+r(0,W)+28*t+5*sin(t+r(0,tau)))%W,y=(H+r(0,H)-8*t-4*sin(t*2+i))%H;
        const w=r(.6,1.75);
        if(i%3||t<cut)oval(x,y,w,w,'#fff7be99');
      }
      c.drawImage(stock('texture',W,H,texture),0,0,W,H);
      c.restore();
      return basket;
    }
    drawScene.prepareCloseup=()=>stock('mix',W,H,mixingTable);
    return drawScene;
  }
  // PLAYER

  // 외부 음원 대신 화면의 보폭과 흙이 떨어지는 시점에 짧은 효과음을 합성한다.
  function foley() {
    let ctx, track, voice;
    const Audio=window.AudioContext||window.webkitAudioContext;
    function prepare(){
      if(!Audio||ctx)return;
      try{
        ctx=new Audio();
        const hz=16000, r=random(101),sample=ctx.createBuffer(1,end*hz,hz);
        const channel=sample.getChannelData(0);
        function hit(at,seconds,filter,level,pitch){
          const start=Math.round(at*hz),n=Math.round(seconds*hz);
          let air=0;
          for(let i=0;i<n&&start+i<channel.length;i++){
            const u=i/hz,env=Math.min(1,u/.009)*(1-i/n)**2;
            air+=filter*(r(-1,1)-air);
            const body=pitch?sin(tau*pitch*u*(1-u*.77))*.39:0;
            channel[start+i]+=env*level*(air+body);
          }
        }
        for(let j=0;j<5;j++){
          const when=.245+j*pi/4.32;
          hit(when,.24,.21,.37,107-j*3);
          hit(when+.038,.43,.75,.084,0);
          hit(when+.19,.26,.42,.092,0);
        }
        for(const at of [cut,5.68]){
          hit(at+.22,.56,.20,.21,0);
          hit(at+.45,.21,.12,.13,118);
          hit(at+.60,.34,.59,.09,0);
          hit(at+1.746,.33,.18,.48,81);
          for(let i=0;i<14;i++)hit(at+r(1.644,2.00),r(.04,.1),r(.35,.88),.10,0);
          hit(at+1.96,.26,.31,.102,0);
        }
        track=sample;
      }catch(_){stop();}
    }
    function stop(){
      if(voice){voice.stop();voice.disconnect();voice=null;}
    }
    function start(offset){
      if(!ctx||!track||offset>=end||document.hidden||window.OnyouCampaign?.sound()===false)return;
      stop();
      voice=ctx.createBufferSource();voice.buffer=track;
      voice.connect(ctx.destination);voice.start(0,offset);
    }
    function ready(){
      prepare();
      if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
    }
    function close(){
      stop();if(ctx)ctx.close().catch(()=>{});ctx=null;track=null;
    }
    return {ready,start,stop,close,available:!!Audio};
  }

  const choices=[{mask:1,label:'바구니',x:31,y:73},{mask:2,label:'짚',x:88,y:77}];
  const cards=[
    [0,'넓은 일터에서 두 사람이 벽돌을 나릅니다.'],
    [1.62,'[발소리] 두 사람의 어깨에 걸린 끈을 봐요.'],
    [cut,'[흙을 긁는 소리] 두 손으로 짚 섞인 흙을 떠요.'],
    [4.40,'흙을 들어 올립니다.'],
    [5.14,'[툭] 흙 한 덩이가 바구니에 담겨요.'],
    [5.96,'다시 두 손을 모아 흙을 떠요.'],
    [7.42,'[툭] 바구니에 흙이 더 쌓였어요.']
  ];
  const stills=[.12,2.65,3.92,4.48,5.32,6.39,7.27,8];
  const workerName='애굽 일터 · 탐험대의 관찰';
  function entry({board,scene,stage,update,marks,hold,muted}) {
    const el=BO.app2d.el;
    const button=(label,action,style='')=>el('button',{type:'button',class:style,on:{click:action}},label);
    const badge=el('div',{class:'by-yard-signs','aria-hidden':'true'});
    const reply=el('span',{class:'by-yard-reply',role:'status'});
    const launch=button('일터 장면 보기 · 8초',open,'by-yard-launch');
    const note=el('div',{class:'by-yard-line'},launch,reply);
    board.append(badge);
    if(stage<0)scene.append(note);
    let playing=null,render=null,canvas=null;
    function marked(){
      board.classList.toggle('by-yard-seen',!!(marks&1));
      badge.replaceChildren();
      for(const item of choices){
        if(!(marks&item.mask)||(stage===0&&item.mask===1))continue;
        badge.append(el('span',{style:'left:'+item.x+'%;top:'+item.y+'%'},'✓'));
      }
      if(marks){
        launch.textContent='장면 다시 보기 · 8초';
        reply.textContent=marks===3?'바구니와 짚을 표시했어요.':(marks===1?'바구니':'짚')+'에 표시했어요.';
      }
      reply.hidden=!marks;
    }
    marked();
    function open(){
      if(playing)return;
      hold(true);
      const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
      const effects=foley();
      let stopped=false, running=false, still=reduce.matches, mutedHere=muted(), caption=true;
      let time=still?stills[0]:0, clock=0,last=-1,frame=0,loaded=false;
      const skip=button('건너뛰기',leave,'by-story-skip');
      const audio=button('',toggleSound);
      audio.hidden=!effects.available;
      const heading=el('div',{class:'by-story-top'},el('h2',{},'애굽 일터'),audio,skip);
      if(!canvas)canvas=el('canvas',{role:'img','aria-label':workerName});
      const image=el('div',{class:'by-story-art'},canvas);
      const area=el('div',{class:'by-story-area'},image);
      const captionText=el('p',{class:'by-story-caption'});
      const play=button('',togglePlay,'by-story-play');
      const replay=button('처음부터',restart);
      const captions=button('자막 끄기',()=>{
        caption=!caption;captionText.hidden=!caption;
        captions.textContent=caption?'자막 끄기':'자막 켜기';
      });
      const timebar=el('input',{type:'range',min:'0',max:'8',step:'.05',value:'0','aria-label':'일터 장면 위치'});
      const stamp=el('span',{class:'by-story-time'});
      const portrait=el('div',{class:'by-story-friend'});
      const response=el('span',{role:'status'});
      const note=el('div',{class:'by-story-msg'},portrait,response);
      const mode=button('',()=>{
        pause();still=!still;
        if(still)seek(stills.find(s=>s>=time)||end);
        else if(time===end)restart();else run();
      });
      const line=el('div',{class:'by-story-line'},timebar,stamp);
      const actions=el('div',{class:'by-story-actions'},play,replay,captions,mode);
      const controls=el('div',{class:'by-story-panel'},captionText,line,actions,note);
      const dialog=el('dialog',{class:'by-story','aria-label':workerName,'aria-busy':'true'},heading,area,controls);
      playing=dialog;
      const pins=choices.map(item=>{
        const pin=button('',()=>{
          if(marks&item.mask){
            response.textContent='이미 표시한 '+(item.mask===1?'바구니예요.':'짚이에요.');
            return;
          }
          marks|=item.mask;update(marks);marked();checkPins();
          response.textContent=item.mask===1?'바구니를 표시했어요. 끈이 어디에 닿는지 봐요.':'짚을 표시했어요. 흙 안에도 가느다란 짚이 보여요.';
          portrait.replaceChildren(BO.wildFeel.portrait('choeon','smile'));
        },'by-story-pin');
        pin.setAttribute('aria-label',item.label+' 표시하기');
        pin.addEventListener('pointerdown',e=>{
          if(e.isPrimary&&e.button===0)pin.setPointerCapture(e.pointerId);
        });
        pin.style.left=item.x+'%';pin.style.top=item.y+'%';
        image.append(pin);
        return pin;
      });
      function checkPins(){
        pins.forEach((pin,i)=>{
          const yes=!!(marks&choices[i].mask);
          pin.setAttribute('aria-pressed',String(yes));
          pin.textContent=yes?'✓':'';
        });
      }
      function initialNote(){
        portrait.replaceChildren(BO.wildFeel.portrait('choeon',marks?'smile':'neutral'));
        response.textContent=marks===3?'바구니와 짚에 남긴 표시예요.':
          marks?'남은 고리를 누르면 두 자리를 함께 표시해요.':'탐험대 이야기 · 바구니나 짚을 눌러 표시해 봐요.';
      }
      function soundLabel(){
        audio.textContent=mutedHere?'소리 켜기':'소리 끄기';
      }
      function soundChange(e){
        if(e.detail===false){mutedHere=true;effects.stop();soundLabel();}
      }
      function toggleSound(){
        mutedHere=!mutedHere;
        window.OnyouCampaign?.enter(null,{sound:!mutedHere});
        if(mutedHere)effects.stop();
        else if(running){effects.ready();effects.start(time);}
        soundLabel();
      }
      function draw(){
        const xy=render(time);
        pins[0].style.left=xy[0]/W*100+'%';
        pins[0].style.top=xy[1]/H*100+'%';
        let index=0;
        while(index<cards.length-1&&time>=cards[index+1][0])index++;
        if(captionText.textContent!==cards[index][1]){
          canvas.setAttribute('aria-label',cards[index][1]);
          captionText.textContent=cards[index][1];
        }
        const sec=Math.floor(time);
        timebar.value=String(time);
        timebar.setAttribute('aria-valuetext',time.toFixed(1)+'초 / 8초');
        stamp.textContent='0:0'+sec+' / 0:08';
      }
      function labels(){
        const finished=time>=end;
        play.textContent=finished?'다시 보기':still?'다음 그림':running?'일시정지':'이어 보기';
        skip.textContent=finished?'일터로':'건너뛰기';
        mode.textContent=still?'움직임 켜기':'한 장씩';
        replay.disabled=finished;
      }
      function tick(now){
        if(!running||stopped)return;
        const elapsed=Math.max(0,(now-clock)/1000);
        if(elapsed>=end){
          time=end;draw();pause();
          response.textContent=marks?'표시한 곳을 일터에서 이어서 살펴봐요.':'마지막 그림에서도 표시할 수 있어요.';
          return;
        }
        if(elapsed>=last+1/30){time=last=elapsed;draw();}
        frame=requestAnimationFrame(tick);
      }
      function pause(){
        running=false;cancelAnimationFrame(frame);effects.stop();labels();
      }
      function run(){
        if(!loaded||document.hidden||stopped||running)return;
        running=true;last=-1;
        clock=performance.now()-1000*time;
        if(!mutedHere){effects.ready();effects.start(time);}
        labels();frame=requestAnimationFrame(tick);
      }
      function seek(value){
        if(!loaded)return;
        pause();time=Math.min(end,Math.max(0,value));draw();labels();
      }
      function restart(){
        seek(still?stills[0]:0);initialNote();
        if(!still)run();
      }
      function togglePlay(){
        if(!loaded)return;
        if(time>=end){restart();return;}
        if(still){seek(stills.find(t=>t>time+.001)||end);return;}
        if(running)pause();else run();
      }
      function leave(){dialog.close();dispose();}
      function reduceChanged(e){if(e.matches){still=true;pause();}}
      function suspend(){if(document.hidden)pause();}
      function dispose(){
        if(stopped)return;
        stopped=true;pause();effects.close();
        removeEventListener('blur',pause);
        removeEventListener('pagehide',pause);
        removeEventListener('onyou-soundchange',soundChange);
        document.removeEventListener('visibilitychange',suspend);
        reduce.removeEventListener('change',reduceChanged);
        dialog.remove();playing=null;
        hold(false);
        if(launch.isConnected)launch.focus({preventScroll:true});
      }
      timebar.addEventListener('input',()=>seek(Number(timebar.value)));
      dialog.addEventListener('close',dispose,{once:true});
      dialog.addEventListener('keydown',e=>{
        if(e.key===' '&&e.target===dialog){e.preventDefault();togglePlay();}
      });
      document.body.append(dialog);
      checkPins();soundLabel();labels();initialNote();
      dialog.showModal();
      // 먼저 건너뛰기와 그림 준비 안내를 그린다. 첫 숏이 보인 뒤에 둘째 숏을
      // 데운다. 장면 밖으로 나가면 두 숏의 캐시도 함께 놓아준다.
      const locked=[play,replay,timebar,mode,...pins];
      locked.forEach(b=>{b.disabled=true;});
      captionText.textContent='일터 그림을 준비하고 있어요.';
      function begin(){
        if(stopped||!dialog.open)return;
        if(!still)render.prepareCloseup();
        loaded=true;
        locked.forEach(b=>{b.disabled=false;});
        labels();
        dialog.removeAttribute('aria-busy');
        if(document.activeElement===audio||document.activeElement===dialog)play.focus({preventScroll:true});
        if(!still&&document.hasFocus())run();
      }
      function setup(){
        if(stopped||!dialog.open)return;
        if(render){draw();begin();return;}
        const width=image.getBoundingClientRect().width;
        const density=Math.min(2,window.devicePixelRatio||1);
        canvas.width=Math.round(Math.min(W,Math.max(640,width*density))/16)*16;
        canvas.height=canvas.width*9/16;
        render=studio(canvas);
        draw();
        requestAnimationFrame(begin);
      }
      addEventListener('blur',pause);
      addEventListener('pagehide',pause);
      addEventListener('onyou-soundchange',soundChange);
      document.addEventListener('visibilitychange',suspend);
      reduce.addEventListener('change',reduceChanged);
      if(!still&&!mutedHere)effects.ready();
      requestAnimationFrame(()=>requestAnimationFrame(setup));
    }
    return ()=>{
      playing?.close();
      render=null;
      if(canvas){canvas.width=canvas.height=0;canvas=null;}
    };
  }
  BO.brickyardStory={entry};
})();
