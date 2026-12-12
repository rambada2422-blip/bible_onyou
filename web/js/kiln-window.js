/* 『탐험대 이야기』 멈춘 작업장. 작업자가 놓는 연장과 동료가 건네는 천은
   상상해서 그린 일상의 한 장면이다. 원래의 현장 기록과 성경 본문은 바꾸지 않는다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const W=960,H=540,D=6,{sin,cos,PI}=Math;
  const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
  function ease(t,a,b){const u=limit((t-a)/(b-a),0,1);return u*u*(3-2*u);}
  const labels=['연장','그릇','천'];
  // 도구의 중심, 물을 담은 그릇의 테두리, 동료가 쥔 천 끝을 시간에 따라 계산한다.
  // 손은 물건을 놓기 전까지만 따라가며 두 사람이 닿을 때에는 천의 양 끝이 따로 올라간다.
  function pose(t){
    const lay=ease(t,1.47,2.76),arc=sin(PI*lay),release=ease(t,2.73,3.11);
    const glide=sin(t*4.28-.1)*(1-lay);
    const rest=ease(t,2.94,4.22);
    const tool={x:551+49*glide+213*lay,y:423+4*glide+31*lay-57*arc,angle:-.065+.11*glide-.23*arc+.18*lay};
    const grip={x:tool.x+31+15*release-116*rest,y:tool.y-23-33*release-45*rest};
    const put=ease(t,1.77,3.16),move=ease(t,3.15,4.22);
    const bowl={x:245+30*put,y:295+111*put+sin(t*3)*4*(1-put),angle:.09*(1-put)*cos(t*3)};
    const offer=ease(t,3.27,5.43),take=ease(t,4.03,5.62),nod=ease(t,5.51,6);
    const hold={x:332+85*offer,y:335-31*offer-26*sin(PI*offer)+7*nod};
    const cloth={x:hold.x+17+28*take,y:hold.y+50-11*take};
    const accept={x:451+52*take,y:409-102*take-22*sin(PI*take)+7*nod};
    return {tool,grip,release,bowl,hold,cloth,accept,move,take,offer,lay,put,rest,nod};
  }
  function studio(screen){
    const ctx=screen.getContext('2d');let g=ctx,seed=7619;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const pick=arr=>arr[Math.floor(rand()*arr.length)];
    const paths=new Map();
    function path(d,fill,stroke,w=1){
      let p=paths.get(d);
      if(!p){p=new Path2D(d);if(paths.size<250)paths.set(d,p);}
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p);}
      return p;
    }
    const line=(d,c,w)=>path(d,null,c,w);
    function oval(x,y,w,h,fill,a=0,stroke,k=1){
      g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=k;g.stroke();}
    }
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function gradient(p,colors){colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));return p;}
    const paint=(x,y,u,v,...colors)=>gradient(g.createLinearGradient(x,y,u,v),colors);
    const light=(x,y,r,...colors)=>gradient(g.createRadialGradient(x,y,0,x,y,r),colors);
    function begin(x=0,y=0,a=0,s=1,v=s){g.save();g.translate(x,y);g.rotate(a);g.scale(s,v);}
    function end(){g.restore();}
    function shade(x,y,w,h,c,a=0){
      begin(x,y,a,w,h);rect(-1,-1,2,2,light(0,0,1,c,'#44221c00'));end();
    }
    function bake(x,y,w,h,fn){
      const old=g,layer=el('canvas',{width:w,height:h});
      g=layer.getContext('2d');g.translate(-x,-y);g.lineCap=g.lineJoin='round';fn();g=old;
      return ()=>g.drawImage(layer,x,y);
    }
    function flecks(x,y,w,h,n,colors,s=1){
      for(let i=0;i<n;i++)rect(x+w*rand(),y+h*rand(),s*(1+rand()*5),s*(.6+rand()),pick(colors));
    }
    function wood(x,y,w,h,a=0){
      begin(x,y,a);
      rect(-4,2,w+8,h+12,'#451f1b73');
      rect(0,0,w,h,paint(0,0,0,h,'#b27348','#855333','#613527','#845033','#3a2723'));
      rect(2,.5,w-6,2,'#efbd7f');
      for(let j=0;j<31;j++){
        const u=rand()*w*.7,v=rand()*h;
        line('M'+u+' '+v+'q25 -3 '+(rand()*w*.29)+' 1',j%4?'#371c195e':'#ffc67766',.5+rand()*2);
      }
      end();
    }
    function vessel(x,y,s){
      begin(x,y,0,s,s);
      shade(3,0,63,9,'#2f1016be');
      path('M-19 -101 Q-13 -70 -34 -64 C-54 -52 -31 -5 -14 0Q0 5 18 -1 C45 -36 46 -56 30 -66 Q15 -73 21 -101Z',
        paint(-41,0,38,0,'#673826','#cc7541','#e19756','#94402c','#572820'),'#6f3524',2.5);
      oval(1,-100,24,6,'#50251c',0,'#e1a36c',4);
      line('M-37 -56Q9 -44 36 -58M-37 -50Q6 -38 36 -51','#663622',3);
      line('M20 -88C58 -114 58 -62 36 -58','#753822',8);
      line('M20 -90C50 -105 54 -77 41 -66','#d79257',2);end();
    }
    const yard=bake(0,0,W,H,()=>{
      rect(0,0,W,H,paint(0,0,0,H,'#3e272a','#b07146','#eeaf69'));
      rect(184,0,468,330,paint(0,0,0,307,'#f7de99','#f5c879','#fff1b5'));
      // ㅁ자 담장 너머의 낮은 지붕과 멀리 있는 잎.
      for(let j=0;j<20;j++){
        const x=182+rand()*424,y=52+rand()*65;
        rect(x,y,54,110,pick(['#eab36c','#d89859','#f8cb8a','#f5d79a']));
        rect(x-2,y-1,57,5,'#f6d997');rect(x+13,y+12,11,19,'#8e6147');
      }
      for(let n=0;n<11;n++){
        begin(514,0,n*.23,1,1);
        path('M0 0Q70 -68 122 26Q68 -46 0 0','#8a7d4599');end();
      }
      rect(181,147,464,171,paint(0,130,0,315,'#dda264','#b96939','#f3bb79'));
      rect(178,145,476,7,'#fbcd83');
      for(let y=161;y<295;y+=24){
        for(let x=190+(y%7)*6;x<610;x+=60){
          rect(x,y,56,21,pick(['#ffa77032','#793e223b','#f4c58933']));
          rect(x,y,57,2,'#eeb97466');
        }
      }
      flecks(192,148,455,163,1600,['#70382030','#ffe39c52']);
      // 화덕 입구, 남은 재, 그늘 아래 선반.
      path('M293 322 Q300 163 363 145 L370 78 L414 77 L420 143Q494 191 496 322Z',
        paint(291,220,490,184,'#75402f','#965438','#ce8046','#edaf63','#a65732'),'#874127',3);
      rect(366,74,53,13,'#ac6040');rect(368,74,49,3,'#f2bd7c');
      line('M335 212Q394 182 453 213 M318 252Q386 224 472 249','#733f2e88',3);
      path('M342 311 Q343 228 394 222 Q451 227 448 310Z','#603026','#e19a57',8);
      path('M354 308 Q352 234 399 236Q448 246 449 308Z','#3e2424');
      shade(396,298,62,28,'#fca44699');
      for(let i=0;i<75;i++)oval(327+rand()*145,298+rand()*23,rand()*12,rand()*5,pick(['#9b8672','#cab397','#dbbe9d','#826e5f']));
      flecks(347,164,93,53,130,['#a24e2e66','#f8c68088']);
      path('M0 0H213L199 288L0 345 M580 0H960V321L604 283Z',paint(0,0,0,348,'#3a242a','#7c4432','#ce8650'));
      for(let i=0;i<15;i++)for(let j=0;j<7;j++){
        const x=(j<3?-55:359)+j*80+(i%2)*33,y=22*i;
        rect(x,y,75,20,pick(['#592f2c54','#e7995b36','#92472b42']));
        rect(x,y+1,77,1,'#eea56040');
      }
      flecks(605,0,351,278,1800,['#562f284f','#ef9f6850']);
      wood(-4,251,279,14,-.06);wood(581,226,421,25,.04);
      for(const [x,y,s] of [[57,248,.55],[119,244,.79],[604,216,.51],[877,237,.7],[932,239,.91]])vessel(x,y,s);
      wood(338,-8,382,31,1.57);wood(620,-9,375,43,1.54);
      wood(3,23,958,38,-.035);
      for(let j=0;j<55;j++)line('M'+(151+j*9)+' 0l-13 '+(38+rand()*36),j%2?'#c99963':'#855735',2.5);
      wood(-42,-11,1060,28);
      shade(425,127,258,218,'#ffdd9c69');
      shade(79,33,293,233,'#30112666');
    });
    const bench=bake(0,355,W,185,()=>{
      path('M102 412L960 381L960 540H0V487Z',paint(400,390,419,532,'#9a6040','#d99455','#ffc777','#965838'),'#5a352b',4);
      line('M103 414L960 382','#f0c791',3);
      for(let i=0;i<120;i++){
        const y=439+rand()*127,x=rand()*828;
        line('M'+x+' '+(y-.049*x)+'q50 -4 '+(17+rand()*100)+' -6',i%3?'#6e38243d':'#ffdb9d7f',rand()*2+.6);
      }
      line('M49 454L957 420M0 497L960 458','#6c392cca',4);
      line('M47 457L960 423M0 500L960 461','#ffcf8a',2);
      path('M0 522L960 479V540H0Z',paint(400,498,400,540,'#76452e','#573325','#48241f'));
      line('M0 522L960 479','#e6b172',4);
      flecks(4,510,954,24,350,['#3e1e2055','#ffc28166']);
      shade(535,454,232,35,'#341d1dcf');
      path('M443 402L639 393 L685 436L680 451L405 468L405 454Z',
        paint(615,414,621,460,'#652d20','#913d23','#cb6737','#873727'),'#653024',3);
      path('M443 402 L639 393 L685 436 L405 454Z',paint(500,374,520,464,'#9b482c','#dd8653','#eda55a','#bf5b31'),'#ffc17d',2);
      flecks(458,405,163,31,160,['#ffc9825e','#97432348']);
      for(let n=0;n<95;n++)oval(308+rand()*116,435+rand()*42,rand()*6,rand()*2.3,pick(['#fec282','#ac6744','#ea9a58','#824831']));
      vessel(932,457,1.04);vessel(46,504,.68);
    });
    // 일꾼과 동료는 서로 다른 머리 모양, 얼굴 윤곽, 두건의 주름과 시선을 가진다.
    function makeFace(helper){
      const base=bake(-123,-149,241,270,()=>{
        path('M-70 -66Q-76 -119 -4 -113 Q64 -118 73 -53L77 -19 Q77 4 91 17 L80 26 Q81 42 72 66 C68 87 54 98 30 96 Q-22 91 -49 57 Q-82 29 -70 -66Z',
          light(57,-26,143,'#ffd88d','#c9753e','#7c341f','#4a2224'),'#492020',3);
        path('M-44 12Q-30 44 12 46Q50 47 70 36 Q30 54 40 69Q59 84 68 70 Q33 100 -15 70Z','#70322348');
        shade(28,28,43,26,'#aa3b293d');
        shade(38,55,61,26,'#6c222386');
        path('M39 -22 Q48 -5 66 12 Q73 22 55 24 L28 23 Q43 19 39 -22',
          paint(30,8,57,2,'#8f3b28','#bb6035','#ef9952'));
        line('M48 0Q55 8 64 12Q71 21 58 23M48 26Q41 22 35 26','#733027',2.5);
        line('M56 13Q64 15 61 18','#ffcc83',3);
        path('M-79 -48 C-104 -93 -57 -138 -19 -119C35 -142 72 -96 80 -64 Q56 -39 24 -51 Q-4 -39 -26 -48Q-22 -13 -49 -5L-52 20Q-81 38 -90 16Z',
          paint(-21,-82,-55,26,helper?'#3c2324':'#231727','#4b261e','#2e1c23'));
        for(let i=0;i<19;i++)oval(-55+rand()*37,-65+rand()*30,rand()*11,rand()*11,'#331923');
        path('M-42 6 C-53 -22 -86 -15 -76 12C-64 40 -41 39 -42 20',
          paint(-70,-9,-49,39,'#b86941','#d98852','#853221'),'#683122',3);
        line('M-63 3Q-58 -5 -50 7 Q-48 13 -57 15 Q-61 18 -56 23','#813c26',4);
        line('M-74 -3 Q-70 -16 -55 -11','#efa565',3);
        if(!helper){
          path('M-41 16 C-31 38 -22 43 -8 56Q18 38 27 36Q50 32 54 38Q76 37 80 30 C88 55 78 92 59 101 Q35 112 -6 90 Q-43 66 -41 16Z',
            paint(-8,17,-33,85,'#713420','#4a241f','#301625'));
          path('M11 56Q46 36 75 49Q71 80 48 76 Q28 73 11 56','#af5535');
          for(let i=0;i<49;i++){
            const x=-27+rand()*93,y=75+rand()*19;
            if(x>-8||y<79)line('M'+x+' '+(y+x*.15)+'q2 6 5 7','#c4763b45',2);
          }
        }
        const linen=helper?['#68503b','#d69b60','#f4d09a','#d89353']:['#806955','#ceb58a','#fff1c4','#e4cc9c'];
        path('M-85 14 Q-114 -49 -69 -102 Q-43 -134 17 -127 Q72 -123 84 -76 Q93 -59 75 -51 C20 -63 -38 -40 -70 -9 Z',
          paint(-89,-47,72,-106,...linen),'#45312b',3);
        path('M-72 -10 Q13 -82 76 -50L81 -72Q9 -101 -85 -36Z',
          paint(-72,-5,63,-73,...linen),'#785440',2.5);
        path('M-89 -13 Q-56 -63 45 -95 Q-44 -98 -95 -39Z',paint(-70,-2,17,-104,...linen));
        line('M-85 -29Q-8 -85 47 -92M-67 -78Q-22 -118 35 -106M-52 -96Q-22 -120 28 -121','#fff0ba99',4);
        line('M-59 -21Q23 -73 69 -58 M-71 -72 Q-20 -97 10 -98','#6439225c',2.5);
        path('M-78 -32Q-111 -57 -112 -19Q-113 7 -86 14Q-75 29 -63 -7Z',
          paint(-97,-30,-83,17,...linen),'#66442a',2);
        line('M-104 -23Q-96 -30 -78 -8 M-101 -18Q-85 -12 -80 4','#fff5d279',3);
      });
      function eye(x,y,s,blink,dx,dy,concern){
        begin(x,y,-.07,s,s);
        shade(-4,-9,38,18,'#702321a6');
        begin(0,0,0,1,1-blink*.96);
        const lid=path('M-22 0Q-6 -18 18 -5L22 0Q4 13 -22 0',paint(0,-12,0,7,'#a96845','#fff0c5','#e9c49c'));
        begin();g.clip(lid);
        oval(dx,dy,10,11,paint(0,-7,0,10,'#331521','#49251c','#955532'));
        oval(dx+.5,dy-.5,6,7,'#261220');oval(dx+4,dy-4,3,3,'#fff4c7');end();
        line('M-23 1Q-7 -18 15 -6L22 0','#4a2021',4);
        line('M-15 4Q0 12 15 4','#9d4525',2);end();
        if(blink>.18)line('M-21 0 Q-3 9 21 0','#381821',4*blink);
        line('M-17 10 Q-1 16 13 9','#ffc379a8',2);
        begin(-3,-21-4*concern,-.18*concern);
        path('M-27 4 Q-17 -10 20 -6 L24 1 Q-4 -3 -20 5Z','#462022');end();end();
      }
      return function face(t,x,y,a,s){
        const look=helper?ease(t,1.82,2.63):ease(t,3.24,4.71);
        const blinkAt=helper?[.42,1.93,4.39]:[1.25,2.87,4.82];
        let blink=0;
        for(const n of blinkAt)blink=Math.max(blink,ease(t,n,n+.08)*(1-ease(t,n+.12,n+.21)));
        begin(x,y,a,helper?s:-s,s);
        base();
        const dx=2+look*(helper?4:5)+1.2*sin(t*4)*(1-look),dy=4-(helper?5:4)*look;
        eye(5,-3,1,blink,dx,dy,look);eye(61,-5,.72,blink,dx,dy,look);
        begin(43,helper?51:55,0,.94,.94);
        const mouth=3*(helper?look:ease(t,1.8,2.9)-ease(t,4.93,5.86));
        path('M-25 '+mouth+' Q-5 -5 19 0 Q-6 17 -25 '+mouth,'#b96245');
        line('M-25 '+mouth+' Q0 -4 19 .5','#5d2823',3.3);
        line('M-9 7 Q0 10 8 6','#ffb569',2.5);end();end();
      };
    }
    const worker=makeFace(false),friend=makeFace(true);
    function coat(helper,x,y,a,k){
      begin(x,y,a,helper?k:-k,k);
      // 미세하게 처지는 어깨, 이중으로 겹친 아마포 작업복.
      path('M-159 321 Q-138 82 -110 52 Q-90 24 -48 25L35 40 Q109 55 138 113L153 299Z',
        paint(-121,103,110,161,'#66412f','#9e7950','#edd3a0','#fff0c9','#a0724b'),'#442128',4);
      path('M-62 10 Q-57 42 -80 47 Q-31 125 53 156Q101 108 76 64L11 29Z',
        paint(-18,30,21,140,'#50201c','#62271d','#bc693d','#9a4e2a'),'#5d2a1f',3);
      line('M-44 83Q-2 99 58 111','#f69c563d',7);
      path('M-63 39Q-14 130 98 181L72 294Q-78 204 -127 64Z',paint(-125,88,53,234,'#71533b','#dab783','#fff3c4','#b89b75','#6f5440'));
      path('M75 62Q80 102 -20 211L-58 289L40 290Q88 201 102 88Z',paint(20,103,81,142,'#a28058','#fbdca2','#fff4d3','#9f7f5c'));
      line('M-78 55Q-32 167 50 193M-61 92Q-25 148 49 174M84 92Q78 137 -7 223M74 162Q34 206 18 252','#53342980',4);
      line('M-89 66Q-35 173 36 196M66 130Q50 160 -12 217M34 228L24 255','#fff4c99c',5);
      path('M-84 -34 Q-98 18 -125 85L-108 116Q-87 70 -63 -5Z',
        paint(-126,0,-77,18,'#b6976d','#f4d4a0','#8f714d'),'#533129',2.4);
      end();
    }
    // 팔꿈치가 작업대에 부딪히지 않도록 깊이 방향으로 접히는 부분을 단축한다.
    function limb(x,y,u,v,r,R,back){
      const len=Math.hypot(u-x,v-y);
      begin(x,y,Math.atan2(v-y,u-x),len/100,r/30);
      const skin=paint(0,-30,0,27,back?'#bf7b49':'#f9b670','#bc673b','#924326','#58251e');
      const h=30*R/r;
      path('M0 -30 Q45 -33 100 '+(-h)+' Q'+(100+h*.92)+' 0 100 '+h+' Q37 33 0 30 C-31 28 -34 -26 0 -30Z',skin,'#662d26',2);
      line('M4 -25 Q38 -29 75 '+(-h+1),'#fbb47168',3);
      line('M14 23 Q54 26 86 '+(h-2),'#57292064',2);end();
    }
    function arm(x,y,u,v,side,size,back){
      const d=Math.max(.1,Math.hypot(u-x,v-y)),mx=(u+x)*.5,my=(v+y)*.5;
      const fold=Math.min(88*size,Math.sqrt(Math.max(0,153*153*size*size-d*d*.25)));
      const ex=mx-side*(v-y)*fold/d,ey=Math.min(my+side*(u-x)*fold/d,389);
      limb(x,y,ex,ey,39*size,29*size,back);
      begin(x,y,Math.atan2(ey-y,ex-x)-PI*.5,size,size);
      path('M-40 51Q-44 12 -46 -2Q-46 -48 -4 -49Q52 -50 44 12L42 48Q4 35 -40 51Z',
        paint(-45,4,40,22,'#916945','#deb580','#ffe7b5','#ceb182','#835433'),'#69402b',2);
      line('M-39 43Q-2 28 42 39 M-42 11Q-34 1 -20 -4 M35 33Q34 21 21 12','#78432896',2.4);
      line('M-34 36Q-2 24 19 31 M-28 -24 Q-17 -45 19 -35','#fff5bed6',3);end();
      limb(ex,ey,u,v,29*size,18*size,back);
      shade(ex,ey,30*size,23*size,'#9f512df5');line('M'+(ex-7)+' '+(ey+4)+'q3 9 13 6','#82342075',2.8);
    }
    function palm(x,y,a,k,bend){
      begin(x,y,a,k,Math.abs(k));
      path('M-21 -17 Q-9 -22 14 -23 Q27 -21 29 -10L28 13Q2 30 -18 16',
        paint(5,-21,-1,24,'#f2a15e','#c57040','#88432a'),'#743022',2);
      for(let i=3;i>=0;i--){
        const curl=bend*.75,reach=[27,33,31,24][i]*(1-curl*.52);
        begin(19-(i===3?5:0),-14+9*i,i*.08-.11+curl*.69);
        path('M-4 -6Q7 -9 '+reach+' -4 q11 6 -1 10 L1 6',
          paint(6,-8,5,8,'#efa665','#c66e41','#8f3927'),'#81361e',1.5);
        oval(reach,0,5,3.3,'#f0ad79');line('M11 -2l-.6 5','#9c4930',1.4);end();
      }
      path('M-14 -8 Q-4 -27 9 -27 L29 -29 Q44 -23 32 -17 L13 -13 Q0 4 -11 1',
        paint(10,-28,1,4,'#f2aa69','#cc7646','#ae5332'),'#77351d',2);
      oval(30,-23,6,3,'#ffc290',-.2);end();
    }
    function drawTool(p){
      const a=p.tool;
      shade(a.x-8,453+14*p.lay,106,17,'#4420179e',.04);
      begin(a.x,a.y,a.angle);
      path('M-90 -16L78 -17L95 -8L93 15L-78 14L-91 6Z',
        paint(0,-19,0,16,'#ecba76','#e8af68','#975536','#573125'),'#533124',2);
      line('M-77 -7L93 -8 M-76 -7L-76 13','#fde39e',2);
      line('M-69 4Q-10 7 31 4L76 5','#643022',2);
      path('M-40 -9 Q-46 -53 13 -48 Q38 -47 46 -10L32 -10 Q20 -44 -13 -28Q-26 -22 -21 -9Z',
        paint(0,-49,0,-8,'#ffce84','#b86738','#5c2e22'),'#673524',2);
      line('M-39 -32Q-19 -52 21 -43','#f4be73',3);
      for(let i=0;i<10;i++)line('M'+(-20+4*i)+' -46l-3 14',i%2?'#9b6538':'#d69951',3);
      end();
    }
    function drawBowl(p,t){
      const a=p.bowl;
      shade(a.x-9,446,75,16,'#301124b2');
      begin(a.x,a.y,a.angle);
      path('M-67 0 Q-63 30 -30 44 Q0 51 30 43 Q63 29 67 0Z',
        paint(-66,0,62,-21,'#572832','#ae492e','#d47842','#f5b16a','#9d422a'),'#57261d',2);
      oval(0,0,67,15,paint(-59,0,64,7,'#8b402b','#4a241a','#75301d'),0,'#e5944e',6);
      const wave=.025*sin(t*4)*(1-p.put)+.07*sin(14*(t-3.1))*ease(t,2.9,3.16)*Math.exp(-Math.max(0,t-3.1)*4);
      oval(0,4,57,8,paint(-57,0,65,0,'#915235','#f8ca7b','#926348'),wave);
      oval(12,5,19,1.8,'#fffbd6',wave);
      line('M-61 13Q11 38 61 13 M-58 18Q4 43 58 18','#794027',2.6);
      line('M-60 11Q4 35 62 11','#ffd987',2.1);end();
    }
    function drawCloth(p,t){
      const spread=18+64*p.take,swing=sin(4*t+1)*5+14*sin(PI*p.offer)-5*p.take;
      begin(p.hold.x,p.hold.y);
      // 옷감 끝은 잡은 손보다 뒤늦게 움직이고 접힌 부분마다 다른 곡률로 늘어진다.
      const span=spread+7;
      const point=(u,v)=>[span*u+(u-.5)*v*36+swing*v*v-4*sin(u*11+v*3),
        6*sin(u*14)+v*(103-9*p.take)+16*p.take*sin(u*PI)+9*p.take*u];
      function strip(a,b){
        const vertices=[];for(let j=0;j<=11;j++)vertices.push(point(a,j/11));
        for(let j=11;j>=0;j--)vertices.push(point(b,j/11));return 'M'+vertices.join('L')+'Z';
      }
      const colors=['#18414b','#3b7d79','#92c0a5','#558d85','#215459','#325957','#659b8c','#c1d5b0','#498878','#24454a','#7eb599','#3c837c','#345059'];
      for(let n=0;n<12;n++){
        const a=n/12,b=(n+1)/12,[x,y]=point(a,.5),[u]=point(b,.5);
        const ink=paint(x,y,u+.5,y,colors[n],colors[n+1]);
        path(strip(a,b),ink,ink,1.4);
      }
      for(let k=0;k<3;k++){
        const row=Array.from({length:25},(_,n)=>point(n/24,.81+k*.055));
        line('M'+row.join('L'),k===1?'#995637':'#ffc77d',k===1?4:2);
      }
      for(let k=0;k<=13;k++){
        const [x,y]=point(k/13,1);
        line('M'+x+' '+y+'q2 4 '+(swing*.13)+' 8',k%2?'#ead095':'#a16a3d',2.4);
      }
      end();
    }
    const grain=bake(0,0,W,H,()=>{
      flecks(0,0,W,H,21600,['#ffe9ac21','#68282615','#36122319','#ebad551c'],.74);
      const v=g.createRadialGradient(490,275,198,490,275,572);
      v.addColorStop(0,'#763b1600');v.addColorStop(.82,'#5a281311');v.addColorStop(1,'#170b1d94');
      rect(0,0,W,H,v);
    });
    function paintScene(t){
      const p=pose(t);
      g.setTransform(screen.width/W,0,0,screen.height/H,0,0);
      g.lineCap=g.lineJoin='round';
      yard();
      for(let j=0;j<8;j++){
        const phase=(t*.23+j*.125)%1;
        shade(393+20*sin(phase*4.2)+27*phase,81-112*phase,20+phase*40,20+phase*23,'#f1f1dc2b');
      }
      const a=ease(t,1.54,3.04),b=ease(t,2.76,4.48),c=ease(t,3.56,5.29);
      const fx=149+61*p.offer,fy=175+5*sin(t*3)+16*p.offer;
      const wx=676+12*a-38*c,wy=167+3*sin(t*3.5)+9*a-6*b+8*p.nod;
      coat(true,fx,fy,.03+.1*p.offer,.91);
      coat(false,wx,wy,-.04-.08*c,1.1);
      friend(t,fx,fy,.14-.23*ease(t,1.84,2.49)+.07*p.offer,.84);
      worker(t,wx,wy,-.21-.15*a+.33*b-.15*p.nod,1);
      bench();
      // 연장이 진흙을 스쳐 지나간 결. 이동한 곳에만 가는 선이 남는다.
      for(let j=0;j<4;j++){
        const x=456+16*j,y=422+6*j;
        line('M'+x+' '+y+'l'+(ease(t,.05,.68)*(143-12*j))+' -7','#95472d8c',1.6);
      }
      shade(544,401,476,51,'#733b1e53',-.06);
      const bx=p.bowl.x-37-66*p.move,by=p.bowl.y+13+3*p.move;
      arm(wx-92,wy+110,p.accept.x+13,p.accept.y,-1,.87,true);
      arm(fx+76,fy+101,p.hold.x-16,p.hold.y,1,.77,true);
      drawBowl(p,t);drawTool(p);
      arm(fx-77,fy+92,bx-12,by,1,.88,false);
      palm(bx,by,.04+.43*p.move,.84,.54*(1-p.move));
      drawCloth(p,t);
      palm(p.hold.x-15,p.hold.y+2,.27,.74,.91);
      palm(p.accept.x+17,p.accept.y,-.35+.47*p.take,-.82,.36+p.take*.38);
      const hx=p.grip.x,hy=p.grip.y;
      arm(wx+111,wy+99,hx+12,hy,-1,1,false);
      palm(hx,hy,-.13+.28*p.release,-.96,.98*(1-p.release)+.45*p.rest);
      // 역광 속 먼지 입자는 작업자의 움직임이 가라앉은 뒤에도 천천히 낙하한다.
      for(let n=0;n<80;n++){
        const x=240+((n*191)%457)+19*sin(n+t*.85),y=(n*173+8*t)%377;
        oval(x,y,(n%3+1)*.54,(n%3+1)*.71,n%3?'#ffe49269':'#ffedc898');
      }
      grain();
      return [p.tool,p.bowl,p.cloth];
    }
    return paintScene;
  }
  const stages=[
    ['작업자가 연장을 쥐고 흙을 다듬어요.','손을 뗀 연장이 작업대에 남았어요.'],
    ['동료가 물그릇을 들고 있어요.','물그릇을 작업대에 내려놓았어요.'],
    ['동료가 한 손에 천을 쥐고 있어요.','두 사람이 천을 함께 잡았어요.']
  ];
  const button=(caption,fn,c='')=>el('button',{class:c,type:'button',on:{click:fn}},caption);
  const opening={
    ash:'재를 찍었군요. 화덕 앞에서 손이 멈춘 까닭을 생각해 봐요.',
    tool:'사진 속 연장은 처음에 누구 손에 있었을까요?',
    arm:'작업자가 멈췄을 때 동료가 건넨 것을 찾아봐요.',
    beast:'가축 곁에서 작업장으로 돌아왔어요. 동료의 두 손을 살펴봐요.'
  };
  // 휴가 필름에 보관한 단서가 있을 때 그 단서에서 출발한다.
  const links={
    ash:{item:0,label:'화덕의 재 사진',question:'모세가 날린 재',text:true},
    tool:{item:0,label:'작업대 사진',question:'작업자가 내려놓은 나무 연장',text:false},
    arm:{item:2,label:'멈춘 손 사진',question:'동료가 건넨 푸른 천',text:false},
    beast:{item:1,label:'가축 곁 사진',question:'사람과 짐승에게 일어난 일',text:true}
  };
  function initial(p){
    const s=p.kilnStudy||{};
    const valid=t=>Number.isFinite(t)&&t>=0&&t<=D;
    const pair=labels.map((_,i)=>[0,1].map(j=>{
      const t=s.pair?.[i]?.[j];return valid(t)&&(j===0?t<=1.45:t>=5.45)?t:null;
    }));
    return {at:valid(s.at)?s.at:0,which:Number.isInteger(s.which)&&labels[s.which]?s.which:0,pair,
      links:labels.map((_,i)=>Object.hasOwn(opening,s.links?.[i])?s.links[i]:null),
      learned:labels.map((_,i)=>!!s.learned?.[i]&&pair[i].every(Number.isFinite))};
  }
  function mark(c,point,item){
    const g=c.getContext('2d');
    g.save();g.setTransform(c.width/W,0,0,c.height/H,0,0);
    g.translate(point.x,point.y);
    for(const [color,w] of [['#34131bea',12],['#fff7aa',6]]){
      g.lineWidth=w;g.strokeStyle=color;
      for(let j=0;j<4;j++){
        g.beginPath();g.ellipse(0,0,[105,85,75][item],[50,57,77][item],0,j*PI/2+.24,j*PI/2+1.32);g.stroke();
      }
    }
    g.restore();
  }
  function stills(s,i){
    const box=el('div',{class:'kw-pair'});
    const c=el('canvas',{width:480,height:270}),render=studio(c);
    for(let j=0;j<2;j++){
      const t=s.pair[i][j],point=render(t)[i];
      mark(c,point,i);
      const frame=el('canvas',{width:480,height:270,role:'img','aria-label':stages[i][j]});
      frame.getContext('2d').drawImage(c,0,0);
      box.append(el('figure',{},frame,el('figcaption',{},(j?'나중':'처음')+' · '+t.toFixed(1)+'초')));
    }
    return box;
  }
  function journal(openBook){
    const s=initial(app.state.palace),items=[];
    s.pair.forEach((pair,i)=>{
      if(!pair.every(Number.isFinite))return;
      const record=el('details',{class:'kw-journal'},el('summary',{},labels[i]+' · 두 순간'+(s.learned[i]?'과 말씀 기록':'')));
      record.addEventListener('toggle',()=>{
        if(record.open&&!record.querySelector('.kw-pair')){
          const source=links[s.links[i]];
          if(source)record.append(el('p',{},source.label+'에서 이어 본 두 순간 · '+source.question));
          record.append(stills(s,i),el('p',{},stages[i].join(' ')));
          if(s.learned[i])record.append(el('p',{},'두 순간은 탐험대가 상상한 그림이에요. 사람과 짐승에게 일어난 일은 출 9:10에서 확인할 수 있어요.'));
          record.append(button('출 9:10 펼치기',()=>openBook('9:10'),'pf-action'));
        }
      });
      items.push(record);
    });
    return items;
  }
  function trigger(slot,openMediaDialog,openBook){
    const p=app.state.palace,age=app.state.tier;
    const entry=button('손길 6초',open,'kw-trigger');
    entry.setAttribute('aria-label','손길 6초 · 작업장 상상 그림');entry.setAttribute('aria-haspopup','dialog');
    function open(){
      if(document.querySelector('.kw-story'))return;
      const linked=Object.hasOwn(links,p.kilnLastClue)?links[p.kilnLastClue]:null;
      const s=initial(p),dialog=el('dialog',{class:'kw-story','aria-label':'손길이 머문 자리'});
      const close=button('닫기',()=>dialog.close());
      const header=el('header',{},el('h2',{},el('small',{},'『탐험대 이야기』 상상 그림'),'손길이 머문 자리'),close);
      const film=el('div',{class:'kw-main'}),reader=el('div',{class:'kw-reader'});
      const screen=el('canvas',{width:W,height:H,role:'img','aria-label':'작업대 앞 두 사람. 그림 아래 물건 이름으로도 찾아볼 수 있어요.'});
      const clock=el('span',{class:'kw-clock','aria-hidden':'true'});
      const seek=el('input',{type:'range',min:0,max:D,step:.1,'aria-label':'작업장 그림 시간'});
      const toggle=button('재생',()=>playing?stop():play(),'kw-toggle');
      const first=button('처음',()=>jump(0)),last=button('끝',()=>jump(D));
      last.title='끝 장면으로 건너뛰기';
      const inspect=button('두 순간 견주기',review,'kw-compare');
      const help=el('p',{class:'kw-task'});
      const status=el('p',{class:'kw-note',role:'status'});
      const picks=labels.map((label,i)=>{
        const b=button(label,()=>watch(i));b.setAttribute('aria-label',label+' 관찰');return b;
      });
      const actions=el('div',{class:'kw-actions'},el('div',{class:'kw-items'},...picks),help,status,inspect);
      const board=el('div',{class:'kw-rack'},screen,el('div',{class:'kw-seek'},seek,clock),
        el('div',{class:'kw-nav'},first,toggle,last));
      const media=matchMedia('(prefers-reduced-motion:reduce)'),life=new AbortController();
      let t=s.at,playing=false,raf=0,from=0,frameAt=0,render,centers=[],choice=-1,saved=-1,book=false;
      const phase=()=>t<=1.45?0:t>=5.45?1:-1;
      function store(){
        s.at=t;p.kilnStudy=s;app.save();saved=Math.floor(t);
      }
      function done(i){return s.pair[i].every(Number.isFinite);}
      function nextHint(){
        if(done(s.which))return '두 순간을 열어 그림과 말씀을 구분해 봐요.';
        if(Number.isFinite(s.pair[s.which][0]))return '끝에서 '+labels[s.which]+'을 다시 찾아봐요.';
        if(Number.isFinite(s.pair[s.which][1]))return '처음으로 돌아가 '+labels[s.which]+'을 찾아봐요.';
        return age==='t1'?'처음과 끝에 같은 물건을 짚어요.':'처음과 끝에서 같은 물건을 짚어 두 순간을 남겨요.';
      }
      function controls(){
        const i=s.which;
        toggle.textContent=playing?'멈춤':t>=D?'다시 보기':t?'이어 보기':'재생';
        dialog.dataset.playing=String(playing);
        inspect.disabled=!done(i);inspect.textContent=done(i)?labels[i]+' · 두 순간 견주기':'두 순간 견주기';
        help.textContent=nextHint();
        picks.forEach((b,j)=>{
          const count=s.pair[j].filter(Number.isFinite).length;
          b.textContent=labels[j]+(count===2?' ✓':count?' ①':'');
          b.setAttribute('aria-pressed',String(j===choice));
          b.setAttribute('aria-description',['관찰 전','한 순간 기록','두 순간 기록'][count]);
        });
      }
      function draw(){
        if(!render)return;
        centers=render(t);
        if(choice>=0)mark(screen,centers[choice],choice);
        const text=t.toFixed(1);clock.textContent=text+' / 6초';seek.value=text;
        seek.setAttribute('aria-valuetext',text+'초 · '+(phase()===0?'처음':phase()===1?'끝':'움직이는 중'));
      }
      function stop(){
        cancelAnimationFrame(raf);raf=0;playing=false;controls();store();
      }
      function tick(now){
        if(!playing)return;
        if(!dialog.open||!dialog.isConnected||document.hidden){stop();return;}
        // 32ms 간격으로 그릴 때, 실제로 그린 시각만 보관한다. 멈춘 뒤 같은 프레임으로 복원해야 한다.
        const next=limit((now-from)/1000,0,D);
        if(now-frameAt>=32||next===D){
          t=next;frameAt=now;draw();
          if(Math.floor(t)!==saved)store();
        }
        if(t<D){raf=requestAnimationFrame(tick);return;}
        stop();status.textContent='천을 함께 잡았어요. '+(age==='t1'?'물건을 짚어요.':'끝 장면에서 무엇이 달라졌나요?');
      }
      function play(){
        if(playing||!render)return;
        if(t>=D)t=0;
        choice=-1;playing=true;controls();draw();
        status.textContent=opening[p.kilnLastClue]||'작업자가 손을 멈추면 동료는 어떻게 할까요?';
        from=frameAt=performance.now()-t*1000;raf=requestAnimationFrame(tick);
      }
      function jump(to){
        t=to;choice=-1;stop();draw();
        status.textContent=phase()===0?'처음 · 연장으로 흙을 다듬고 있어요.':
          phase()===1?'끝 · 두 사람이 천을 함께 잡았어요.':'시간 막대를 밀면 손과 물건이 어디로 갔는지 보여요.';
      }
      function watch(i){
        if(!render)return;
        stop();s.which=choice=i;
        const j=phase();
        if(j<0)status.textContent=['연장이 손에서 작업대로 옮겨 가요.','그릇이 놓일 자리를 눈으로 따라가요.','천이 두 사람 사이로 움직여요.'][i]+' 처음이나 끝을 눌러 봐요.';
        else{
          const prior=Number.isFinite(s.pair[i][j]);
          s.pair[i][j]=t;
          status.textContent=(prior?'다시 본 순간 · ':'')+stages[i][j];
        }
        draw();controls();store();
      }
      function point(e){
        if(!centers.length)return;
        const box=screen.getBoundingClientRect(),x=W*(e.clientX-box.left)/box.width,y=H*(e.clientY-box.top)/box.height;
        const distance=centers.map((a,i)=>Math.hypot((x-a.x)/[111,88,77][i],(y-a.y)/[62,66,79][i]));
        const i=distance.indexOf(Math.min(...distance));
        if(distance[i]<=(age==='t1'?1.24:1.06)){watch(i);return;}
        stop();choice=-1;controls();draw();
        status.textContent=y<238?'손에 든 것과 작업대 위를 살펴봐요.':
          x<330?'물그릇의 둥근 가장자리를 찾아봐요.':x<533?'사이에서 움직이는 푸른 천을 찾아봐요.':'손잡이가 달린 연장이 어디에 있나요?';
      }
      function review(){
        const i=s.which;if(!done(i))return;
        stop();film.hidden=true;reader.hidden=false;
        const note=el('p',{class:'kw-note',role:'status'});
        const source=linked?.item===i?linked:links[s.links[i]];
        const askAboutText=source?source.text:age==='t3'&&i!==0;
        const clue=source?source.question:askAboutText?'사람과 짐승에게 일어난 일':['작업대에 내려놓은 나무 연장','작업대에 남은 물그릇','서로 건네는 푸른 천'][i];
        const question=el('p',{class:'kw-task',id:'kw-source'},'어디에서 확인할 수 있나요? · '+clue);
        const back=button('그림으로',()=>{
          film.hidden=false;reader.hidden=true;inspect.focus({preventScroll:true});
        });
        function answer(text){
          if(text!==askAboutText){
            note.textContent=askAboutText?(source===links.ash?'두 그림에는 모세가 보이지 않아요. 출 9:10을 펼쳐 봐요.':'두 그림에는 짐승이 보이지 않아요. 출 9:10을 펼쳐 봐요.'):'본문에서 이 물건의 이름을 찾을 수 있을까요? 두 그림에 있는 물건이에요.';
            return;
          }
          s.learned[i]=true;
          if(linked?.item===i)s.links[i]=p.kilnLastClue;
          store();
          note.textContent=(source===links.ash?'모세가 날린 재는':'사람과 짐승에게 일어난 일은')+' 출 9:10에 있어요. '+labels[i]+'은 탐험대의 상상 그림에 나와요.';
        }
        const read=button('출 9:10 펼치기',()=>{book=true;dialog.close();});
        const sources=el('div',{class:'kw-options',role:'group','aria-labelledby':'kw-source'},button('상상 그림',()=>answer(false)),button('성경 말씀',()=>answer(true)));
        reader.replaceChildren(stills(s,i),el('div',{class:'kw-actions'},question,sources,note,el('div',{class:'kw-options'},back,read)));
        if(s.learned[i]&&source===links[s.links[i]])answer(askAboutText);
        else note.textContent=source?source.label+'에서 이어 보는 탐험대의 상상 그림이에요.':stages[i].join(' ');
        dialog.scrollTop=0;sources.firstElementChild.focus({preventScroll:true});
      }
      screen.addEventListener('click',point);
      seek.addEventListener('input',()=>jump(+seek.value));
      film.append(board,actions);reader.hidden=true;
      dialog.append(header,film,reader);slot.append(dialog);
      const pauseIfHidden=()=>{if(document.hidden&&playing)stop();};
      document.addEventListener('visibilitychange',pauseIfHidden,{signal:life.signal});
      window.addEventListener('pagehide',stop,{signal:life.signal});
      media.addEventListener('change',()=>{if(media.matches)stop();},{signal:life.signal});
      dialog.addEventListener('close',()=>{
        life.abort();stop();dialog.remove();
        if(entry.isConnected){entry.focus({preventScroll:true});entry.scrollIntoView({block:'nearest'});if(book)openBook('9:10');}
      },{once:true});
      openMediaDialog(dialog);
      render=studio(screen);draw();controls();
      status.textContent=opening[p.kilnLastClue]||'그림 속 물건을 짚거나 아래 이름을 골라 봐요.';
      if(!media.matches&&!p.kilnStudy)play();
    }
    return entry;
  }
  BO.kilnWindow={trigger,journal};
})();
