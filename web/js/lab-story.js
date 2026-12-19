/* N7 · 최현 박사가 받은 사진. 세 부품을 조립하고 사진을 건넨 뒤에만 열리는 탐험대 이야기.
 * 원본 사진의 좌표를 읽어 바로 그린다. 재생 시간이나 사진 자료를 저장하지 않는다. */
(function(){
  'use strict';
  const duration=10,rad=Math.PI/180;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  function between(t,a,b){
    const x=clamp((t-a)/(b-a));
    return x*x*x*(10-15*x+6*x*x);
  }
  const surface=(w,h)=>{
    const node=document.createElement('canvas');node.width=w;node.height=h;return node;
  };
  // 기계의 나사·접촉한 손·종이마다 같은 빛 방향을 쓴다.
  function pen(c){
    c.lineJoin=c.lineCap='round';
    function fill(ink,line,width){
      if(ink){c.fillStyle=ink;c.fill();}
      if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
    }
    function path(data,ink,line,width=1){
      const shape=new Path2D(data);
      if(ink){c.fillStyle=ink;c.fill(shape);}
      if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(shape);}
    }
    function oval(x,y,rx,ry,ink,line,width=1){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(ink,line,width);
    }
    // 고침 102 (12-19): iOS·iPadOS 16 전 사파리에는 canvas roundRect가 없다. 없으면 네모로 그린다 (river-map.js와 같은 방식).
    function rect(x,y,w,h,r,ink,line,width=1){
      c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);fill(ink,line,width);
    }
    function arc(x,y,r,a,b,color,width=1){
      c.beginPath();c.arc(x,y,r,a*rad,b*rad);fill(null,color,width);
    }
    function stops(gradient,inks){
      inks.forEach((ink,i)=>gradient.addColorStop(i/(inks.length-1),ink));return gradient;
    }
    const grad=(x,y,X,Y,...inks)=>stops(c.createLinearGradient(x,y,X,Y),inks);
    const glow=(x,y,r,...inks)=>stops(c.createRadialGradient(x,y,1,x,y,r),inks);
    function line(x,y,X,Y,ink,width=1){
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);fill(null,ink,width);
    }
    return {path,oval,rect,arc,grad,glow,line};
  }
  // 첫 화각 밖의 책상까지 그려 두어 시선이 옆으로 옮겨 가도 원본 크기와 결이 유지된다.
  function table(){
    const wood=surface(1970,1120),c=wood.getContext('2d',{alpha:false});
    const {path,oval,rect,grad,glow,line}=pen(c);
    c.translate(1230,560);
    rect(-1230,-560,1970,1120,0,grad(-900,-260,350,460,'#744135','#a96039','#9d5736','#7d422c'));
    let seed=39;
    function next(){seed=seed*16807%2147483647;return seed/2147483647;}
    // 나뭇결을 따라 밝고 어두운 선과 자연스러운 옹이.
    for(let i=-6;i<=5;i++){
      const y=i*113;
      rect(-1230,y,1970,110,1,i%2?'#ffd8790c':'#36172011');
      line(-1230,y,740,y,'#331b1c89',3);
      line(-1230,y+2,740,y+2,'#ffc67755',1.4);
      for(let j=0;j<76;j++){
        const x=next()*2250-1600,v=y+next()*107+4,len=60+next()*700;
        c.beginPath();c.moveTo(x,v);c.bezierCurveTo(x+50,v+next()*14-7,x+len-70,v-next()*12+6,x+len,v+2);
        c.strokeStyle=j%3?'#2a141822':'#ffcb851f';c.lineWidth=.55+next()*1.6;c.stroke();
      }
      for(let j=0;j<3;j++){
        const x=next()*1900-1190,v=y+next()*55+30;
        for(let r=2;r<=6;r++)oval(x,v,5.1*r,1.2*r,r===3?'#69322263':null,'#36262936',1.2);
      }
    }
    // 연구 노트의 둥근 금색 표지와 연필 설계도.
    c.save();c.translate(173,-281);c.rotate(.153);
    rect(-242,-156,551,368,18,'#341b18a4');rect(-245,-174,540,360,17,'#492026','#e4a956',3);
    rect(-239,-168,528,347,15,'#814737','#331820',3);
    for(let i=6;i>=0;i--)rect(-225+i,-158+i*2,499,312,6,'#dcb274','#815440',1);
    rect(-224,-156,498,309,7,grad(-224,-10,281,-15,'#e5c38c','#f6dfae','#b89164','#ebca8c','#f5dda1'));
    line(19,-158,19,152,'#8b6943',2);
    for(let j=-150;j<=146;j+=18)line(-220,j,272,j,'#566e6528',.9);
    for(let j=-210;j<=271;j+=18)line(j,-150,j,146,'#4b7c7e27',.9);
    for(const [x,y,r] of [[-103,-23,82],[153,40,69],[153,-63,29]]){
      oval(x,y,r,r,null,'#70573c',1.6);oval(x,y,r-8,r-8,null,'#977650',1);
      oval(x,y,r*.27,r*.27,null,'#8b583f',2);
      line(x-r-9,y,x+r+10,y,'#70604f',1);line(x,y-r-9,x,y+r+10,'#70604f',1);
      for(let a=0;a<24;a++){
        const X=Math.cos(15*a*rad),Y=Math.sin(15*a*rad);
        line(x+X*(r-6),y+Y*(r-6),x+X*(r+5),y+Y*(r+5),'#514634',1.3);
      }
    }
    line(-102,-22,150,38,'#ad5738',2);line(-102,-23,157,-58,'#ad5738',2);
    path('M-151 145L-120 250L-108 228L-82 239L-115 140Z','#ac392c');
    c.restore();
    // 2B 연필과 작은 황동 자.
    c.save();c.translate(375,67);c.rotate(.285);
    rect(-2,-159,60,495,4,'#381f1f82');rect(-8,-168,60,496,6,grad(-10,-60,60,-20,'#976030','#ecc381','#ac6c3b'));
    for(let j=0;j<68;j++)line(-7,j*7-159,j%5?4:16,j*7-159,'#473428',1.1);
    oval(28,300,7,7,'#4c2c1e','#ffd685',2);
    c.rotate(.085);
    rect(-53,-140,24,396,5,'#2e172864');
    rect(-60,-150,21,393,4,'#175558');rect(-56,-149,7,392,1,'#488d83');
    rect(-60,215,21,22,1,'#cda573','#774b2b');line(-60,221,-39,221,'#9b683b',2);
    path('M-60 -150L-49 -193L-39 -150Z','#eabe84');path('M-52 -181L-49 -193L-46 -181Z','#2f2524');
    c.restore();
    // 기계 아래 가죽 받침과 눈금.
    c.save();c.translate(-560,-4);c.rotate(-.105);
    rect(-447,-463,757,913,54,'#39161d94');rect(-456,-478,754,910,50,'#1a3e41','#9b6a3c',7);
    c.setLineDash([8,6]);rect(-440,-462,724,880,40,null,'#d0b1768e',2);c.setLineDash([]);
    for(let i=0;i<32;i++)line(-391,i*22-380,208,i*22-380,'#fff6bd0d');
    oval(19,40,261,305,'#142129c9');
    oval(0,0,254,295,grad(-219,-245,172,260,'#ffda86','#ad6425','#5e3927','#bc792f'),'#542d25',4);
    oval(-1,-9,244,283,grad(-165,-253,110,235,'#fff2b2','#d9a24a','#a45823','#d29132'),'#f6c565',3);
    oval(-1,-8,230,269,null,'#fee99d85',2);
    for(let i=0;i<42;i++){
      const a=i*2*Math.PI/42,x=230*Math.cos(a),y=269*Math.sin(a)-8;
      oval(x+1,y+1,4,4,'#814d2b');oval(x,y,3.2,3.2,'#edc77e');
    }
    path('M-245 -63 Q-370 -42 -252 56 M245 -63 Q370 -42 252 56',null,'#563528',22);
    path('M-245 -68 Q-370 -47 -252 51 M245 -68 Q370 -47 252 51',null,'#ce8e43',15);
    path('M-245 -72 Q-370 -51 -252 47 M245 -72 Q370 -51 252 47',null,'#ffe3a2',3);
    for(const [i,color] of ['#ee7b62','#2f9c95','#4e5fb0'].entries()){
      const x=i*42-42,y=219-i%2*-4;
      oval(x,y,12,12,'#6d4124','#ffde7b',2);oval(x,y,9,9,color);oval(x-3,y-3,3,3,'#fffad2c9');
    }
    c.restore();
    path('M-1230 -560H740V560H-1230Z',grad(-800,-490,50,387,'#ffdf8e22','#0000','#170f2245'));
    path('M-600 -560H-200L-815 560H-1215ZM-130 -560H400L-215 560H-745Z','#ffdc8029');
    rect(-1230,-560,1970,1120,0,glow(-244,-120,960,'#fff3ac22','#190f2300','#100e2678'));
    return wood;
  }
  function machine(c,t){
    const {path,oval,rect,arc,grad,glow,line}=pen(c);
    c.save();c.translate(-560,-4);c.rotate(-.105);
    function bolt(x,y,r=5,angle=0){
      c.save();c.translate(x,y);c.rotate(angle);
      oval(1,1,r,r,'#542f21');oval(0,0,r-.5,r-.5,grad(-r,-r,r,r,'#fff7b8','#cf8e43','#975524'));
      line(-r*.65,0,r*.65,0,'#84502d',1.75);c.restore();
    }
    function gear(x,y,n,a,ink){
      const r=n*3.72;
      c.save();c.translate(x,y);c.rotate(a);
      const tooth=new Path2D();
      for(let i=0;i<n;i++)for(const [step,d] of [[.04,-4.7],[.2,5],[.53,5],[.69,-4.7]]){
        const b=(step+i)*Math.PI*2/n;
        tooth.lineTo(Math.cos(b)*(r+d),Math.sin(b)*(r+d));
      }
      tooth.closePath();
      tooth.moveTo(r-16,0);tooth.arc(0,0,r-16,0,2*Math.PI);
      c.fillStyle=ink;c.fill(tooth,'evenodd');
      c.strokeStyle='#754024';c.lineWidth=1.3;c.stroke(tooth);
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3);
        rect(-6,1,12,r-15,2,ink,'#804422',1);
        line(-4,2,-4,r-20,'#ffdf91',1.7);
      }
      arc(0,0,r-12,0,360,'#ffeda6',1.6);
      oval(0,0,17,17,'#ae5b2b','#ffe694',2);bolt(0,0,12,.7);c.restore();
    }
    // 한 톱니가 맞물리는 길이를 두 바퀴에서 같게 한다.
    oval(-105,104,102,102,'#714222','#f9cc69',5);oval(-105,104,95,95,'#293539','#ab7733',3);
    oval(-186,27,58,58,'#332f2d','#e1a73a',5);
    const angle=.64*between(t,0,1.35)+1.15*between(t,.64,2.91)+.05*t;
    gear(-117,111,19,angle,grad(-130,65,-52,151,'#fbcb67','#fff1b2','#dd973b'));
    gear(-186,27,10,-angle*1.9+.2174,grad(-217,4,-163,37,'#e7a247','#ffca66','#a7582a'));
    // 19톱니와 10톱니의 중심선에서 비어 있는 골과 산이 만나도록 두 번째 축의 위상을 0.2174rad 어긋나게 한다.
    // 시침과 방위 표시를 따로 그린다. 붉고 푸른 바늘은 오버슈트 후 제자리를 찾는다.
    c.save();c.translate(42,7);
    oval(5,12,136,136,'#462316a3');
    oval(0,0,136,136,grad(-80,-121,63,135,'#ffeab1','#ab6824','#f2c36b'),'#7a491d',3);
    oval(0,0,125,125,'#9b5424','#ffecab',1.5);
    oval(0,0,117,117,glow(-31,-44,177,'#fffdee','#f6e6ba','#caa474'),'#58351e',2);
    for(let i=0;i<60;i++){
      c.rotate(6*rad);
      line(0,-111,0,i%5?-104:-95,i%5?'#987352':'#334766',i%5?1.7:4);
      if(i%15===0)bolt(0,-128,5.3);
    }
    for(let i=0;i<8;i++){
      c.rotate(45*rad);
      const length=i%2?77:56;
      path('M0 -'+length+'L12 -7L0 2Z',i%2?'#23827c':'#d4a162');
      path('M0 -'+length+'L-12 -7L0 2Z',i%2?'#68bfb3':'#e5bd7a');
    }
    arc(0,0,80,0,360,'#c38941',1.65);arc(0,0,85,0,360,'#dcbb81',1.5);
    c.save();c.rotate((-48+4*between(t,.45,3))*rad);
    path('M-7 12L-3 -56Q0 -68 3 -56L7 12Z','#324563');
    oval(0,-45,7,7,'#d8b96e','#324563',3);c.restore();
    c.save();
    const swing=between(t,.43,2.24), settle=Math.max(0,t-2.1);
    c.rotate((214+177*swing+13*Math.sin(settle*11)*Math.exp(-settle*2.75))*rad);
    c.save();c.translate(4,5);path('M0 -108L13 1L0 78L-13 1Z','#4e291f38');c.restore();
    path('M0 -108L13 1H-13Z','#c34832');path('M0 -108V1H-13Z','#fc8160');
    path('M0 78L13 0H-13Z','#394681');path('M0 78V0H-13Z','#637ca9');
    bolt(0,0,13,.68);c.restore();
    arc(0,0,108,203,243,'#fff9cfbe',4);arc(0,0,114,213,252,'#fff9dc92',2);
    c.restore();
    // 빛 반사와 렌즈 중심의 밝기가 바늘이 정착하는 시점에 달라진다.
    c.save();c.translate(32,-182);
    const light=between(t,2,2.85);
    oval(2,6,58,58,'#7b442c');oval(0,0,57,57,grad(-20,-50,48,26,'#fff4ae','#dca649','#bb7423'));
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);bolt(0,51,3.3);}
    oval(0,0,44,44,'#244b4b','#9a6424',3);
    oval(1,3,40,40,glow(-5,-11,51,'#7dd3c8','#4db3af','#197979'));
    c.save();c.globalAlpha=.83*light;
    oval(0,0,40,40,glow(-10,-12,50,'#ffffcc','#c4f9da','#5ed9c528'));c.restore();
    c.save();c.beginPath();c.arc(0,0,40,0,2*Math.PI);c.clip();c.rotate(.51);
    c.translate(-34+19*light,0);rect(-5,-46,10,95,1,'#fffeeb88');rect(11,-50,4,103,1,'#ffffed88');c.restore();
    arc(0,0,38,202,271,'#ecffffb2',3);arc(0,0,35,44,87,'#1b686dae',2);
    if(light){c.globalAlpha=light;oval(0,0,154,154,glow(0,0,154,'#fffaaf25','#8ce5ae00'));}
    c.restore();c.restore();
  }
  // 이 좌표계에서 종이 가장자리는 x=0이다. 모서리 뒤에 네 손가락, 앞에 엄지손가락이 놓인다.
  // 손목에서 팔, 손바닥, 손가락까지 연속으로 그린다. 손목 회전과 엄지가 닫히는 시점은 따로 둔다.
  function hand(c,pose,front){
    const {path,oval,rect,grad,line}=pen(c);
    const {x,y,size,roll,side,grip,child,actor}=pose;
    c.save();c.translate(x,y);c.rotate(roll);c.scale(size*side,size);
    const cream=child?'#ffe0b9':'#f8c9a0',rose=child?'#efa678':'#df8e66',edge='#944b37';
    const skin=grad(-68,-15,33,122,cream,child?'#f6c099':'#eaa179','#bf6850');
    const palettes=[
      ['#bb503f','#eb775e','#ffac7e'],['#19675c','#309a90','#82cfc0'],
      ['#2d3c77','#5060a9','#9aaade'],['#987042','#d8a558','#f2ce7f']
    ];
    const fabric=child?(palettes[actor]||palettes[3]):['#797d78','#d8cfb6','#fff6d9'];
    if(!front){
      c.save();c.translate(-81,151);c.rotate(.43+.16*(1-grip));
      // 소매 아래쪽의 긴 주름과 접힌 단, 손목 그림자.
      path('M-75 34Q-88 49 -82 83L-120 257L-142 502H185L122 184L84 68Q85 34 73 21Z',
        grad(-82,33,116,69,fabric[1],fabric[2],fabric[1],fabric[0]));
      path('M-68 68Q-40 79 -69 150L-64 89L-88 116ZM79 60L64 124L74 105L97 173Z',fabric[0]);
      path('M-71 47Q0 68 76 48L93 83Q7 111 -87 90Z','#63564845');
      c.restore();
      // 축에서 각 손가락 마디가 실제로 굽혀지는 길이를 달리해 겹침을 만든다.
      c.save();c.translate(-40,35);c.rotate(.19*(1-grip));c.translate(40,-35);
      for(let i=3;i>=0;i--){
        const reach=[133,148,136,110][i], top=[-54,-14,24,58][i];
        c.save();c.translate(-31,top);c.rotate(-.066+i*.046+(.02+.028*i)*(1-grip));
        const w=i===3?14:18;
        const shape='M-11 23 Q-11 -7 11 -13 Q55 -23 89 -'+w+' Q'+reach+' -'+w+' '+(reach+6)+' -12 Q'+(reach+22)+
          ' -2 '+(reach+7)+' 11 Q'+reach+' 15 87 16 L41 22 L-6 36Z';
        path(shape,grad(18,-19,22,19,cream,rose,'#b7634b'),'#ac5a42',1.3);
        path('M70 -14Q66 -6 69 2M96 -13Q92 -8 94 -4',null,'#b66648',1.8);
        path('M18 -10Q39 -16 59 -13',null,'#fff1c493',2);c.restore();
      }
      c.restore();
      // 손바닥의 볼록한 부분은 손가락 뿌리를 덮되 손등의 경계는 남긴다.
      path('M-32 -58C-64 -37 -86 31 -94 64C-102 94 -116 111 -137 135L-146 188L-35 229C-33 162 3 117 24 103C46 85 48 43 36 7C25 -12 17 -24 12 -49Q-9 -65 -32 -58Z',skin);
      path('M-94 69Q-64 110 -21 102Q-31 139 -61 176L-126 155Z',grad(-90,95,-64,153,'#b85d4100','#b85d413b'));
      path('M-86 48Q-72 4 -43 -45Q-64 9 -64 27Z',cream);
      path('M-18 13Q6 21 19 47M-37 88Q-16 102 12 88',null,'#aa624596',1.7);
      path('M-105 113Q-91 133 -52 140M-102 122Q-84 142 -62 144',null,'#b8664899',2);
      c.save();c.translate(-81,151);c.rotate(.43+.16*(1-grip));
      path('M-57 -13Q-4 2 55 -13L56 4Q8 26 -60 5Z','#914c35ab');
      path('M-76 -4Q-7 12 69 -3Q80 1 80 15L85 60Q5 85 -86 57L-80 5Z',
        grad(-83,2,84,19,fabric[0],fabric[2],fabric[1],fabric[0]),fabric[0],1.3);
      path('M-78 4Q-3 20 74 5M-82 49Q3 73 83 51',null,fabric[2],3);
      if(child){
        for(let i=0;i<13;i++)line(i*12-71,13+6*Math.sin(i*.25),i*12-74,49+8*Math.sin(i*.25),fabric[0]+'88',1.6);
      }else{
        path('M32 5L38 69M39 5L44 68',null,'#9c9c86',1.35);
        oval(60,34,10,10,'#726a55');oval(59,32,9,9,'#fbf0ca','#bcb08e',1.5);
        oval(56,30,1.7,1.7,'#8e7458');oval(62,34,1.7,1.7,'#8e7458');
        rect(-29,24,39,5,2,'#a69e83');
      }
      c.restore();
    }else{
      c.translate(-50,41);c.rotate(-.76*(1-grip));c.translate(50,-41);
      const outline='M-93 62C-87 31 -74 13 -63 2C-49 -13 -42 -21 -26 -25Q-13 -29 -2 -41C11 -54 32 -50 34 -34C36 -16 20 1 7 12Q-7 21 -16 44C-28 74 -46 91 -69 89Q-99 86 -93 62Z';
      if(grip>.05){
        c.save();c.beginPath();c.rect(-37,-96,84,131);c.clip();c.globalAlpha=grip;c.translate(1.6*side,5);
        path(outline,'#67382f48','#7040361c',5);c.restore();
      }
      path(outline,grad(-53,-46,-44,87,'#ffddba',cream,rose,rose+'ce',rose+'00'));
      path('M-93 60 Q-84 13 -45 -15 C-55 11 -64 34 -53 59 Q-66 66 -93 60Z',
        grad(-84,13,-68,62,cream,cream+'00'));
      path('M-84 39Q-72 -5 -33 -20Q-46 -10 -46 4Q-70 23 -75 43Z',grad(-70,12,-68,48,cream,cream+'00'));
      path('M-62 84Q-39 88 -14 33',null,'#ae614962',2);
      path('M-41 -11Q-28 -3 -30 6M-25 -17L-18 -9M-18 -20L-12 -15',null,'#cc805f',1.45);
      // 엄지손톱의 반달과 살끝의 작은 빛.
      path('M-4 -34 Q10 -50 23 -43C30 -40 30 -32 28 -26Q22 -17 12 -11Q-5 -13 -4 -34Z',
        grad(1,-41,23,-16,'#fff2d4','#f2b79f','#df8975'),'#ca7e62',1.5);
      path('M-3 -33Q9 -45 21 -41L19 -39Q9 -41 -3 -30Z','#fff5d9');
      path('M-2 -26Q10 -22 12 -12Q2 -15 -2 -26Z','#ffddbc');
      path('M31 -35Q33 -21 12 0',null,'#ad5b43',1.5);
    }
    c.restore();
  }
  function newView(canvas,film,helper){
    const c=canvas.getContext('2d',{alpha:false}),desk=table();
    const {oval,rect,grad,glow}=pen(c);
    // 같은 조명에서 떨어지는 그림자를 한 번만 흐리게 그린 뒤 각 손 위치에 투영한다.
    const shade=surface(610,700),shadow=shade.getContext('2d');
    shadow.translate(424,123);shadow.shadowBlur=18;shadow.shadowColor='#2a1724d6';
    pen(shadow).path('M-25 -63C-68 -55 -82 3 -114 93L-157 118L-414 502H-141L-20 174L-31 143Q12 107 88 64L132 19L108 -58Z','#2c1922');
    function frame(t){
      const turn=between(t,.05,3.28),present=between(t,2.4,5.35),arrive=between(t,3.14,5.8);
      const lift=between(t,6.85,9.56),leave=between(t,6.59,8.14);
      const x=(-621+164*turn)*(1-present),y=(73-198*turn)*(1-present);
      const zoom=1.78-.49*turn-.29*present;
      c.setTransform(canvas.width/960,0,0,canvas.height/720,0,0);
      c.imageSmoothingEnabled=true;
      c.save();c.translate(480,360);c.scale(zoom,zoom);c.rotate(.045*(1-turn));c.translate(-x,-y);
      c.drawImage(desk,-1230,-560);
      machine(c,t);
      // 옆 창에서 들어오는 빛. 종이의 사진 면은 그 뒤에 색 보정 없이 원색 그대로 얹는다.
      for(let i=1;i<23;i++){
        const px=(173*i)%1372-954+13*Math.sin(i+t*.81),py=i*79%780-430+5*t;
        oval(px,py,1.25,1.25,'#ffefc495');
      }
      const halo=glow(-23,-320,800,'#ffed9e35','#ffdb8809','#190b160b');
      rect(-910,-500,1660,1030,0,halo);
      if(t>2.4){
        const centerX=165-135*arrive-30*lift,centerY=-555+551*arrive-4*lift+4*Math.sin(1.4*t)*(1-lift);
        const scale=.80+.2*arrive+.20*lift;
        c.save();c.translate(centerX,centerY);c.rotate((.23-.19*arrive+.008*Math.sin(t*2))*(1-lift));
        c.scale(scale,scale*(.81+.11*arrive+.08*lift));
        const hands=[
          {x:-75-42*leave,y:-183-377*leave,size:.84,roll:1.66-.31*leave,side:1,
            grip:1-between(t,6.34,6.96),child:true,actor:helper}
        ];
        for(const side of [1,-1]){
          const delay=side===1?0:.21;
          const reach=1-between(t,4.35+delay,5.98+delay);
          hands.push({x:-(295+185*reach)*side,y:58+side*23+610*reach+1200*(1-arrive)+side*12*lift,
            size:side>0?1:.94,roll:side*(.062+.23*reach-.09*lift)+.05,side,grip:between(t,5.55+delay,6.12+delay)});
        }
        // 손에서 손으로 넘어가기 전까지 아래쪽 두 엄지가 모서리를 잡는다.
        const depth=14+23*lift;
        for(const pose of hands){
          c.save();c.translate(pose.x+depth*.65,pose.y+depth);c.rotate(pose.roll);
          c.scale(pose.side*pose.size,pose.size);c.globalAlpha=.28;
          c.drawImage(shade,-424,-123);c.restore();
        }
        for(let i=1;i<=5;i++)rect(-295+depth*.55-i*3,-183+depth-i*3,590+i*6,366+i*6,3*i,'#301b2731');
        for(const pose of hands)hand(c,pose,false);
        rect(-294,-179,590,366,3,'#79503799');
        rect(-295,-180,590,366,3,'#c9a06f');
        rect(-295,-183,590,366,3,grad(-160,-195,200,189,'#fffde8','#fffaea','#fbeed2'));
        const {source,sx,sy,w,h}=film;
        const pictureHeight=Math.min(284,504*h/w),pictureWidth=pictureHeight*w/h;
        rect(-pictureWidth/2-1,-pictureHeight/2-1,pictureWidth+2,pictureHeight+2,1,'#70473078');
        c.drawImage(source,sx,sy,w,h,-pictureWidth/2,-pictureHeight/2,pictureWidth,pictureHeight);
        for(const pose of hands)hand(c,pose,true);
        c.restore();
      }
      c.restore();
    }
    return frame;
  }
  // PLAYER. 시내산은 관측경의 250% 확대와 같은 좌표, 성막은 연구실에 전달한 캔버스 자체를 사용한다.
  async function photoSource(print,photo){
    const source=print.querySelector('canvas');
    if(source)return {source,sx:0,sy:0,w:source.width,h:source.height};
    const image=new Image();
    image.src=BO.sinaiField.source(photo.scene);
    await image.decode();
    const width=image.naturalWidth,height=image.naturalHeight;
    const left=(v,n)=>clamp(v/100-.2,0,.6)*n;
    return {source:image,sx:left(photo.xy[0],width),sy:left(photo.xy[1],height),w:width*.4,h:height*.4};
  }
  const {el}=BO.app2d;
  const button=(name,cls,fn)=>el('button',{class:'n7-'+cls,type:'button',on:{click:fn}},name);
  function mount(print,photo,helper,friend,title,cue){
    // 고침 89: 11세 이상이 이 연구실에서 할 일 표시를 켰는지. 연구실을 떠날 때까지 두고 저장하지 않는다 (새로 고치면 처음 모습).
    let aware=false;
    const trigger=button('','enter',open);
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.append(el('span',{'aria-hidden':'true'}),el('strong',{},'사진 건넨 순간'),el('small',{},'보기 · 10초'));
    print.parentNode.append(trigger);
    function open(){
      const parent=trigger.closest('dialog');
      if(!parent?.open||parent.querySelector('.n7-view[open]'))return;
      const motion=matchMedia('(prefers-reduced-motion: reduce)');
      const view=el('dialog',{class:'n7-view','aria-labelledby':'n7-head'});
      const exit=button('연구실로','exit',()=>view.close());
      // 8~10세: 끝까지 본 뒤에는 나가는 '연구실로' 하나만 금빛이고 '다시 보기'는 보통 색이다 (색만 바꾼다).
      // 39판은 끝난 뒤 '다시 보기'·'멈추기'·'이어 보기'만 거듭 누르다 막혔다.
      const young=BO.app2d.state.tier==='t1';
      // 고침 89 (12-18, 아이 흉내 103판): 11세 이상은 처음에는 원래 색이다. 영상을 끝까지 본 뒤 재생 단추 ('재생'·'처음부터'·멈춰서 살펴보기)만
      // 세 번 누르면 8~10세와 같은 표시를 켠다 (끝에 오면 '연구실로' 금빛, 닫으면 연구실의 수첩 단추 금빛). 창을 닫으면 처음부터 센다.
      // 103판 (11~13세)은 끝까지 본 뒤 '다시 보기'·'멈추기'·'이어 보기'만 거듭 누르다 같은 화면 10번으로 멈췄다.
      let ended=false,presses=0;
      const press=()=>{if(!young&&!aware&&ended&&++presses>=3){aware=true;cue?.();}};
      const todo=end=>{for(const node of [view,exit])node.toggleAttribute('data-todo',(young||aware)&&end);};
      const bar=el('header',{},el('div',{},el('small',{},'탐험대 이야기'),el('h2',{id:'n7-head'},'사진 건넨 순간')),exit);
      const picture=el('canvas',{class:'n7-picture',role:'img','aria-label':'최현 박사가 바라본 '+title+' 사진과 시간 나침반','aria-describedby':'n7-action'});
      const stage=el('div',{class:'n7-frame'},picture);
      const info=el('p',{id:'n7-action',role:'status'},'건넨 사진을 꺼내고 있어요.');
      const slider=el('input',{type:'range',min:'0',max:'10',step:'0.1',value:'0','aria-label':'사진 건넨 순간 재생 위치'});
      const counter=el('span',{class:'n7-time','aria-hidden':'true'});
      const controls=el('div',{class:'n7-controls'});
      const toggle=button('재생','toggle',()=>{press();playing?pause():start();});
      const replay=button('처음부터','replay',()=>{press();time=0;start();});
      const chapters=el('div',{class:'n7-marks',role:'group','aria-label':'멈춰서 살펴보기'});
      const notes=[
        '톱니바퀴와 바늘이 돌고 등불 유리가 빛나요.',
        (friend?friend+(helper===0?'이':'가'):'친구가')+' 건넨 사진을 최현 박사가 두 손으로 받아요.',
        '박사의 시선이 내 사진에 머물러요. '+title
      ];
      const jumps=[['세 부품',2.6],['건넨 순간',6.3],['내 사진',9.8]].map(([name,at])=>
        button(name,'mark',()=>{press();seek(at);}));
      chapters.append(...jumps);
      controls.append(info,el('div',{class:'n7-line'},slider,counter),
        el('div',{class:'n7-buttons'},toggle,replay),chapters);
      view.append(bar,el('div',{class:'n7-body'},stage,controls));
      const lock=state=>{for(const node of [toggle,replay,slider,...jumps])node.disabled=state;};
      let time=motion.matches?6.3:0,playing=false,raf=0,lastChapter=-1,lastTime='',epoch=0,draw=null,closed=false;
      function paint(next){
        if(!draw||closed)return;
        time=clamp(next,0,duration);draw(time);
        const index=time<4?0:time<7.8?1:2;
        if(index!==lastChapter){
          info.textContent=notes[index];
          jumps.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
          lastChapter=index;
        }
        const tenths=(Math.floor(time*10)/10).toFixed(1);
        if(lastTime!==tenths){
          slider.value=lastTime=tenths;
          slider.setAttribute('aria-valuetext',tenths+'초, 전체 10초');
          const seconds=Math.floor(time)+' / 10초';
          if(counter.textContent!==seconds)counter.textContent=seconds;
        }
      }
      function pause(){
        playing=false;cancelAnimationFrame(raf);
        toggle.textContent=time===duration?'다시 보기':time?'이어 보기':'재생';
        if(time===duration)ended=true;
        todo(time===duration);
      }
      function seek(t){
        paint(t);pause();
      }
      function tick(now){
        if(!playing||closed)return;
        if(!view.open||!view.isConnected){cleanup();return;}
        paint(Math.max(time,(now-epoch)/1000));
        if(time>=duration)pause();
        else raf=requestAnimationFrame(tick);
      }
      function start(){
        if(!draw||closed)return;
        cancelAnimationFrame(raf);
        playing=true;toggle.textContent='멈추기';todo(false);
        paint(time>=duration?0:time);epoch=performance.now()-time*1000;
        raf=requestAnimationFrame(tick);
      }
      function size(){
        if(!draw||closed)return;
        const w=clamp(4*Math.ceil(picture.clientWidth*(window.devicePixelRatio||1)/4),800,1440);
        if(w!==picture.width){picture.width=w;picture.height=w*3/4;}
        paint(time);
      }
      function quiet(){if(motion.matches||document.hidden)pause();}
      function cleanup(){
        if(closed)return;
        pause();closed=true;observer.disconnect();watch.disconnect();
        document.removeEventListener('visibilitychange',quiet);
        window.removeEventListener('pagehide',pause);
        motion.removeEventListener('change',quiet);
        view.remove();draw=null;
        if(!trigger.isConnected||!parent.open)return;
        trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest',inline:'nearest'});
        // 8~10세 (고침 89: 표시를 켠 11세 이상도): 연구실의 금빛 할 일 단추(수첩으로 가는 단추)가 화면 안에 오게 한다.
        if(young||aware)parent.querySelector('button[data-todo]')?.scrollIntoView({block:'nearest'});
      }
      const observer=new ResizeObserver(size);
      const watch=new MutationObserver(()=>{if(!view.isConnected||!parent.open)cleanup();});
      observer.observe(picture);
      watch.observe(document.getElementById('app'),{childList:true});
      watch.observe(parent,{attributes:true,attributeFilter:['open']});
      view.addEventListener('close',cleanup,{once:true});
      document.addEventListener('visibilitychange',quiet);
      window.addEventListener('pagehide',pause);
      motion.addEventListener('change',quiet);
      slider.addEventListener('input',()=>seek(Number(slider.value)));
      lock(true);parent.append(view);view.showModal();
      photoSource(print,photo).then(source=>{
        if(closed)return;
        draw=newView(picture,source,helper);size();lock(false);
        toggle.focus({preventScroll:true});
        if(!motion.matches&&!document.hidden)start();else pause();
      }).catch(()=>{
        if(closed)return;
        pause();lock(true);stage.hidden=true;
        info.textContent='사진을 불러오지 못했어요. 연구실로 돌아가 건넨 사진을 다시 열어 주세요.';
      });
    }
  }
  BO.labStory={mount};
})();
