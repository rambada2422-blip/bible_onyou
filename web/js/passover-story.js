/* 『탐험대 이야기』 N2 · 기다리는 가족. 방 그림과 같은 문·등잔·차림을 참고해 그린 실시간 삽화.
 * 구절, 관찰경의 답안, 원정 보상은 여기서 쓰지 않는다. 시간은 초, 좌표는 방 안의 그림 단위다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const {sin,cos,PI}=Math,limit=(n,min,max)=>Math.min(max,Math.max(min,n));
  function ease(t,a,b){
    const u=limit((t-a)/(b-a),0,1);
    return u*u*(3-2*u);
  }
  function camera(t){
    const keys=[[0,605,407,1154],[1.1,648,443,1126],[2.5,967,791,1010],
      [3.45,1152,1000,1035],[4.25,1228,1011,951],[5.2,1314,841,883],
      [6.28,1396,527,817],[7.32,1248,368,807],[8.41,1202,357,908],[10,1201,348,904]];
    const index=keys.findIndex(a=>a[0]>=t);
    if(index<=0)return keys[index===0?0:keys.length-1].slice(1);
    const a=keys[index-1],b=keys[index],c=keys[Math.max(0,index-2)],d=keys[Math.min(keys.length-1,index+1)];
    const span=b[0]-a[0],u=(t-a[0])/span;
    // 매 지점의 진입 속도와 이탈 속도를 잇고, 방향이 바뀌면 감속한다.
    const tangent=(i,j,k,n)=>(j[n]-i[n])*(k[n]-j[n])<=0?0:(k[n]-i[n])/(k[0]-i[0]);
    return [1,2,3].map(n=>a[n]+(b[n]-a[n])*u*u*(3-2*u)+
      span*u*(1-u)*((1-u)*tangent(c,a,b,n)-u*tangent(a,b,d,n)));
  }
  function illustration(screen){
    const W=screen.width,H=screen.height,ctx=screen.getContext('2d');
    if(!ctx)return null;
    let g=ctx,seed=25824;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const paths=new Map();
    function path(d,fill,stroke,width=1){
      let p=paths.get(d);
      if(!p){p=new Path2D(d);if(paths.size<390)paths.set(d,p);}
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
      return p;
    }
    function line(d,color,width){path(d,null,color,width);}
    function oval(x,y,rx,ry,fill,angle=0,stroke,width=1){
      g.beginPath();g.ellipse(x,y,rx,ry,angle,0,PI*2);
      if(fill){g.fillStyle=fill;g.fill();}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
    }
    function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    function palette(gradient,colors){
      colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
      return gradient;
    }
    function paint(x1,y1,x2,y2,...colors){return palette(g.createLinearGradient(x1,y1,x2,y2),colors);}
    function light(x,y,r,...colors){return palette(g.createRadialGradient(x,y,0,x,y,r),colors);}
    function shadow(x,y,w,h,color,angle=0){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
      rect(-1,-1,2,2,light(0,0,1,color,'#22154300'));g.restore();
    }
    function bake(x,y,w,h,fn){
      const c=el('canvas',{width:w,height:h}),old=g;
      g=c.getContext('2d');g.translate(-x,-y);
      g.lineCap=g.lineJoin='round';fn();g=old;
      return ()=>g.drawImage(c,x,y);
    }
    function jar(x,y,s){
      g.save();g.translate(x,y);g.scale(s,s);
      shadow(15,0,140,30,'#140d23c7');
      path('M-31 -156 Q-24 -116 -46 -108 C-83 -94 -67 -15 -40 -3 Q-5 9 40 -4 C70 -19 74 -92 50 -108 Q23 -121 32 -156Z',
        paint(-72,-66,68,-74,'#4c1c19','#ca6234','#faab43','#8b3522','#3a1820'),'#431f1c',3);
      oval(0,-156,40,9,'#371820',0,'#d27738',6);
      for(const y of [-92,-86,-65,-57,-36])line('M-64 '+y+' q57 19 127 -2','#4b1d2173',3);
      line('M-32 -99 C-92 -157 -97 -71 -65 -64','#451c1e',13);
      line('M-37 -103 C-89 -149 -86 -79 -73 -74','#d67232',5);g.restore();
    }
    // 창밖은 뒤쪽 벽보다 천천히 지나간다.
    const outside=bake(-220,-170,1240,1510,()=>{
      rect(-220,-170,1240,1510,paint(0,100,0,1000,'#0c1638','#173353','#406776','#302338'));
      for(let i=0;i<55;i++)oval(random()*930,random()*582,1.6,1.3,'#f9f2d77c');
      for(let i=0;i<10;i++){
        const x=i*90-30,y=570-random()*165;
        rect(x,y,127,380,'#172a42');rect(x-4,y-7,139,13,'#375375');
        rect(x+10,y+30,19,32,i===4?'#eaa060':'#0c1a2b');
        rect(x+12,y+30,5,32,'#14182a');
      }
      path('M153 567 L437 493 462 545 412 559 411 892 150 892Z','#213046');
      path('M167 593 L407 525 409 860 164 882Z',paint(166,0,410,0,'#121e30','#374359'));
      for(let y=587;y<905;y+=29){
        line('M168 '+y+' l246 -42','#0a152733',2);
        for(let x=185;x<406;x+=87)rect(x+(y%3)*20,y-18-(x-185)*.175,2,30,'#101c2e55');
      }
      path('M503 912 L565 516 535 407 442 312 508 347 566 414 601 220 624 199 601 431 670 309 751 254 685 328 603 495 606 927Z','#111e2b');
      for(let i=0;i<158;i++){
        const a=random()*PI*2,r=Math.sqrt(random());
        oval(562+cos(a)*r*324,242+sin(a)*r*153,30*random()+9,5+random()*6,i%3?'#132837':'#1e4050',a);
      }
      rect(0,879,820,321,paint(0,879,0,1120,'#1e283d','#5e4443','#cd824d'));
      for(let i=0;i<62;i++)oval(random()*805,889+random()*236,4+random()*25,1.5,'#18153650');
    });
    function timber(x,y,w,h,angle){
      g.save();g.translate(x,y);g.rotate(angle);
      rect(12,5,w,h+8,'#47201d');rect(0,0,w,h,paint(0,0,w,0,'#9a4e28','#e59546','#b0602f','#864124'));
      rect(3,4,5,h-8,'#ffcc6b92');
      for(let i=0;i<w;i++){
        const x=random()*w,y=random()*h;
        line('M'+x+' '+y+'q'+(random()*12-6)+' 37 2 '+Math.min(h-y,20+random()*250),i%2?'#431c1b56':'#ffe0a947',random()*3);
      }
      oval(w*.39,h*.28,7,22,'#50241d',-.05,'#ffaa4e85',3);
      g.restore();
    }
    function mark(x,y,angle){
      g.save();g.translate(x,y);g.rotate(angle);
      path('M-47 -37 Q-4 -31 45 -40L44 35 Q14 31 -46 40Z','#722123');
      for(let i=0;i<44;i++){
        const y=random()*68-34;
        line('M-45 '+y+' q29 3 '+(64+random()*30)+' -3',i%3?'#5a1828a1':'#9e383585',1+random()*4);
      }g.restore();
    }
    const room=bake(-180,-160,2390,1680,()=>{
      rect(-180,-160,2390,1320,light(814,300,1160,'#f7b052','#bb6135','#803628','#482333','#271a2c'));
      for(let i=0;i<3600;i++){
        const x=random()*2110-100,y=random()*1260-130;
        oval(x,y,15*random()+3,random()*7+1,i%3?'#55212b10':'#ffd7901c',random()*PI);
      }
      rect(-160,1028,2320,460,paint(0,1028,0,1488,'#581e24','#bd6034','#7a3628','#382031'));
      rect(-160,1028,2310,460,light(828,1020,805,'#ffd277bd','#cc825950','#7b4c2c00'));
      g.clearRect(196,163,421,870);
      timber(123,128,96,918,.008);timber(587,132,98,905,-.012);
      timber(102,190,110,601,-PI/2+.036);
      mark(166,376,.01);mark(639,393,.02);
      g.save();g.translate(395,144);g.scale(2.1,1);mark(0,0,.04);g.restore();
      // 부조와 작은 벽감
      path('M1536 535V259Q1536 203 1586 199H1713V535Z',paint(1544,236,1696,406,'#2c1626','#4c2423','#a64628'),'#cb6930',8);
      jar(1622,514,1.21);
      rect(1524,532,215,20,'#a74b28');
      for(let i=0;i<380;i++)oval(random()*1900,1040+random()*420,1.6+random()*8,random()*2,i%3?'#58202950':'#ffe4975e',.14);
      jar(62,1082,1.55);jar(1739,1059,1.38);jar(721,1066,.64);
      shadow(1061,1110,580,105,'#4221338d');
      const rug=path('M280 1173L843 1107L1574 1436L356 1466Z','#6a2424');
      g.save();g.clip(rug);
      for(let j=0;j<140;j++){
        const x=176+j*10;
        line('M'+x+' 1100 l534 390',['#923d29','#62302c','#d78e43','#6a2e23','#1c4442','#752326'][j%6],8);
      }
      for(let i=0;i<180;i++)line('M232 '+(1170+2.4*i)+'l980 -104','#4420204f',1.3);
      for(let i=0;i<4;i++)line('M'+(827-8*i)+' 1107 l679 315',i%2?'#c98a3a':'#472021',5);
      for(let i=0;i<37;i++)line('M'+(783+i*18)+' '+(1120+i*8)+'l-15 6 36 16 13 -6','#d9a55777',3);
      g.restore();
      shadow(800,1029,356,44,'#5620247a');
      // 매단 등잔의 동심 그늘
      g.translate(108,0);
      rect(651,82,161,19,'#552019');
      line('M659 87 H804','#ef9846',6);
      line('M700 100 L762 100 694 170','#623422',12);
      for(let k=0;k<3;k++){
        const dx=[-46,5,45][k];
        for(let i=0;i<17;i++)oval(777+dx*i/16,100+i*10,3.3,6.1,null,.001-dx/170,'#5d251a',3);
      }
      oval(777,263,66,17,'#5e221b',0,'#ffa34b',4);
      path('M710 261Q774 279 841 262L816 295Q781 308 738 294Z',
        paint(712,0,841,0,'#661e1c','#ec7c25','#ffcc61','#87301e','#49191b'),'#58231b',3);
      line('M722 271Q784 286 832 271','#ffcf62',4);
      rect(762,295,31,10,'#6d281e');
    });
    function fire(t){
      const flicker=sin(t*9)+.7*sin(t*19+1.8)+.5*sin(24*t);
      g.save();g.translate(840,256);
      g.globalCompositeOperation='lighter';
      rect(-222,-222,444,444,light(0,-10,198+4*flicker,'#ffb8369e','#ff771835','#ff9d2600'));
      g.scale(1+flicker*.04,1-flicker*.04);
      path('M-16 0Q-29 -11 -4 -36 Q-1 -41 -5 -58Q20 -32 13 -9 Q8 2 -16 0Z','#ff9c29');
      path('M-8 -1Q-17 -9 0 -32Q19 -1 -8 -1','#fff2b2');
      g.restore();
    }
    const linen=(x0,x1,y=0)=>paint(x0,y,x1,y+30,'#ffdb95','#ffe0a6','#c68b54','#e5ae75','#a36041','#63323a');
    const brown=(x0,x1)=>paint(x0,0,x1,0,'#6d2518','#bf5c2c','#8b3e21','#461724');
    function lowerLeg(x,y,k,flip,tilt,raised=0){
      g.save();g.translate(x,y);g.scale(k*flip,k);g.rotate(tilt);
      g.save();g.globalAlpha=1-raised;
      shadow(-45,19,113,24,'#140f19f0',-.21);
      shadow(-83,30,62,12,'#1d1016e0',-.05);g.restore();
      path('M-58 -318 C-39 -231 -42 -198 -37 -134 L-29 -59 Q-28 -20 -60 -6L28 10 29 -69C27 -122 52 -194 40 -296Z',
        paint(-45,-132,38,-130,'#703329','#bf693d','#dfa060','#a45433','#743431'),'#57251e',3);
      path('M-42 -201Q-18 -185 42 -222L42 -322 -55 -300Z','#50231c65');
      line('M27 -125Q21 -60 16 -43','#ffc4857c',4);
      // 사용한 가죽의 닳은 테두리와 앞으로 벌어진 발가락
      path('M30 -40 Q40 -15 26 5 Q-74 48 -118 25Q-136 17 -117 1L-15 -30Z',
        paint(0,-24,0,37,'#682f20','#d47a33','#54211d','#361923'),'#39151c',4);
      path('M-30 -70 C-28 -36 -90 -42 -114 -9Q-129 12 -101 16Q-78 23 -55 9L23 -12Q39 -18 26 -62Z',
        paint(-116,9,18,-68,'#bc6237','#e08c4c','#aa522b','#8a412d'),'#682821',3);
      for(let i=0;i<5;i++){
        const x=-111+7*i,y=-13+6*i;
        oval(x,y,i===4?13:9,i===4?10:6,paint(x-12,y+1,x+7,y+3,'#fcc47c','#af5433'),-.14,'#883329',1.6);
        oval(x-4,y-2,3+i*.5,1.3+i*.34,'#fdbe86');
      }
      path('M-75 -40 Q-29 -31 -37 8L-59 16Q-48 -12 -94 -32Z',brown(-82,-38),'#49211b',3.3);
      line('M-85 -32Q-42 -17 -49 9','#ffc16c',3);
      path('M-31 -74 Q-15 -58 31 -73 L32 -56Q20 -40 -29 -52Z',brown(-32,34),'#56241f',3);
      path('M-72 19 Q-64 -31 -21 -64L-4 -56Q-42 -25 -44 12Z',brown(-72,-15),'#50221c',3.4);
      line('M-67 13Q-56 -20 -22 -54','#d59351',2.4);
      path('M-25 -44L-12 -53 -7 -41 -18 -33Z','#efae49','#6d3924',2);
      line('M-115 20Q-78 37 23 -3','#f8b464',3);
      g.restore();
    }
    function feet(t){
      const shift=ease(t,2.72,3.40),lift=sin(PI*shift);
      // 몸무게를 옮기기 전 반대편 발을 바닥에 둔다. 들어 올린 뒤 앞쪽부터 내려놓는다.
      for(const [x,y,k] of [[1240,1089,1.16],[1434,1084,1.12],[918,1114,.7],[1044,1103,.78]]){
        shadow(x+61,y+8,214*k,37*k,'#331323c0',-.08);
        shadow(x-13,y+7,162*k,23*k,'#1d1015bd',-.05);
      }
      lowerLeg(1434,1071,1.03,-1,-.02);
      lowerLeg(1278,1087,1.08,1,-.07);
      lowerLeg(1018,1090,.79,-1,.03);
      shadow(898-35*shift,1117,91,15,'#28142798');
      lowerLeg(942-37*shift,1089+22*shift-33*lift,.79,1,-.16*lift-.14,lift);
    }
    function adultRobe(t){
      const breath=sin(t*1.9),flutter=sin(2.7*t)*2+4*sin(PI*ease(t,5.5,6.5));
      g.save();g.translate(0,breath*2);
      // 옷자락 밑면과 빛을 받는 얇은 세로 주름
      const hem=path('M1198 538L1426 530Q1436 594 1453 653L1492 885Q1438 926 1338 909L1275 927Q1185 935 1125 884L1154 732Z',
        linen(1133,1492,745),'#713727',4);
      g.save();g.clip(hem);
      path('M1127 871Q1181 822 1256 615L1210 864L1207 936H1124Z','#92553776');
      path('M1337 573Q1345 694 1309 866L1260 940Q1307 613 1284 560Z','#8143329c');
      path('M1375 595Q1411 726 1395 894L1448 904Q1399 787 1418 740Z','#6f383698');
      path('M1239 622Q1248 653 1217 883L1254 773Z','#ffe2a072');
      path('M1341 650Q1357 731 1332 885L1363 845Z','#ffe7ad64');
      for(let i=0;i<29;i++){
        const x=1172+i*9.4,dx=(x-1303)*.46;
        g.beginPath();g.moveTo(x,577);g.quadraticCurveTo(x+dx*.31,746,x+dx+flutter,905);
        g.lineWidth=i%4?1.5:4;g.strokeStyle=i%3?'#ffe7aa45':'#994b2a56';g.stroke();
      }
      line('M1119 863Q1182 912 1259 908L1338 892 Q1419 912 1503 850','#7a3b27',9);
      line('M1119 879Q1182 928 1259 922L1338 906Q1419 926 1503 865','#ffd38b',8);
      line('M1119 847Q1182 896 1259 892L1338 876 Q1419 896 1503 834','#b4673e',5);
      g.restore();
      // 상체와 왼쪽 어깨의 짙은 접힘
      path('M1257 297Q1192 307 1128 369L1114 509Q1145 559 1194 573L1412 605 Q1438 533 1458 453L1490 381 Q1455 315 1374 305Z',
        linen(1114,1454,426),'#78412f',4);
      path('M1244 303L1270 425 1339 307 1340 209 1265 193Z',brown(1244,1363),'#763226',3);
      line('M1216 328 Q1247 419 1274 448L1368 311','#a15932',10);
      line('M1219 322Q1250 412 1275 441L1365 308','#fff2ba',5);
      path('M1168 341 Q1134 428 1232 541L1167 494 1155 551 1070 531 1068 420 Q1117 351 1168 341Z',linen(1084,1195,460),'#863f25',3);
      line('M1076 514L1154 531','#9d623a',6);
      line('M1078 521L1157 538','#fff1b4',5);
      path('M1188 551L1164 449Q1214 496 1227 518L1245 495 1236 568Z','#915338ab');
      path('M1330 524Q1382 490 1383 390L1460 421 1437 555Z','#67343aba');
      line('M1309 483Q1375 407 1372 366','#ffe09c',8);
      line('M1300 520Q1382 456 1393 389','#84413188',9);
      // 능직의 띠와 매듭
      path('M1171 508Q1300 538 1429 511L1436 590Q1292 613 1174 576Z',
        paint(0,516,0,597,'#672120','#c05729','#722022','#51131e'),'#521b1e',4);
      line('M1182 530 Q1309 560 1425 528','#f48d41',4);
      line('M1190 547 Q1305 593 1430 545','#58211f',8);
      line('M1181 565 Q1313 591 1430 572','#de7d37',4);
      g.save();g.translate(1254,559);g.rotate(.06+flutter*.011);
      path('M-26 7C-34 92 -71 138 -54 184L-8 180 4 70 19 152 61 143Q22 34 18 -2Z',
        paint(-35,0,46,0,'#6b2020','#cf5932','#6f1e23','#ab4021'),'#6b251d',3);
      for(let i=0;i<4;i++){
        rect(-52,145+i*7,45,i%2?2:5,'#ed9c46');
        line('M15 '+(120+i*5)+' l37 -11','#d88032',3);
      }
      for(let i=0;i<7;i++)line('M'+(-52+i*7)+' 183 l-2 17','#8a2620',4);
      path('M-32 -16Q-25 -44 19 -32L35 -14 Q41 16 8 26L-18 19Z',
        paint(-24,-31,25,29,'#df7037','#8a2a1f','#531521'),'#56181b',4);
      line('M-18 -22Q8 -12 5 14','#f48a47',3);
      line('M9 -26Q21 -21 24 5','#551f1e',6);g.restore();g.restore();
    }
    function grip(t){
      const lift=ease(t,5.18,5.96),tight=ease(t,5.88,6.36),settle=ease(t,6.36,6.73);
      const a=-.115+lift*.108-settle*.011;
      const height=624+44*lift-10*settle;
      return {a,x:1596+sin(a)*height,y:1095-cos(a)*height,tight};
    }
    function staff(t){
      const {a,x,y,tight}=grip(t);
      shadow(1610,1098,89,15,'#241321d8');
      g.save();g.translate(1596,1095);g.rotate(a);
      path('M-11 0Q-33 -324 -15 -530L-14 -764 C-28 -850 36 -879 82 -842Q104 -825 100 -791Q78 -776 75 -800C68 -837 2 -844 14 -772L13 -511 Q-5 -244 15 -7Q3 9 -11 0Z',
        paint(-20,-490,15,-488,'#6e3020','#c27327','#e29e4b','#682d1e','#361b20'),'#49241e',3);
      line('M-7 -715 Q5 -501 -13 -308L-4 -51','#f8c365',4);
      line('M-7 -773C-18 -842 29 -874 77 -838','#e2a34d',5);
      for(let i=0;i<13;i++){
        const y=-43-i*49,x=-7+4*cos(i*.3);
        oval(x,y,4+i%2,5+i%3,'#612819a5',.27);
        line('M'+x+' '+y+'q8 3 4 21','#f6ad477c',2);
      }
      g.restore();
      path('M1424 410L'+(x-24)+' '+(y+7)+'Q'+(x+54)+' '+(y+48)+' 1470 526 Q1405 569 1375 472Z',
        paint(1410,410,1459,526,'#fbb366','#c46b3d','#72332a'),'#662e21',4);
      path('M1367 340Q1414 362 1403 470L1367 501Q1404 485 1463 474L1493 449Q1489 346 1395 315Z',
        linen(1375,1489,366),'#853f2b',3);
      line('M1406 455Q1446 455 1481 420','#d69355',10);
      line('M1393 466Q1437 463 1485 432','#ffe09c',4.5);
      path('M1396 351 Q1432 443 1413 460L1459 451Z','#61292669');
      g.save();g.translate(x,y);g.rotate(a);
      path('M-35 -36 Q-17 -57 29 -50Q60 -42 45 17Q32 57 -28 43L-61 27Z',
        paint(-27,-36,10,33,'#bf7841','#d78649','#954030'));
      path('M-80 -18Q-60 -34 -30 -28L-21 37 -71 45Z',paint(-81,5,-27,-4,'#c46d4100','#cc7841','#ca753c'));
      for(let i=3;i>=0;i--){
        const shift=(1-tight)*(i*3+2)*sin(PI*ease(t,5.17,6));
        g.save();g.translate(6+i*2-shift,-29+20*i);
        const len=39-i*2+shift;
        path('M-'+len+' 1Q-'+len+' -12 -12 -14L22 -12C43 -10 34 17 15 13L-21 13Q-'+len+' 12 -'+len+' 1Z',
          paint(0,-12,1,14,'#ffba71','#c46d41','#843424'),'#733020',2.2);
        oval(-len+12,0,8,5,'#f8b587',-.16);g.restore();
      }
      g.rotate(-.10+tight*.08);
      path('M-62 -11Q-58 -42 -33 -50 Q-13 -63 6 -41 C20 -20 0 -17 -13 -25 Q-25 -33 -29 -17L-36 2Z',
        paint(-29,-55,-17,0,'#ffbc72','#d37941','#8c392c'),'#7f3926',2);
      oval(-3,-34,9,6,'#f6bb87',.45);g.restore();
    }
    function childRobe(t){
      const sway=sin(1.85*t)+2.8*ease(t,2.6,3.55);
      g.save();g.translate(2-sway*2,-sway);
      path('M962 533 Q877 549 858 592Q831 646 858 710L836 928Q912 961 970 943Q1071 956 1127 913L1090 720Q1134 630 1106 598Q1099 558 1043 543Z',
        paint(842,683,1119,667,'#a19250','#889558','#476448','#305142','#193d39'),'#302839',4);
      path('M860 674Q919 738 903 899L857 930 869 847 850 895Z','#264034aa');
      path('M973 795L1003 727 1009 850 995 925Z','#1c433d');
      path('M886 797 Q936 815 935 925L962 927 956 835Z','#a6a65c7b');
      line('M840 908Q952 959 1123 900','#bc9146',10);line('M839 918Q921 951 1125 910','#ebc67b',4);
      line('M850 884Q879 781 866 745M906 784Q948 831 948 896','#aa9f5f',5);
      path('M880 694Q964 740 1091 697L1099 744Q992 782 879 742Z',paint(877,698,1095,710,'#cc8a3d','#886331','#733e27','#402420'),'#492420',4);
      line('M885 733Q962 759 1094 738','#efa851',4);
      path('M956 504L946 564 994 630 1046 562 1039 510Z',paint(961,508,1017,608,'#a34728','#793026','#ad572e'),'#693529',4);
      path('M878 575Q925 553 956 536 C985 606 1040 615 1074 555 L1119 588 Q1093 640 1030 661 Q998 732 976 846L901 829 Q931 689 947 650 Q879 623 878 575Z',
        paint(865,688,1093,686,'#39717a','#467884','#24485c','#18304a'),'#1b3144',4);
      path('M893 560Q957 645 1066 586Q1040 641 935 620Z','#7eaca17b');
      line('M894 594Q959 674 1084 587','#183846',8);
      line('M948 659 Q921 752 912 824M1027 668 Q996 773 965 840','#c1904f',5);
      for(let i=0;i<7;i++){
        const x=905+i*11,y=830+2.5*i;
        line('M'+x+' '+y+'l-5 19','#23404b',5);
      }
      // 소매, 팔꿈치와 두 손으로 느슨하게 잡은 어깨 천
      path('M862 581Q806 627 835 710L910 694Q888 662 892 602Z',
        paint(818,634,909,600,'#c3b462','#728750','#3c5740'),'#304130',3);
      line('M838 696L901 683','#efbf69',5);
      path('M1090 573Q1146 600 1144 694L1085 706 1075 652Z',paint(1088,611,1132,626,'#608053','#254037'),'#23403c',4);
      path('M1136 695Q1131 744 1105 759Q1086 775 1048 734L1010 699 1038 658 1083 688Z',paint(1030,736,1143,679,'#723125','#ac4926','#d27b3c','#833126'),'#693022',3);
      path('M841 709Q864 787 927 751L1035 700 1006 660 910 704 900 692Z',
        paint(864,676,890,754,'#f1ae69','#bd6035','#6e3328'),'#622821',3);
      g.save();g.translate(1021,676+sin(t*2));g.rotate(-.52);
      path('M-45 -13L-12 -27 5 -39Q16 -43 16 -28L41 -25Q60 -22 52 2 L38 26Q20 36 -48 15Z',
        paint(1,-32,5,22,'#ffc87d','#c0673a','#984031'),'#783420',2);
      path('M-66 -6L-26 -19 -25 20 -65 16Z',paint(-65,0,-29,0,'#cc754200','#c97240','#c9703b'));
      for(let i=0;i<3;i++)line('M11 '+(-14+i*12)+'q21 1 36 8','#8b4326',2);
      g.restore();
      g.restore();
    }
    function eye(x,y,size,gaze,up,blink,man){
      g.save();g.translate(x,y);g.scale(size,size);
      shadow(-3,-9,40,29,'#803321a8');
      path('M-28 2Q-17 -20 8 -16Q24 -13 26 0Q11 -11 -28 2Z','#832c23a3');
      const open=1-.96*blink;
      g.save();g.scale(1,open);
      const shape=man?'M-27 0Q-7 -17 14 -10Q24 -6 26 0 C16 6 -5 14 -27 0Z':
        'M-28 4C-18 -17 11 -21 25 -4Q28 0 24 3C12 10 -10 15 -28 4Z';
      const clip=path(shape,paint(0,-17,0,10,'#ba735b','#ffefbf','#fbd6a3'));
      g.save();g.clip(clip);
      const px=4+gaze*7,py=up*6-1;
      oval(px,py,man?10.5:13.5,man?11.7:14.5,paint(px-7,py-8,px+4,py+13,'#261726','#4c261d','#ae6031'),0,'#35171b',2);
      oval(px+1,py-1,man?7.7:9.2,man?8:10,'#180e1b');
      oval(px+(man?4:-3),py-4,3.5,3.5,'#fff4c9');
      oval(px-(man?4:-4),py+3,1.4,1.35,'#ffc380');
      g.restore();
      line(man?'M-28 0Q-6 -18 16 -10L26 0':'M-32 1L-27 3 C-13 -19 14 -19 26 -1','#361a1d',4.6);
      line(man?'M-18 5Q2 14 13 6':'M-23 7Q-9 14 7 10','#753327',2.1);
      g.restore();
      if(blink>.18)line('M-27 0 Q-4 14 25 0','#411920',blink*4.5);
      line('M-18 14Q-1 20 15 12',man?'#8e422e':'#ffe2a0aa',2);
      g.restore();
    }
    function features(man,t){
      const look=ease(t,man?8.05:7.34,man?8.44:7.78);
      const soften=ease(t,8.42,9.71);
      const blinkAt=man?[1.15,6.81,9.02]:[.82,4.92,7.44,9.63];
      let blink=0;
      for(const a of blinkAt)blink=Math.max(blink,ease(t,a,a+.065)*(1-ease(t,a+.092,a+.203)));
      const gaze=(man?-.5:-.95)+(man?1.36:1.79)*look;
      const up=man ? .16+look*.56:.08-look*.85;
      // 두 눈은 각막 반사광을 남기고, 가까운 눈과 먼 눈의 크기와 눈썹 기울기를 다르게 둔다.
      eye(-14,-4,man ? .99:1.09,gaze,up,blink,man);
      eye(56,-6,.76,gaze,up,blink,man);
      g.save();g.translate(-15,-31-3*look-2*soften);
      g.rotate((man ? .026:-.14)+.03*soften);
      path(man?'M-37 4Q-18 -17 28 -6L32 5C16 11 -6 -5 -37 4Z':'M-38 3Q-15 -12 18 -5L27 0Q25 4 13 4 Q-19 -4 -38 3Z','#382020');
      line('M-25 -3Q-7 -9 19 -3','#67322a',2);
      g.restore();
      g.save();g.translate(53,-34-4*look);g.rotate(.1-.09*look);
      path('M-18 -2 Q-5 -11 18 -4 L26 3 Q7 -2 -14 6Z','#401d1c');g.restore();
      // 콧등의 밝은 면, 콧볼의 짧은 그림자
      path(man?'M25 -20 Q32 16 48 26 Q41 38 17 35 L13 27Q31 22 25 -20Z':'M27 -13 Q28 10 39 18 Q33 29 15 25 Q23 15 27 -13Z',
        paint(18,15,44,8,man?'#a64726':'#bd5b36','#f4a65c','#ffd182'));
      line(man?'M30 8Q41 20 47 26Q44 33 32 34 M30 37Q22 29 17 34':'M35 19Q35 25 27 25M14 24 Q17 29 20 26','#8d3b2b',2.7);
      if(man){
        path('M30 37Q9 26 -11 50L-24 61Q0 54 30 45Q58 56 69 58 L62 40Q46 30 30 37Z','#582720');
        for(let i=0;i<6;i++)line('M'+(19+2*i)+' 37 q-8 2 -31 '+(12+i),'#984a2d8f',1.6);
      }
      g.save();g.translate(man?23:20,man?57:48);
      const lift=soften*(man?6:7);
      path('M-25 '+(-lift)+'Q-6 0 2 -3 Q12 0 22 '+(-lift*.6)+'Q4 15 -25 '+(-lift)+'Z',man?'#bc6743':'#d97954');
      line('M-26 '+(-lift)+' Q-5 5 23 '+(-lift*.73),'#652523',3.2);
      line('M-6 9Q2 12 10 8','#ffc78b',2.4);
      g.restore();
    }
    function ear(x,y,s){
      g.save();g.translate(x,y);g.scale(s,s);
      path('M12 -22 C-20 -43 -39 -21 -22 17 C-8 49 10 38 15 22Z',
        paint(-29,-23,10,20,'#eb9f60','#9b402d','#ce7251'),'#6e2d23',3);
      line('M-17 2Q-23 -17 -12 -17Q4 -18 3 8Q-9 1 -6 19','#7d342a',4);
      g.restore();
    }
    function father(t){
      // 아버지는 왼쪽 아래를 향한다. 발·어깨는 고정하고 목과 관절만 부드럽게 기울인다.
      const nod=sin(PI*ease(t,8.60,9.55)),down=ease(t,8.09,8.83);
      g.save();g.translate(1298-6*down,231+sin(t*1.9)*2+8*nod);
      g.scale(-1.12,1.12);g.rotate(-.03+.20*down+.085*nod);
      path('M-62 -89C-144 -90 -105 58 -152 137L-110 174Q-61 142 -39 26Z',
        paint(-142,-81,-57,100,'#c59374','#9d6042','#542a31'),'#542522',3);
      path('M-94 -63Q-76 -132 18 -110 Q97 -89 82 -4L78 50Q68 109 8 113C-31 111 -84 67 -94 14Z',
        light(50,-16,159,'#ffd080','#d98246','#a54c33','#652834'),'#562725',3);
      path('M-77 7Q-67 14 -53 58 Q-24 46 -9 64Q9 80 40 74L55 81 Q35 116 -3 109L-67 73Z','#8039248c');
      path('M-65 -76Q-39 -44 34 -52L77 -41 75 -67 36 -99Z','#78302264');
      shadow(-17,26,48,21,'#f1885d7f');
      line('M43 -20Q64 -33 72 -24M61 17L74 13','#ffcf86',2);
      path('M-95 -57Q-112 -107 -69 -124Q-8 -152 63 -117L87 -69Q62 -69 51 -83 Q19 -53 -38 -66L-48 -12 -64 9 -82 0Z','#311b20');
      ear(-80,8,.99);
      path('M-72 -18L-51 -26 Q-47 32 -16 46C-8 50 -1 46 13 42L13 52 Q-16 67 7 72Q39 80 59 60 L76 24 Q78 81 57 103 L54 96 Q41 121 9 121 C-20 121 -55 101 -63 77 L-59 76Q-73 41 -72 -18Z',
        paint(-71,29,66,66,'#321d24','#4c221e','#301a1c','#612b1f'),'#50221f',2);
      for(let i=0;i<26;i++){
        const x=-60+i*4.3,y=62+29*sin(i/25*PI);
        line('M'+x+' '+y+'q1 9 9 16',i%3?'#924a2e54':'#2a1421aa',2.3);
      }
      features(true,t);
      const band=paint(108,-115,-120,-58,'#fff0b1','#e9ab64','#a96847','#623439');
      path('M-119 -49Q-127 -112 -63 -135 Q17 -170 81 -117 Q94 -107 98 -83Q52 -59 18 -65Q-49 -43 -81 -24Z',band,'#5d2f26',4);
      path('M-95 -56Q-26 -109 81 -116L95 -94Q10 -94 -97 -27L-107 -33Z',
        paint(69,-126,-63,-19,'#fff3c5','#ffe1a0','#c7834f','#8c4533'),'#794329',2);
      path('M-84 -119Q-14 -103 88 -70L91 -93 Q14 -128 -54 -139Z',band,'#a05b34',2);
      line('M-101 -61Q-52 -107 11 -101M25 -123Q66 -118 80 -103','#ffd688',5);
      line('M-95 -51Q-30 -90 18 -93 M-94 -83Q-48 -99 -26 -96','#843624',4);
      path('M-125 -51Q-112 -69 -76 -61L-64 -32Q-91 -17 -109 -25Z','#985234','#51201f',3);
      g.restore();
    }
    function child(t){
      const turn=ease(t,7.21,8.15),tilt=sin(1.85*t),lift=sin(PI*ease(t,7.53,8.64));
      g.save();g.translate(983+tilt*2+turn*9,469+tilt*2-lift*4);
      g.rotate(.08-.36*turn);
      g.scale(1.04,1.04);
      path('M-92 -61Q-150 9 -54 75Q-4 91 67 46 Q111 -78 31 -99Z','#412025');
      const skin=light(18,-12,127,'#ffe09a','#f4a45e','#b15437','#70302c');
      path('M-80 -36Q-47 -114 37 -86Q87 -66 82 -29 Q79 -14 87 4 Q94 31 73 59Q55 90 19 90 Q-17 92 -51 57 L-76 38Z',skin,'#6e3025',3);
      const lightSide=light(-54,-9,94,'#fda863','#ed975c7e','#f4914f00');
      oval(-24,0,54,55,lightSide);
      shadow(-22,28,44,22,'#de694da8');
      shadow(65,21,29,21,'#ec765097');
      ear(-77,12,1);
      path('M-91 -55Q-71 -109 -31 -109L43 -121Q107 -82 84 -35Q59 -38 52 -63Q42 -40 22 -44L20 -60Q-8 -34 -42 -51Q-39 -26 -63 -16L-64 4 -77 10Z',
        paint(-84,-66,26,-46,'#7b3b26','#351e23','#2f1820'),'#351920',3);
      // 머리카락의 넓은 덩어리마다 따로 비치는 등잔빛
      for(let i=0;i<17;i++){
        const theta=3.13+i*.176;
        const x=-9+95*cos(theta)+6*sin(i*11),y=-24+87*sin(theta)+7*cos(i*4)-(i>12?(i-12)*3:0);
        const r=i>=15?19:19+(i*17)%14;
        oval(x,y,r,r*.94,light(x-17,y-14,r*1.5,'#804029','#432121','#271522'));
        line('M'+(x-r*.9)+' '+(y+2)+'q-3 -20 17 -23',i<8?'#d97b3bb5':'#99533177',3);
        line('M'+(x-r*.54)+' '+(y-11)+'q11 -13 29 -8','#b3643655',2);
      }
      g.translate(-5+7*turn,4);
      features(false,t);
      for(const [x,y] of [[-43,18],[-31,20],[-36,24],[57,16],[64,18]])oval(x,y,1.7,1.4,'#ae5036');
      g.restore();
    }
    function shoulder(t){
      const rest=ease(t,7.7,8.27),y=596+sin(t*1.85)*1.7+rest*4;
      // 어른의 팔뚝은 어깨 뒤로, 손끝은 옷자락 위로 지나간다.
      g.save();g.translate(1098,y);g.rotate(.20-.055*rest);
      path('M-29 -80L35 -67Q38 -44 34 -20 Q34 9 15 20 L-47 14 Q-64 -4 -36 -23L-24 -48Z',
        paint(-8,-58,33,9,'#c5703c','#df9458','#8b412b'),'#632729',3);
      path('M-44 -100L38 -83 37 -59 -44 -75Z',linen(-37,31,-90),'#783729',2);
      line('M-43 -83L36 -67','#985532',5);
      for(let j=0;j<4;j++){
        g.save();g.translate(-49+j*17,-9+Math.abs(1-j)*3);g.rotate(.25-.05*j);
        const len=30-j*4+2*rest;
        path('M-9 -8Q-6 -20 5 -14L10 '+len+'Q0 '+(len+15)+' -8 '+len+'Z',
          paint(-9,-2,10,0,'#b45c30','#faad67','#9e4b30'),'#76311c',2);
        oval(1,len-3,4,5,'#fac08d');
        g.restore();
      }
      g.restore();
    }
    const table=bake(-288,683,1030,682,()=>{
      shadow(260,1214,542,82,'#1f1028dc');
      for(const x of [82,520]){
        path('M'+x+' 914l-32 335q32 9 71 2l31 -329Z',brown(x-18,x+60),'#411d22',4);
      }
      oval(215,974,494,125,'#4a2225');
      oval(216,932,499,125,paint(0,858,0,1054,'#e39447','#ab5529','#81361c'),0,'#572521',8);
      for(let j=0;j<44;j++)oval(335+random()*235,880+random()*118,14*random(),1.6,'#541e204c');
      oval(496,944,154,35,'#4a1c1aaa');
      oval(481,920,156,41,'#a3481b',0,'#dd9140',8);
      oval(484,908,143,36,'#6c2c1d');
      for(let i=0;i<49;i++){
        const a=random()*6.28;
        oval(490+cos(a)*random()*106,891+sin(a)*13,36,9,['#a4a449','#777f36','#585923','#3e4a21'][i%4],a*.9);
      }
      oval(102,926,209,58,'#7f2919',0,'#ef9251',9);
      oval(118,908,179,51,paint(0,855,0,968,'#f5bd64','#ffcf7b','#b05b24'));
      for(let i=0;i<99;i++){
        const a=random()*6.28,r=Math.sqrt(random());
        oval(119+155*r*cos(a),903+41*r*sin(a),random()*14,3,'#9a391a91');
      }
    });
    // 정지한 붓결과 색 입자를 한 번 만든 뒤 같은 원근 좌표로 합성한다.
    const grain=el('canvas',{width:300,height:300});
    const noise=grain.getContext('2d'),data=noise.createImageData(300,300);
    for(let i=0;i<data.data.length;i+=4){
      const n=Math.floor(255*random());
      data.data.set([n,n,n,48],i);
    }
    noise.putImageData(data,0,0);
    const paper=ctx.createPattern(grain,'repeat');
    const edge=light(W/2,H*.50,W*.625,'#1f163300','#34133408','#1c10275e','#0d112b99');
    paths.clear();
    return function render(t){
      const [cx,cy,w]=camera(t),scale=W/w;
      function layer(z,draw){
        const k=scale*z;
        g.save();
        g.translate(W/2-scale*(cx-1070)*z,H/2-scale*(cy-738)*z);
        g.scale(k,k);g.translate(-1070,-738);
        draw();g.restore();
      }
      g.lineCap=g.lineJoin='round';
      rect(0,0,W,H,'#281723');
      layer(.73,outside);
      layer(.93,()=>{room();fire(t);});
      layer(1,()=>{
        feet(t);adultRobe(t);staff(t);father(t);childRobe(t);shoulder(t);child(t);
      });
      layer(1.14,table);
      const k=sin(13*t)+sin(5.33*t+1)+sin(8.17*t);
      g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.115+k*.009;
      rect(0,0,W,H,paint(0,0,W,H,'#ff9a3c','#eb792e57','#ff8f1800'));g.restore();
      g.save();g.globalCompositeOperation='soft-light';rect(0,0,W,H,paper);g.restore();
      rect(0,0,W,H,edge);
      const shift=grip(t);
      const bounds={foot:[1190,1077,773,160],waist:[1307,564,284,120],hand:[shift.x,shift.y,130,173]};
      const targets={};
      for(const [key,[x,y,width,height]] of Object.entries(bounds)){
        targets[key]=[(x-cx)/w+.5,(y-cy)/w*1.5+.5,width/w,height/w*1.5];
      }
      return targets;
    };
  }
  const TIMES=[0,3.82,5.92,6.34,10];
  const KEYS=['door','foot','waist','hand','family'];
  const LINES=['이미 표식이 있는 문 안쪽이에요.','어른과 아이가 신을 신었어요.','옷 위로 띠를 단단히 맸어요.',
    '손으로 지팡이를 고쳐 쥐어요.','아이와 어른이 서로 눈을 맞춰요.'];
  const LABELS=['문','신','띠','지팡이','가족'];
  const PARTS=['foot','waist','hand'];
  function button(label,onClick,cls){
    return el('button',{type:'button',class:cls,on:{click:onClick}},label);
  }
  function entry(room,rest,resume){
    const trigger=button('가족이 기다리는 밤 · 10초',open,'po-night-open');
    trigger.setAttribute('aria-haspopup','dialog');
    function update(){
      const selected=room.familyStory?.seen;
      const list=PARTS.filter(k=>Array.isArray(selected)&&selected.includes(k));
      const headline=el('b',{},'가족이 기다리는 밤 · 10초');
      if(app.state.tier==='t1'){
        const label='가족이 기다리는 밤 · 10초 · 선택 · 탐험대 이야기';
        trigger.title=label;
        trigger.setAttribute('aria-label',label+(list.length?' · 살핀 차림 '+list.map(k=>LABELS[KEYS.indexOf(k)]).join(' · '):''));
        trigger.classList.add('po-night-small');
        trigger.replaceChildren(el('span',{'aria-hidden':'true'}),el('b',{},'가족'));
        return;
      }
      trigger.replaceChildren(el('span',{'aria-hidden':'true'},'▶'),el('span',{},headline,
        el('small',{},list.length?'살핀 차림 · '+list.map(k=>LABELS[KEYS.indexOf(k)]).join(' · '):'선택 · 탐험대 이야기')));
    }
    function open(){
      if(document.querySelector('.po-night[open]'))return;
      rest();
      const state=room.familyStory&&typeof room.familyStory==='object'&&!Array.isArray(room.familyStory)?room.familyStory:{};
      const saved=new Set(PARTS.filter(k=>Array.isArray(state.seen)&&state.seen.includes(k)));
      // 그림에서 먼저 본 차림도 테두리로 표시한다. 이야기에서 짚어도 원화의 세 단서를 채우지 않는다.
      const earlier=new Set(PARTS.filter(k=>room.attire?.[k]||
        (Array.isArray(room.kitNotes)&&room.kitNotes.includes(k))));
      const controller=new AbortController(),signal=controller.signal;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)');
      const prior=Number.isFinite(state.time);
      let time=prior?limit(state.time,0,10):reduced.matches?10:0;
      let running=false,frame=0,from,base,selected=KEYS.includes(state.focus)?state.focus:null;
      let lastSaved=-1,closed=false;
      const dialog=el('dialog',{class:'po-night','aria-labelledby':'night-title'});
      // 8~10세: 이야기가 끝나면(멈춘 그림 포함) 앞으로 가는 '방으로'를 진하게, '다시 보기'는 옅게 한다 (passover-story.css, 아이 흉내 15판에서 찾음).
      if(app.state.tier==='t1')dialog.toggleAttribute('data-young',true);
      const close=button('건너뛰기',()=>dialog.close(),'night-close');
      const title=el('h2',{id:'night-title'},'가족이 기다리는 밤');
      const header=el('header',{},el('div',{},el('small',{},'『탐험대 이야기』 · 무음'),title),close);
      // 좁은 화면에서는 2배 안팎의 선명도를 유지하면서 매번 합성하는 픽셀 수를 줄인다.
      const width=limit(Math.round(innerWidth/3)*6,720,1080);
      const picture=el('canvas',{width,height:width*2/3,role:'img','aria-label':'등잔불 아래에서 신을 신고 지팡이를 든 어른과 아이가 서로를 봅니다.'});
      const scene=el('div',{class:'night-scene'},picture);
      const draw=illustration(picture);
      const stage=el('div',{class:'night-stage'},scene);
      const actions=el('div',{class:'night-controls'});
      const toggle=button('잠깐 멈춤',()=>{if(running)pause();else play();},'night-toggle');
      const home=button('방으로',()=>dialog.close(),'night-home');
      const counter=el('span',{class:'night-time','aria-hidden':'true'});
      const track=el('input',{type:'range',min:0,max:1000,step:1,value:0,'aria-label':'기다리는 가족 · 장면 위치'});
      const tip=el('p',{class:'night-tip',role:'status'});
      const tabs=el('div',{class:'night-tabs',role:'group','aria-label':'멈추고 가까이 보기'});
      const buttons=KEYS.map((key,i)=>{
        const control=button(LABELS[i],()=>pick(key,true),'night-tab');
        control.setAttribute('aria-label',LABELS[i]+' 장면 보기');
        tabs.append(control);return control;
      });
      const objects=PARTS.map(key=>{
        const control=button('',()=>pick(key,false),'night-object');
        control.tabIndex=-1;
        control.hidden=true;
        control.setAttribute('aria-label','그림 속 '+LABELS[KEYS.indexOf(key)]+' 살펴보기');
        scene.append(control);return control;
      });
      const text=el('p',{class:'night-seen'});
      const seek=el('div',{class:'night-seek'},track,counter);
      actions.append(seek,el('div',{class:'night-play'},toggle,home),tip,tabs,text);
      dialog.append(header,el('div',{class:'night-view'},stage,actions));
      function save(){
        state.time=Math.round(time*1000)/1000;state.seen=[...saved];state.focus=selected;
        room.familyStory=state;lastSaved=Math.floor(time);app.save();
      }
      function display(){
        const names=PARTS.filter(k=>saved.has(k)||earlier.has(k)).map(k=>LABELS[KEYS.indexOf(k)]);
        text.textContent=names.length?'살핀 차림 · '+names.join(' · '):'그림 속 물건이나 위 단추를 눌러 보세요.';
        buttons.forEach((b,i)=>{
          b.dataset.known=String(saved.has(KEYS[i])||earlier.has(KEYS[i]));
          b.setAttribute('aria-pressed',String(KEYS[i]===selected));
        });
        toggle.textContent=running?'잠깐 멈춤':time>=10?'다시 보기':time>0?'이어 보기':'재생';
        toggle.disabled=!draw;
        dialog.dataset.playing=String(running);
        dialog.toggleAttribute('data-ended',!running&&time>=10);
        close.textContent=running?'건너뛰기':'닫기';
        if(selected)tip.textContent=LINES[KEYS.indexOf(selected)];
        else if(reduced.matches&&!running)tip.textContent='멈춘 그림이에요. 보고 싶은 장면을 골라요.';
        else tip.textContent=running?'신과 띠, 지팡이를 찾아보세요.':'어느 모습을 다시 볼까요?';
      }
      function paintFrame(){
        const boxes=draw?.(time);
        objects.forEach((control,i)=>{
          const key=PARTS[i],box=boxes?.[key];
          if(!box)return;
          const [x,y,w,h]=box;
          control.hidden=x-w/2<-.01||x+w/2>1.01||y-h/2<-.01||y+h/2>1.01;
          if(control.hidden)return;
          Object.assign(control.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
          control.dataset.known=String(saved.has(key)||earlier.has(key));
          control.setAttribute('aria-pressed',String(selected===key));
        });
        track.value=String(Math.round(time*100));
        const seconds=Math.floor(time);
        const position='0:'+String(seconds).padStart(2,'0')+' / 0:10';
        if(counter.textContent!==position){
          counter.textContent=position;
          track.setAttribute('aria-valuetext',seconds+'초 / 10초');
        }
      }
      function freeze(){
        cancelAnimationFrame(frame);running=false;
      }
      function pause(){
        freeze();display();save();
      }
      function pick(key,seekTo){
        freeze();selected=key;
        if(PARTS.includes(key))saved.add(key);
        if(seekTo)time=TIMES[KEYS.indexOf(key)];
        paintFrame();display();save();
      }
      function tick(now){
        if(!running)return;
        if(!dialog.isConnected||!dialog.open){finish();return;}
        if(document.hidden){pause();return;}
        from??=now;
        time=Math.min(10,base+(now-from)/1000);
        paintFrame();
        if(time>=10){selected='family';pause();return;}
        if(Math.floor(time)!==lastSaved)save();
        frame=requestAnimationFrame(tick);
      }
      function play(){
        if(!draw)return;
        freeze();from=null;selected=null;
        if(time>=10)time=0;
        base=time;running=true;paintFrame();display();
        frame=requestAnimationFrame(tick);
      }
      function finish(){
        if(closed)return;
        closed=true;freeze();controller.abort();save();
        dialog.remove();update();
        if(trigger.isConnected){resume();trigger.focus({preventScroll:true});}
      }
      track.addEventListener('input',()=>{
        freeze();time=Number(track.value)/100;selected=null;paintFrame();display();
      });
      track.addEventListener('change',save);
      const hide=()=>{if(running)pause();};
      document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();},{signal});
      for(const event of ['pagehide','blur'])window.addEventListener(event,hide,{signal});
      reduced.addEventListener('change',()=>{if(reduced.matches)hide();},{signal});
      dialog.addEventListener('close',finish,{once:true});
      document.body.append(dialog);dialog.showModal();
      if(draw&&!prior&&!reduced.matches)play();
      else {paintFrame();display();}
      if(!draw)tip.textContent='그림을 열 수 없어요. 아래 단추로 내용을 읽어 보세요.';
      toggle.focus({preventScroll:true});
    }
    update();return trigger;
  }
  BO.passoverStory={entry};
})();
