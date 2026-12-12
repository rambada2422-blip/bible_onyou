/* 『탐험대 이야기』 시내산. 산과 구름, 걸음을 멈춘 백성을 관찰한다.
 * 현장 사진·원문·진행의 값은 바꾸지 않는다. 아래 그림은 카메라 원화의 구도와 소품을
 * 참고해 하늘, 능선, 구름, 진영, 사람과 발을 각각 그린다. 화면 기준 960×600, 시간은 초. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const {cos,sin,PI,pow,hypot}=Math;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
  const mix=(a,b,u)=>a+(b-a)*u;
  function smooth(n){n=clamp(n);return n*n*(3-2*n);}
  function ease(t,a,b){return smooth((t-a)/(b-a));}

  function* painter(screen){
    const ctx=screen.getContext('2d');
    if(!ctx)return null;
    let g=ctx,seed=191820;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const noise=new Float32Array(65536);
    for(let i=0;i<noise.length;i++)noise[i]=rnd();
    function value(x,y){
      const a=Math.floor(x),b=Math.floor(y),sx=smooth(x-a),sy=smooth(y-b);
      return mix(mix(noise[(b&255)*256+(a&255)],noise[(b&255)*256+((a+1)&255)],sx),
        mix(noise[((b+1)&255)*256+(a&255)],noise[((b+1)&255)*256+((a+1)&255)],sx),sy);
    }
    function terrain(x,y){
      return .5*value(x,y)+.265*value(2.12*x+11,2.12*y)+.13*value(4.35*x,4.35*y+5)+
        .07*value(8.74*x+1,8.74*y)+.035*value(17.82*x,17.82*y);
    }
    const cache=new Map();
    function path(d,fill,stroke,width=1){
      let p=cache.get(d);
      if(!p){p=new Path2D(d);if(cache.size<350)cache.set(d,p);}
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
      return p;
    }
    const line=(d,color,w)=>path(d,null,color,w);
    function polygon(a,color){
      g.beginPath();g.moveTo(a[0],a[1]);
      for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);
      g.closePath();g.fillStyle=color;g.fill();
    }
    function oval(x,y,rx,ry,color,a=0,stroke,w=1){
      g.beginPath();g.ellipse(x,y,rx,ry,a,0,PI*2);
      if(color){g.fillStyle=color;g.fill();}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
    }
    function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    function gradient(p,colors){colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));return p;}
    const fill=(x,y,x2,y2,...cs)=>gradient(g.createLinearGradient(x,y,x2,y2),cs);
    const light=(x,y,r,...cs)=>gradient(g.createRadialGradient(x,y,0,x,y,r),cs);
    function shade(x,y,w,h,color,tilt=0){
      g.save();g.translate(x,y);g.rotate(tilt);g.scale(w,h);
      rect(-1,-1,2,2,light(0,0,1,color,'#20193100'));g.restore();
    }
    function begin(x=0,y=0,sx=1,sy=sx,a=0){
      g.save();g.translate(x,y);g.rotate(a);g.scale(sx,sy);
      g.lineCap=g.lineJoin='round';
    }
    function end(){g.restore();}
    function bake(x,y,w,h,fn){
      const c=el('canvas',{width:w,height:h}),old=g;
      g=c.getContext('2d');begin(-x,-y);fn();end();g=old;
      return (dx=0,dy=0)=>g.drawImage(c,x+dx,y+dy);
    }
    // 구름의 두께를 높이 지도로 만든다. 옆과 위의 높이 차로 노을의 윤곽빛과 아래쪽 그늘을 구한다.
    function* vapor(width,height,seed,band){
      const c=el('canvas',{width,height}),surface=c.getContext('2d');
      const tex=surface.createImageData(width,height),pixels=tex.data;
      const hmap=new Float32Array(width*height);
      for(let y=0,i=0;y<height;y++){
        if(y%48===0)yield;
        for(let x=0;x<width;x++,i++){
          const u=x/width,v=y/height;
          const dx=value(x*.009+seed,y*.012)*.9,dy=value(x*.008,y*.015+seed)*.65;
          const billow=terrain(x/59+seed+dx,y/49+dy);
          const crest=terrain(x/53,y/116+seed);
          const center=band ? .53+.15*cos(u*6+1)-.18*u:.57+.13*cos(u*8.3)-.26*u;
          const fade=Math.abs(v-center)*3.32+Math.pow((u-.5)*2,4)*1.17;
          hmap[i]=billow*1.42+(crest-.5)*.94+(band ? .015:.31)-fade;
        }
      }
      for(let y=1,i=width;y<height-1;y++){
        for(let x=0;x<width;x++,i++){
          const a=hmap[i];
          if(a<.012)continue;
          const slope=(hmap[i+1]-hmap[i-1])*.65+(hmap[i+width]-hmap[i-width])*.35;
          const angle=clamp(.31+slope*6);
          const rim=clamp(1.26-a*2.3)*clamp(1-x/width*.8);
          const glow=pow(angle,2)*.56+rim*rim*.83;
          const grain=rnd()*5;
          const j=i*4;
          pixels[j]=49+glow*191+grain;
          pixels[j+1]=48+glow*131+grain;
          pixels[j+2]=67+glow*93+grain;
          pixels[j+3]=247*smooth(a*2.7)*smooth(y/24)*smooth((height-y)/26)*smooth(x/38)*smooth((width-x)/38);
        }
      }
      surface.putImageData(tex,0,0);
      return (x,y,w,h)=>g.drawImage(c,x,y,w,h);
    }
    const cover=yield* vapor(748,208,24,false);
    const stream=yield* vapor(531,123,37,true);
    yield;
    const sky=bake(-112,-64,1220,590,()=>{
      rect(-120,-65,1230,590,fill(0,-48,0,349,'#1e263f','#50536d','#ab716a','#f39853','#f4bd7a'));
      rect(-130,-65,950,582,light(106,277,392,'#fffbd2','#ffaa53ba','#b4382d00'));
      const sheet=surfaceNoise(396,148,rnd);
      g.globalAlpha=.23;g.drawImage(sheet,-112,-40,1220,384);g.globalAlpha=1;
      for(let i=0;i<108;i++){
        const x=115+rnd()*523-320,y=109+rnd()*174,w=16+rnd()*112;
        oval(x,y,w,1+rnd()*9,y>208?'#6c384842':'#33334c48',-.035);
        if(i%3===0)oval(x-w*.07,y+3,w*.62,.7,y>200?'#fff0a46b':'#ffa2623d',-.035);
      }
      oval(178,201,18,17,'#fff6bb');
      rect(-112,-64,980,585,light(178,201,189,'#fff8c8eb','#ffd27a85','#ffae4211','#ffba2d00'));
    });
    function surfaceNoise(w,h,rand){
      const c=el('canvas',{width:w,height:h}),s=c.getContext('2d'),im=s.createImageData(w,h);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const n=terrain(x/98,y/20)*235+rand()*16;
        im.data[i]=n;im.data[i+1]=n;im.data[i+2]=n+12;im.data[i+3]=255;
      }
      s.putImageData(im,0,0);return c;
    }
    function crack(a,b,amount,out){
      if(hypot(a[0]-b[0],a[1]-b[1])<4){out.push(b);return;}
      const m=[(a[0]+b[0])/2+amount*(rnd()-.5),(a[1]+b[1])/2+amount*(rnd()-.5)];
      crack(a,m,amount*.53,out);crack(m,b,amount*.53,out);
    }
    function ridge(points,jitter){
      const row=[points[0]];
      points.slice(1).forEach((p,i)=>crack(points[i],p,jitter,row));
      return row;
    }
    function wall(points,color,depth){
      const edge=ridge(points,depth);
      polygon([edge[0][0],450,...edge.flat(),edge.at(-1)[0],450],color);
      return edge;
    }
    // 화강암의 골은 산등성이에서 아래로 갈라진다. 왼쪽 면에만 볕을 받고 골짜기에는 푸른 그늘을 둔다.
    function spur(x,y,w,h,strength){
      const front=ridge([[x-w,y+h],[x-w*.56,y+h*.57],[x-w*.34,y+h*.23],[x-w*.19,y+h*.16],[x-w*.1,y+h*.035],
        [x,y],[x+w*.11,y+h*.058],[x+w*.22,y+h*.218],[x+w*.32,y+h*.255],
        [x+w*.46,y+h*.56],[x+w*.78,y+h*.75],[x+w*1.45,y+h]],w*.08);
      const outline=new Path2D('M'+front.map(p=>p.join(' ')).join('L')+'Z');
      g.save();g.clip(outline);
      rect(x-w-10,y-30,w*2.6,h+70,fill(x-w*.65,y+h*.28,x+w*.64,y+h*.25,'#b27051','#69515b','#443d50','#34334a','#5d4d57'));
      // 각 돌출부의 밝은 둔덕과 그 뒤편의 골짜기를 한 쌍으로 그린다.
      for(let i=0;i<100;i++){
        const a=(rnd()-.5)*1.42,dx=x+w*a,dy=y+(rnd()-.26)*h;
        const vx=w*(.08+rnd()*.48)*(a>.08?1:-1),vy=h*(.24+rnd()*.63),sw=w*(.016+rnd()*.055);
        const fold=ridge([[dx,dy],[dx+vx*.34,dy+vy*.46],[dx+vx*.53,dy+vy*.67],[dx+vx,dy+vy]],sw);
        const left=ridge([[dx,dy],[dx+vx*.24-sw,dy+vy*.36],[dx+vx-sw,dy+vy]],sw*.75);
        const right=ridge([[dx,dy],[dx+vx*.32+sw,dy+vy*.48],[dx+vx+sw,dy+vy]],sw*.88);
        const glow=a<.016&&rnd()<strength;
        polygon([...fold.flat(),...right.reverse().flat()],rnd()<.5?'#16183363':'#28233452');
        polygon([...fold.flat(),...left.reverse().flat()],glow?(rnd()<.46?'#e3925287':'#ffd58b8c'):'#9f79703c');
        if(glow){
          const len=2+Math.floor(rnd()*fold.length*.6);
          line('M'+fold.slice(0,len).map(p=>p.join(' ')).join('L'),'#ffd49786',.55+rnd()*1.8);
        }
      }
      for(let i=0;i<3100;i++){
        const dx=x+(rnd()*2-1)*w,dy=y+rnd()*h;
        oval(dx,dy,.3+rnd()**3*5,.22+rnd()*.7,i%4?'#1c192a4a':dx<x?'#f5c48480':'#ba91815a',1.2*(dx<x?-1:1));
      }
      rect(x-w-30,y,w*2.6,h+18,fill(0,y+h*.49,0,y+h,'#5c576b00','#605365a9','#83737ada'));
      g.restore();
    }
    yield;
    const mountains=bake(-130,-55,1290,596,()=>{
      wall([[-164,237],[-30,268],[80,254],[139,243],[219,254],[266,228],[441,271],[605,219],[789,197],[1073,83],[1139,116]],'#885c65',21);
      wall([[-142,267],[10,279],[80,299],[208,255],[362,235],[608,260],[809,221],[991,162],[1160,202]],'#614f61',27);
      spur(999,137,268,241,.17);
      spur(607,94,321,287,.12);
      spur(383,98,307,286,.36);
      spur(495,57,296,326,.42);
      spur(569,217,175,170,.17);
      spur(357,233,136,156,.29);
      wall([[-121,313],[45,352],[164,325],[287,296],[331,314],[406,344],[533,380],[748,300],[877,310],[1056,265],[1170,243]],
        fill(0,300,0,417,'#4e4558','#5f5361','#ca8b63'),14);
      for(let i=0;i<2600;i++){
        const x=rnd()*1160-66,y=373+40*rnd();
        oval(x,y,.8+rnd()*5,.18+rnd()*1.2,i%4?'#3c36435a':'#f8c7807f');
      }
      rect(-130,182,1270,390,fill(0,182,0,415,'#a0818b00','#51435318','#f69a565a'));
      rect(-130,-55,850,560,light(85,253,363,'#ffd4827c','#eb864238','#ea7e4c00'));
    });
    function stone(x,y,w,h){
      begin(x,y,w,h);
      oval(.21,.08,1.17,.26,'#41253780');
      path('M-1 -.1L-.61 -.75 -.17 -1 .43 -.97 .91 -.48 1 -.04 .37 .19 -.59 .12Z','#775655');
      polygon([-1,-.1,-.6,-.75,-.18,-1,.44,-.97,-.03,-.57,-.51,-.45,-.65,-.16],'#cd9163');
      polygon([-.04,-.57,.43,-.97,.91,-.48,1,-.04,.34,.19,.17,-.38],'#594252');
      polygon([-.9,-.22,-.6,-.75,-.17,-1,.17,-.98,-.29,-.83],'#f1ba77');
      end();
    }
    function shrub(x,y,r){
      begin(x,y,r);oval(.3,0,1,.135,'#3826387d');
      for(let i=0;i<36;i++){
        const dx=(rnd()-.5)*1.38,dy=.1+rnd()*(1-Math.abs(dx));
        line('M'+dx*.36+' 0Q'+dx*.35+' '+(-dy*.72)+' '+dx+' '+(-dy),['#72422e','#776038','#433533','#c38444'][i%4],.025+rnd()*.039);
        if(i%5===0)oval(dx,-dy,.038,.085,'#f4be65',dx);
      }
      end();
    }
    function tent(x,y,s){
      begin(x,y,s);
      oval(7,1,63,5,'#5b35435e');
      path('M-36 -25L25 -41 40 -6 16 0 -40 -1Z','#382331');
      path('M-16 -48Q-37 -27 -48 -30L-58 -1L-17 -3Z','#784233');
      path('M-16 -48Q12 -21 42 -32L53 -2 18 -2Z',fill(-2,-23,50,-33,'#5b3231','#b26939','#653334'));
      line('M-15 -46L-17 0 M38 -35L41 -1','#492b2c',3);
      path('M-48 -30Q-35 -27 -16 -48Q12 -22 42 -32Q18 -14 -19 -31Q-36 -26 -48 -30Z','#d68b48');
      line('M-48 -30Q-35 -27 -16 -48Q12 -22 42 -32','#f4b36f',2.8);
      line('M-48 -30L-69 0 M41 -32L60 1','#57342e',.9);end();
    }
    yield;
    const earth=bake(-149,352,1260,472,()=>{
      rect(-150,360,1264,480,fill(0,360,0,636,'#77515a','#bd754e','#b26a43','#865049'));
      rect(-145,360,1240,116,fill(0,360,0,440,'#443e5400','#e69756a1','#efaa6800'));
      for(let i=0;i<1400;i++)oval(-131+rnd()*1200,364+rnd()*171,2+rnd()*17,.3+rnd()*1.5,i%2?'#65395046':'#ffcf753b');
      for(let r=0;r<4;r++)for(let x=-110;x<1100;x+=15+r*15+rnd()*26){
        const y=366+r*11+r*r*2+rnd()*8;
        if(x>449-r*9&&x<497+r*12)continue;
        if(rnd()>.16)tent(x,y,.2+.144*r+rnd()*.11);
        else shrub(x,y,3+rnd()*12);
      }
      rect(-150,352,1260,102,fill(0,343,0,431,'#c7835faa','#dc926467','#ca864500'));
      path('M468 365C493 395 387 425 464 448C585 485 314 545 131 668L831 670C671 569 757 530 581 464C465 423 511 404 483 365Z',
        fill(0,368,0,627,'#d6956a8c','#cf8356','#c88557','#b67347'));
      for(let i=0;i<4510;i++){
        const z=rnd(),w=(1+6*z)*rnd()**2;
        oval(-110+rnd()*1260,385+z*301,w,.21+.26*w,i%3?'#5d343872':'#ffc88080',rnd()*.3-.15);
      }
      for(let i=0;i<135;i++){
        const x=rnd()*1180-100,y=410+rnd()*220,r=(y-401)*.14;
        if(Math.abs(x-498)<(y-396)*.85)continue;
        if(i%6)stone(x,y,2+rnd()*r,2+rnd()*r*.64);else shrub(x,y,r+3);
      }
      g.globalCompositeOperation='destination-in';
      rect(-160,344,1290,500,fill(0,350,0,376,'#0000','#000'));
    });
    // 먼 거리의 작은 사람도 머리쓰개와 겉옷, 그림자가 서로 다르다.
    function distant(x,y,s,robe,hood,turn){
      begin(x,y,s*turn,s);
      oval(7,0,13,1.5,'#4231476b',.08);
      line('M-2 -5L-3 0M3 -6L4 0','#2f2231',1.8);
      path('M-6 -3L-4 -25Q-4 -28 0 -29Q5 -28 5 -23L7 -4Q2 -1 -6 -3Z',robe);
      path('M-2 -23L-2 -3L2 -3 .5 -19 3 -4 6 -3 5 -24Z','#281a3564');
      line('M-6 -4L-4 -25L-1 -27','#f5b46399',.85);
      oval(-1,-30.5,3.4,4.4,'#482836');
      path('M-5 -31Q-4 -36 0 -35Q4 -35 4 -31L6 -23 -1 -19 -2 -30Z',hood);
      line('M-5 -32Q0 -35 4 -31','#ffdda68a',1.2);
      if(s>1.2){
        line('M-4 -24Q-7 -17 -6 -13M4 -24Q6 -17 6 -15',robe,2.6);
        if(x%3<2)line('M-4 -17Q0 -16 4 -18','#401e26',1.8);
        line('M-5 -4Q0 -3 5 -5','#d0ae7480',1);
        if(x%4<2)line('M-9 -27L-9 0','#492832',.96);
      }
      end();
    }
    yield;
    const camp=bake(-100,314,1250,216,()=>{
      const cloth=['#af7261','#69413f','#a07a60','#825544','#60556a','#424352','#cdc19d','#754539'];
      for(let i=0;i<130;i++){
        const x=20+rnd()*1040,y=385+rnd()*58;
        if(x>452&&x<530&&y>398)continue;
        distant(x,y,.4+(y-380)/137,cloth[i%8],cloth[(i*5+1)%8],i%5?1:-1);
      }
      for(let i=0;i<8;i++)distant(450+i*12,431+sin(i)*4,.78+rnd()*.54,cloth[i],cloth[7-i],1);
      for(let i=0;i<8;i++)distant(297+i*19,476+cos(i)*7,1.38+rnd()*.51,cloth[7-i],cloth[i],1);
      for(let i=0;i<5;i++)distant(569+i*27,474+sin(i)*5,1.55+rnd()*1.17,cloth[i],cloth[7-i],i%3?1:-1);
    });
    yield;
    const canopy=bake(-260,115,695,561,()=>{
      // 가까운 거리의 왼쪽 장막. 마을의 줄무늬 직물과 기둥이 오른편 인물과 균형을 이룬다.
      oval(61,592,342,64,'#4626366e',.11);
      path('M-180 244Q34 283 129 219L93 277 -145 382Z','#82432d');
      path('M-142 289L119 214 243 355 293 540 -201 603Z','#2d1d2c');
      path('M45 442Q59 350 117 242L146 529 22 551Z',fill(0,383,148,374,'#65282a','#472027','#261d29'));
      line('M-33 541L128 239 89 440 141 542','#b57c4f5c',2);
      path('M149 265L119 214Q210 310 289 307L381 526 293 540Z',fill(163,272,322,403,'#3c2130','#925034','#60302b','#321f26'));
      for(let i=0;i<35;i++)line('M'+(162+i*4)+' '+(264+i*1.55)+'l'+(60+rnd()*41)+' '+(219-i*.3),i%3?'#e5934730':'#2f172953',.8+rnd()*7);
      line('M119 211Q173 300 291 307Q253 388 368 503','#d99755',3.4);
      line('M112 200L160 532 M290 288L271 530','#371f23',12);
      line('M108 200L155 532 M286 288L266 531','#c67a3b',2.6);
      const roof=path('M129 222Q53 287 -198 249L-128 597Q-78 603 -13 559Q37 400 129 222Z',fill(-92,264,54,358,'#74332a','#b56537','#8e4028','#4c2630','#91432c'),'#522632',3);
      g.save();g.clip(roof);
      for(const [y,w,color] of [[24,14,'#d88c50'],[46,4,'#d99c59'],[59,4,'#d99c59'],[149,39,'#c2966f'],[119,4,'#fcba79'],[176,4,'#ebaf77'],[206,9,'#4f2a2c'],[301,25,'#cc7442']]){
        line('M-181 '+(259+y)+'Q27 '+(293+y)+' 157 '+(186+y*.78),color,w);
      }
      for(let i=0;i<1900;i++){
        const x=-154+rnd()*300,y=240+rnd()*326;
        line('M'+x+' '+y+'l'+(-rnd()*7)+' '+(2+rnd()*19),i%2?'#3b193323':'#ffcf8728',.6);
      }
      g.restore();
      line('M-204 245Q42 289 129 219 M129 219Q48 371 -13 559','#ffc877',4);
      line('M120 223Q201 294 290 306L411 545','#56342a',3);
      line('M120 220Q201 291 293 305L408 541','#edb672',1.6);
      line('M124 222L150 191M288 303L272 285','#4e3125',9);
      for(let i=0;i<5;i++)line('M106 '+(211+i*4)+'l29 '+(16-i*4),'#bd7942',2.2);
      begin(46,542);
      oval(22,11,60,13,'#1c1427a3');
      path('M-19 -93L-16 -71C-51 -59 -44 -2 -17 1Q0 3 18 1C48 0 51 -55 18 -71L20 -93Z',
        fill(-40,0,43,0,'#632b23','#c46832','#ffad57','#a34529','#452834'),'#401a27',3);
      oval(0,-94,24,5,'#451d20',0,'#b96739',5);
      line('M13 -65C60 -83 60 -26 34 -22','#7d3d29',7);
      for(const y of [-44,-40,-35])line('M-36 '+y+'q42 8 77 -1','#5027298c',2);end();
      for(const [x,y,r] of [[7,541,29],[97,582,40],[203,533,22],[358,521,17],[328,551,34]])shrub(x,y,r);
      for(let i=0;i<51;i++)stone(rnd()*356-61,537+rnd()*100,3+rnd()*21,3+rnd()*9);
    });
    // 발밑의 마른 모래, 조약돌과 작은 관목. 발자국은 걸음 뒤 남은 움푹한 자국으로만 표시한다.
    yield;
    const sand=bake(-922,-216,2544,1272,()=>{
      rect(-930,-222,2560,1290,fill(-223,-49,170,800,'#bd7854','#e5a265','#c57d51','#b26141','#844339'));
      for(let i=0;i<408;i++){
        const x=rnd()*2500-888,y=rnd()*1024-120;
        oval(x,y,5+pow(rnd(),2)*167,1+4*rnd(),i%3?'#9c53362e':'#ffd78926',rnd()*.14-.07);
      }
      for(let i=0;i<27300;i++){
        const x=rnd()*2400-884,y=rnd()*1176-146,r=.33+rnd()**5*3.5;
        oval(x,y,r,.56*r,["#5e312b8a","#f2b87795","#ffda958d","#7a422a6d","#5b364632"][i%5],rnd()*.56-.28);
      }
      for(let i=0;i<360;i++){
        const x=rnd()*2140-671,y=rnd()*927-129;
        if(x>10&&x<904&&y>302&&y<553)continue;
        const r=2+rnd()**3*18;
        stone(x,y,r,r*(.35+rnd()*.58));
      }
      for(const [x,y,r] of [[-43,335,92],[52,311,47],[98,324,28],[6,510,27],[87,561,49],[142,556,19],[655,538,41],[718,517,12],[968,549,93],[896,522,27]]){
        stone(x,y,r,.54*r);
      }
      shrub(-5,308,114);shrub(33,330,53);shrub(946,525,65);shrub(790,588,34);shrub(26,554,39);
      g.globalCompositeOperation='destination-in';
      rect(-928,-216,2560,1272,fill(0,-212,0,-62,'#0000','#000'));
      rect(-928,-216,2560,1272,fill(-922,0,-408,0,'#0000','#000'));
    });
    function print(x,y,s){
      begin(x,y,s);
      path('M-143 -40Q-127 -61 -64 -48Q-21 -41 17 -43Q58 -41 51 -17Q33 5 -17 0L-81 10Q-135 9 -145 -12Z',
        fill(-21,-45,-15,8,'#9d584080','#9f513cdd','#79392fc7','#a55434'),null);
      line('M-140 -43Q-163 -13 -127 2Q-107 14 -70 7L-15 1Q39 6 51 -21','#f0a665',2.7);
      line('M-142 -21Q-139 -43 -104 -44Q-84 -51 -40 -40 M-22 -37Q41 -44 45 -31','#6e372db5',5);
      for(let i=0;i<9;i++)line('M'+(-121+i*13)+' -37l9 31','#6d3d3578',3.3);
      for(let i=0;i<145;i++){
        const a=i*4.84,r=1+.16*cos(17*i);
        oval(-48+93*r*cos(a),-20+27*r*sin(a),.7+(i%6)*.38,.47+(i%3)*.67,
          ['#8d472f','#d77b45','#e89955'][i%3],a);
      }
      end();
    }
    // 발끝이 땅에 닿아 있는 동안에는 이 지점을 축으로 뒤꿈치만 움직인다.
    function pose(toeX,ground,scale,rotation,lift,kneeX,kneeY){
      const x=toeX+scale*(133*cos(rotation)-8*sin(rotation));
      const y=ground+scale*(133*sin(rotation)+8*cos(rotation)-8)-lift;
      return {x,y,scale,rotation,lift,ground,kneeX,kneeY};
    }
    function contact(p){
      const size=p.scale*(1-p.lift/180);
      shade(p.x-33,p.ground-4,size*166,size*33,'#36162fc9',-.04);
      shade(p.x-38,p.ground-8,size*124,size*18,'#2a1326d6',-.03);
      shade(p.x+105,p.ground+11,size*247,size*32,'#37203191',.067);
    }
    function sandals(p,far,adult){
      const {x,y,kneeX,kneeY,scale:s,rotation:r}=p;
      // 종아리 시작점은 무릎에 두고 발목 회전의 역변환을 적용해 신과 함께 따라가도록 한다.
      const kx=(cos(r)*(kneeX-x)+sin(r)*(kneeY-y))/s,ky=(-sin(r)*(kneeX-x)+cos(r)*(kneeY-y))/s;
      begin(x,y,s,s,r);
      const leather=adult?'#5f302a':'#8d4127';
      const c=far?'#3b212a':'#472330';
      const sole='M-148 -20Q-136 -28 -94 -29Q-36 -28 11 -35Q53 -35 50 -20L48 -10Q36 3 2 -1Q-43 -4 -87 4Q-140 9 -148 -6Z';
      path(sole,fill(-98,-7,28,-13,'#5e322b','#ae5932','#6c3124','#5a3026'),c,3);
      line('M-144 -12Q-136 -1 -87 -5Q-33 -11 -4 -10Q39 -10 46 -21','#d48145',3.4);
      path('M-148 -20Q-120 -44 -81 -40L11 -45Q47 -42 50 -27Q50 -15 9 -15Q-23 -17 -79 -9Q-132 -5 -148 -20Z',
        fill(0,-40,0,-12,'#4a2524','#733729','#a15735'),'#4a2225',2.6);
      for(let i=0;i<22;i++){
        const x=-134+i*8,dy=-3-9*(x+134)/178-3*cos(i*.37);
        line('M'+x+' '+dy+'l4 -2','#572729cc',1.55);
      }
      const skin=fill(-53,-151,41,-113,'#e8ab6a','#d87944','#a44829','#723026','#481e28');
      const body='M'+(kx-45)+' '+ky+'L'+(kx+44)+' '+ky+'C'+(kx+52)+' '+(ky+86)+' 24 -136 32 -87Q34 -65 37 -52Q53 -20 19 -18Q-9 -15 -39 -23Q-49 -24 -73 -17Q-97 -11 -117 -17Q-122 -40 -103 -46Q-68 -55 -44 -77Q-31 -95 -37 -126C-46 -163 '+(kx-46)+' '+(ky+93)+' '+(kx-45)+' '+ky+'Z';
      g.save();
      const limb=path(body,skin,c,2.8);g.clip(limb);
      rect(-145,-135,211,136,fill(0,-114,-12,-22,'#8f332100','#f280431e','#f571385f','#a043276e'));
      path('M-27 -76Q-46 -55 -75 -52Q-88 -50 -99 -40Q-63 -38 -42 -27L-9 -21Q-38 -35 -27 -76Z','#ffb66770');
      path('M12 -71Q-32 -69 -19 -38Q-14 -29 1 -31Q-18 -35 -13 -49Q-9 -61 12 -71Z','#601d237d');
      oval(-8,-55,8,11,'#f49b55a0',.25);
      rect(-240,ky-18,600,Math.max(55,-ky-68),fill(0,ky+38,0,-105,'#411a30c9','#4a233459','#61253100'));
      g.restore();
      // 발가락의 길이와 발등 위쪽 끈을 서로 다른 깊이로 겹친다.
      for(let i=0;i<4;i++){
        const tx=-126+8*i,ty=-31+3*i,sz=1.06-i*.095;
        begin(tx,ty,sz);
        path('M-6 -9Q-20 -5 -12 7Q-5 11 5 10L17 3 20 -10Q9 -14 -6 -9Z',
          fill(0,-10,0,10,'#ffb868','#ca5b32','#83312b'),'#713027',1.8);
        oval(-5,-4,6,3.4,'#f9b176',-.31);
        end();
      }
      path('M-121 -49Q-111 -55 -101 -52Q-90 -45 -99 -33L-107 -19 -122 -15Q-107 -36 -121 -49Z',leather,c,2.4);
      path('M-99 -52Q-84 -64 -71 -61Q-48 -50 -64 -13L-94 -10Q-86 -37 -99 -52Z',
        fill(-87,-54,-72,-14,'#e6a566','#af5329',leather,'#542326'),c,2.5);
      line('M-94 -50Q-81 -37 -90 -16M-76 -55Q-57 -40 -68 -16','#fbb05c99',2.5);
      for(let i=0;i<5;i++)line('M'+(-87+i*4)+' '+(-31-i*3)+'l3 1','#713027ae',2);
      path('M-77 -55L-36 -99Q-31 -104 -20 -99L-9 -90 -61 -47Z',leather,c,2.5);
      line('M-72 -55L-33 -96','#ffd386bd',3);
      path('M-40 -92L-27 -83Q-12 -58 38 -67L41 -51Q14 -41 -29 -63Q-47 -75 -40 -92Z',
        fill(-33,-81,26,-54,'#e99644','#b35a2f',leather,'#57262b'),c,2.5);
      line('M-38 -88Q-20 -59 32 -65','#f7b05da8',2.5);
      path('M10 -63L27 -62 48 -24 40 -16 30 -16Z',leather,c,2.3);
      line('M15 -60L34 -21','#ef945394',2.5);
      oval(23,-56,5.7,5.2,'#512126');oval(22,-57,3.5,3.4,'#ce7c3d');
      if(far){
        g.save();g.globalCompositeOperation='source-atop';
        path(body,'#36203965');path(sole,'#22132a38');g.restore();
      }
      end();
    }
    function pace(t){
      const step=ease(t,4.02,5.39),up=sin(PI*step),rock=ease(t,3.78,4.54)-ease(t,4.75,5.63);
      const settle=ease(t,5.23,5.51)-ease(t,5.53,6.03);
      const body=ease(t,3.65,5.54);
      return {
        weight:body,knee:up,settle,
        childX:246+112*body+5*settle,
        far:pose(138,367,1,-.035*up,0,222+20*body-21*up,123-14*up),
        near:pose(58+274*step,457,1.06,-.265*rock+.046*settle,48*up,175+254*body-33*up,186-48*up),
        left:pose(516,334,1.19,-.018,0,667,75),
        right:pose(701,418,1.27,-.035*(ease(t,5.31,5.79)-ease(t,6.06,6.39)),0,858,119)
      };
    }
    function ground(t,a){
      g.save();g.globalAlpha=ease(t,4.07,4.56);print(193,457,1.06);g.restore();

      shade(742,371,398,107,'#25182c9f',.04);
      shade(a.childX+47,403,258,75,'#251528a5',.1);
      for(const p of [a.left,a.right,a.far,a.near])contact(p);
    }
    // 허리의 매듭은 몸과 함께 움직이고, 끝단에는 걷는 동작과 바람이 조금 늦게 전달된다.
    function skirt(t,a,adult){
      const origin=adult?751:a.childX;
      const top=adult?-232:-57;
      const high=adult?512:294;
      const width=adult?493:397;
      const shift=adult?0:112*(ease(t,3.84,5.73)-a.weight);
      const twirl=t*2.88+.4*sin(t*1.75);
      function point(u,v){
        const swing=(adult?12:9)*sin(twirl+u*2)+5*sin(t*5-u*4.5);
        const fall=v*v;
        const fold=sin(36*u+.47*v*sin(twirl+.8))+sin(19*u+2.3*v)*.54;
        const bend=(adult?14:8)*sin(u*6.28)*v;
        const flutter=adult?0:(a.knee*26+10*a.settle)*sin(PI*u);
        const x=origin+(u-.5)*width*(.51+.49*v)+bend+shift*fall+fall*(swing+fold*4);
        const y=top+high*v+v*(fold*5-(u-.38)**2*92)+fall*(4*cos(3*u+twirl)-flutter);
        return [x,y];
      }
      function edge(v){
        const p=[];for(let i=0;i<=40;i++)p.push(point(i/40,v));return p;
      }
      function column(u){
        const p=[];for(let i=0;i<=9;i++)p.push(point(u,i/9));return p;
      }
      const color=adult?'#58262b':'#763f31';
      const skirt=[...edge(0),...column(1),...edge(1).reverse(),...column(0).reverse()];
      g.save();
      const cloth=path('M'+skirt.map(p=>p.join(' ')).join('L')+'Z',
        fill(origin-width*.42,top,origin+width*.44,top+63,...(adult?
          ['#f79853','#b65233','#944032','#662932','#401e2c']:['#ffd77e','#fff1ad','#efbe7b','#bd794c','#774236'])),color,4);
      g.clip(cloth);
      const folds=[0,.066,.104,.19,.232,.35,.414,.52,.617,.71,.744,.814,.90,.97,1];
      for(let j=1;j<folds.length;j++){
        const u=folds[j-1],v=folds[j],middle=(u+v)/2;
        const from=point(u,.6),to=point(v,.6);
        const mul=adult?'#32132b80':'#773e3058';
        const strips=[...column(u),...column(v).reverse()];
        const colors=j%3?[mul,'#70372309','#ffdb9554','#a347310a']:['#ffe4951c','#54263543',mul];
        polygon(strips.flat(),fill(from[0],0,to[0],0,...colors));
        const sparkle=column(middle).slice(2+(j%4),10-(j%3));
        line('M'+sparkle.map(p=>p.join(' ')).join('L'),j%2?'#ffeab14a':'#632f2641',1.5);
      }
      rect(origin-width,top-30,width*2,high+10,fill(0,top-4,0,top+high*.77,'#4716266a','#4723300a','#73512300'));
      for(const [v,w,c] of [[.996,13,color],[.97,4,adult?'#e19b59':'#bc6535'],[.937,10,adult?'#582132':'#a45029'],
        [.91,4,adult?'#d99154':'#7f3c2a'],[.896,2,'#f8c776'],[.867,1.7,'#54271e81']]){
        line('M'+edge(v).map(p=>p.join(' ')).join('L'),c,w);
      }
      const stitch=[];
      for(let i=0;i<=66;i++){
        stitch.push(point(i/66,(i%2===0 ? .927:.946)));
      }
      line('M'+stitch.map(p=>p.join(' ')).join('L'),adult?'#dea45e':'#fac472',1.65);
      g.restore();
      line('M'+edge(1).map(p=>p.join(' ')).join('L'),'#44202d',3);
    }
    function belt(x,y,w){
      begin(x,y,w/240);
      path('M-120 -29Q-18 -6 114 -30L119 20Q3 43 -115 21Z',fill(-116,0,111,0,'#a35525','#6b2e20','#3a2028'),'#421f25',4);
      line('M-113 -16Q-48 4 111 -15M-110 -2Q3 24 101 2','#e38c4b88',4);
      end();
    }
    function child(t,a){
      const x=a.childX,y=-286+6*a.settle+3*cos(t*2);
      begin(x,y);
      path('M-88 21Q-31 -15 59 -6Q120 11 129 49L98 223Q32 244 -108 224L-123 97Q-132 38 -88 21Z',
        fill(-116,0,106,-3,'#fdd27b','#fff1ab','#d09156','#8a4833'),'#4c2028',4);
      path('M-102 41Q-83 163 23 204L-82 192L-8 229L-100 221Z','#9a482e58');
      line('M20 51Q-57 151 18 184M74 70Q10 169 65 213','#a458393f',11);
      path('M-64 -49L50 -49 44 27Q-22 66 -69 5Z','#873c2c');
      path('M-101 16Q-43 61 75 1L104 19Q72 118 -26 100Q-76 80 -101 16Z',fill(-83,12,70,55,'#657488','#38465a','#252739'),'#322331',3);
      line('M-94 24Q-35 91 83 17','#cda462',6);
      begin(-14,-51,1,1,-.115-.13*ease(t,.32,1.4)+.073*ease(t,2.4,3.6));
      path('M-84 -69Q-106 -50 -92 -18L-105 -4Q-108 1 -96 4Q-86 62 -41 59L57 32Q104 -147 -84 -69Z',
        fill(-108,-37,-42,4,'#ffcd7d','#bb633b','#793425'),'#44202b',3);
      line('M-98 10L-87 9M-87 -25L-74 -27','#461d21',4);
      oval(-87,-20,4,3,'#321527');
      for(let j=0;j<25;j++){
        const a=PI*1.25+j*.202,r=89-9*(j%3),x=cos(a)*r*.93+10,y=sin(a)*r*.84-27;
        oval(x,y,21+6*sin(j),21+3*cos(j),fill(x-22,y-22,x-4,y+6,'#af5b31','#482127','#211423'));
      }
      oval(3,-34,86,81,'#271722',.1);
      for(let j=0;j<52;j++){
        const a=j*2.4,r=Math.sqrt(j/52)*79,x=cos(a)*r+9,y=sin(a)*r-37;
        oval(x,y,20,18,fill(x-16,y-19,x+1,y+13,'#673026','#311823','#1d1421'));
        if(x<0&&j%2)line('M'+(x-16)+' '+y+'q4 -16 17 -17','#b266394f',3.6);
      }
      path('M-90 -50Q-102 -42 -93 -18L-106 -4Q-109 0 -95 4L-89 23Q-82 46 -60 47L-30 44Q-48 37 -57 -6L-68 -12 -72 -41Z',
        fill(-101,0,-48,-8,'#ffce81','#c1683e','#96392c'));
      line('M-94 -25Q-86 -31 -75 -28M-92 12L-81 10','#461a20',3);
      oval(-88,-17,5,3,'#29171d');oval(-90,-18,1,1,'#fff');
      oval(-51,-4,10,15,'#a8522e',.2,'#5a2827',2);
      end();
      end();
      belt(x,-65,226);
      begin(x,y);
      path('M80 21Q154 12 164 103L157 164Q112 186 65 165L58 88Q49 49 80 21Z',
        fill(63,60,139,87,'#db9451','#ffdc8c','#995132'),'#592931',4);
      line('M70 148Q116 165 157 142','#9a492a',8);
      path('M83 170Q85 241 56 287Q42 307 42 336L38 363Q42 381 51 376Q63 385 68 377Q82 381 86 368L98 336Q107 316 105 294Q132 248 147 172Z',
        fill(58,220,134,254,'#ef9951','#be673d','#793026'),'#552530',3);
      path('M87 278Q76 300 52 310L43 370Q50 376 53 360Q49 382 61 375Q69 368 73 335Q89 318 87 278Z','#ed954e5d');
      line('M51 373L56 335M67 374L72 339M81 370L88 342','#622824',2.3);
      path('M90 305Q66 319 64 340Q66 354 74 349L98 326Q103 318 103 307',
        fill(75,316,97,328,'#d57644','#ae5833'),'#702522',2.2);
      oval(72,341,4,6,'#df9860',.42);
      end();
    }
    function adult(t){
      begin(746,-560,1,1,.016*sin(1.2*t));
      path('M-155 336L-115 162Q-130 50 -85 10L-38 -25 90 -7Q189 10 169 176L129 337Q-6 366 -155 336Z',
        fill(-144,29,122,53,'#fd9e52','#c24f31','#762e31','#4b2130'),'#401a26',5);
      path('M130 94Q99 230 -61 301Q71 291 114 254L31 318L117 313Z','#37192775');
      path('M-107 -161Q-133 -125 -119 -80L-139 -47Q-141 -40 -126 -38L-115 -12Q-101 13 -61 -2L-63 37L58 11L51 -168Z',
        fill(-130,-111,-12,-54,'#ffe198','#b55e32','#753629'),'#401e28',4);
      line('M-121 -75L-104 -77 M-127 -32L-111 -33','#531f21',5);
      path('M-118 -65Q-110 -74 -95 -68Q-108 -55 -118 -65Z','#ffe4ba','#4e2123',2.7);
      oval(-112,-66,5,4,'#2e1420');oval(-114,-67,1.2,1.2,'#fff');
      const flick=16*sin(t*3.1)+12*cos(t*1.89);
      path('M-122 -116Q-121 -245 12 -229Q117 -213 106 -68Q148 40 217 137L'+(219+flick)+' 451Q176 449 145 485L56 253Q12 127 -58 34Q-93 1 -103 -68Z',
        fill(-84,-90,179,-114,'#fff3b3','#e3ac70','#af714d','#805042','#482936'),'#532833',4);
      path('M-119 -137Q-71 -202 46 -177Q-20 -121 -93 -107Z','#f6c98a');
      line('M-111 -118Q4 -158 78 -121M-98 -75Q-52 65 78 154M-23 -72Q32 108 175 299','#7046368f',9);
      line('M-106 -149Q22 -241 87 -147 M-88 -102Q12 68 154 117','#ffedb191',7);
      line('M148 337L180 446 M177 352L196 428','#c27440',8);
      end();
      belt(732,-248,270);
    }
    function arm(a){
      // 아이의 어깨에 손을 얹고 팔꿈치를 굽힌다.
      const w=a.childX+123;
      path('M760 -509Q786 -558 837 -527Q891 -493 841 -420L741 -283Q688 -210 630 -226L'+(w+37)+' -238L'+(w+35)+' -319Q601 -310 630 -337Q703 -421 760 -509Z',
        fill(673,-442,736,-277,'#f28d45','#c4552d','#9b3928','#632030'),'#472433',4);
      path('M828 -480Q776 -349 673 -336Q712 -340 737 -356L704 -313Q770 -335 828 -480Z','#7c2e295f');
      line('M755 -459Q731 -413 672 -358M707 -379Q691 -352 662 -349M627 -325Q599 -314 565 -310','#ef9e548a',6);
      line('M'+(w+65)+' -316l12 77 M'+(w+47)+' -318l12 78','#e1a156',7);
      begin(w,-267);
      path('M46 -45Q-13 -56 -29 -42Q-79 -30 -83 -1Q-84 11 -74 15Q-71 28 -59 26Q-52 36 -43 33Q-34 44 -23 39L4 17Q27 17 56 -22Z',
        fill(-29,-34,-11,29,'#fda25b','#b75a30','#76342e'),'#532025',3);
      line('M-74 14Q-57 -17 -42 -16 M-58 24Q-45 -4 -29 -4 M-42 32Q-29 10 -18 5','#783127',2.5);
      for(let i=0;i<4;i++)oval(-74+15*i,6+8*i,4.7,7,'#e99455',.57);
      end();
    }
    // 모래는 발끝이 떨어질 때와 닿을 때만 튄다. 로컬 좌표의 포물선이 바닥 아래로 향하면 그리기를 그친다.
    const grains=Array.from({length:113},()=>({
      life:.48+.64*rnd(),speed:rnd()*134+22,height:44+rnd()*174,r:rnd()**2*2+.5,delay:rnd()*.15,
      drift:42*rnd(),tint:['#ffdc99','#df8c4e','#bc6032','#773628'][Math.floor(rnd()*4)]
    }));
    function spray(x,y,age,side){
      if(age<=0||age>1.9)return;
      begin(x,y);
      for(const grain of grains){
        const dt=age-grain.delay;
        if(dt<0||dt>grain.life)continue;
        const dy=dt*(390*dt-grain.height);
        if(dy>0)continue;
        oval(side*(dt*grain.speed+grain.drift),dy,grain.r,grain.r*.72,grain.tint,dt*4);
      }
      for(let i=0;i<9;i++){
        const dt=age-grains[i].delay,life=dt/(grains[i].life*1.45);
        if(dt<0||life>1)continue;
        const r=18+life*69;
        g.globalAlpha=.14*(1-life);
        const x=side*(life*137+grains[i].drift)-8,y=-15-grains[i].height*.35*life;
        rect(x-r,y-r,r*2,r*2,light(x,y,r,'#ffdb8f','#ffbd7400'));
      }
      end();
    }
    const flecks=Array.from({length:64},()=>[rnd()*1290,rnd()*651,7+rnd()*25,rnd()*1.6]);
    const texture=el('canvas',{width:200,height:200});
    const grain=texture.getContext('2d'),paper=grain.createImageData(200,200);
    for(let i=0;i<paper.data.length;i+=4){
      const n=255*rnd();paper.data.set([n,n,n,31],i);
    }
    grain.putImageData(paper,0,0);
    const fleck=ctx.createPattern(texture,'repeat');
    const vignette=light(478,290,594,'#42133100','#22143000','#2c183219','#1616318c');
    cache.clear();
    return function render(t){
      // 시선은 산에서 오른쪽 무리로, 이어 발밑으로 내려간다. 화면 전체를 일률적으로 확대하지 않는다.
      const d=ease(t,1.85,4.59),drift=ease(t,0,2.98);
      const pan=1.0+.021*drift+.25*d;
      const shiftY=-427*d,shiftX=-189*d-16*drift;
      const z=.161+.021*drift+.822*d**1.62+.048*ease(t,4.65,7.97);
      const dx=760-478*d-23*drift-260*z+40*ease(t,5.15,7.9);
      const dy=544-109*d-405*z+17*ease(t,5.5,7.81);
      const a=pace(t);
      ctx.setTransform(screen.width/960,0,0,screen.height/600,0,0);
      g.lineJoin=g.lineCap='round';
      rect(0,0,960,600,'#986548');
      begin(shiftX*.32,shiftY*.88,1+drift*.025);
      sky();cover(-120+t*14.5,-68+8*sin(t*1.46),1190,344);
      end();
      begin(shiftX,shiftY,pan);
      mountains();
      g.globalAlpha=.92;
      stream(81+23*t,69+9*cos(t*1.25),849,187);
      g.globalAlpha=.45;
      stream(352+15*t,149+6*sin(t*1.78),705,102);
      end();
      begin(shiftX*1.2,shiftY*(1.14+.41*d),1+.33*d+.03*drift);
      earth();end();
      begin(dx,dy,z);g.globalAlpha=smooth((d-.06)/.5);sand();end();
      begin(shiftX*1.2,shiftY*(1.14+.41*d),1+.33*d+.03*drift);camp();end();
      begin(-13-17*drift-836*d,shiftY*1.43,1+.065*drift+.85*d);
      canopy();end();
      begin(dx,dy,z);

      ground(t,a);
      sandals(a.left,true,true);sandals(a.right,false,true);
      skirt(t,a,true);adult(t);
      sandals(a.far,true,false);sandals(a.near,false,false);
      skirt(t,a,false);child(t,a);arm(a);
      spray(62,455,t-4.12,-1);spray(334,454,t-5.22,-1);spray(492,452,t-5.36,1);
      end();
      g.save();g.globalCompositeOperation='lighter';
      const amber=.1+.024*sin(t*2.15);
      g.globalAlpha=amber;
      rect(0,0,960,600,light(126,199,790,'#ffb040','#ff842344','#ed8d2000'));
      for(const [x,y,k,r] of flecks){
        g.globalAlpha=.32*(.72+.25*sin(x+t*3));
        oval((x+k*t)%1210-80,(y+cos(t+.32*x)*k+72)%684-42,r,r*.85,'#ffe3ac');
      }
      g.restore();
      g.save();g.globalCompositeOperation='soft-light';rect(0,0,960,600,fleck);g.restore();
      rect(0,0,960,600,vignette);
    };
  }
  // 한 장면만 보관하되 첫 준비도 여러 프레임으로 나눠 도중에 닫을 수 있게 한다.
  let surface,setup,renderPicture;
  function prepare(){
    if(renderPicture)return true;
    if(!surface){
      const width=clamp(Math.round(innerWidth/4)*8,736,1120);
      surface=el('canvas',{width,height:width*5/8,role:'img',
        'aria-label':'구름이 덮인 먼 산에서 백성에게로 시선이 내려가요. 아이가 한 걸음 물러서서 발을 멈춰요.'});
      setup=painter(surface);
    }
    const step=setup.next();
    if(!step.done)return false;
    renderPicture=step.value;setup=null;
    if(!renderPicture)throw new Error('그림 준비 실패');
    return true;
  }
  const looks=[
    ['구름',.94,'먼 산마루를 빽빽한 구름이 덮었어요.'],
    ['백성',3.10,'사람들이 산과 떨어져 서 있어요.'],
    ['발자국',6.48,'아이가 물러선 자리에 발자국이 남았어요.']
  ];
  function button(words,click,cls){
    return app.tapAfterDrag(el('button',{type:'button',class:cls,on:{click}},words));
  }
  function entry({p,save,openDialog,board,photo}){
    const label='구름과 멈춘 발 · 8초';
    const trigger=button(label,start,'sf-story-open');
    trigger.setAttribute('aria-label',label);
    trigger.setAttribute('aria-haspopup','dialog');
    const note=el('small',{});
    trigger.replaceChildren(el('span',{'aria-hidden':'true'},'▶'),el('strong',{},label),note);
    function update(){
      const saved=p.ridgeStory;
      const n=looks.filter((_,i)=>saved?.looked?.[i]===true).length;
      note.textContent=(saved?.ended?'다시 보기':saved?.time?'이어 보기':'선택')+(n?' · 관찰 '+n+'곳':'');
    }
    function start(){
      if(document.querySelector('.sf-story-window'))return;
      const field=BO.sinaiField;
      const paired=photo.querySelector('.sf-pairs')?.open;
      const at=paired?field.point(p.pairedAim,[32,46]):field.point(p.crowdPhoto,field.point(p.finder,[49,46]));
      const shot=paired?'사진 겹치기':p.phase===3?'관찰 기록':p.crowdPhoto?'두 사진':'촬영';
      const state=p.ridgeStory&&typeof p.ridgeStory==='object'&&!Array.isArray(p.ridgeStory)?p.ridgeStory:{};
      const looked=looks.map((_,i)=>state.looked?.[i]===true);
      const reduced=matchMedia('(prefers-reduced-motion: reduce)');
      const controller=new AbortController(),signal=controller.signal;
      const resume=Number.isFinite(state.time)&&!state.ended;
      let time=resume?clamp(state.time,0,8):reduced.matches?looks[1][1]:0;
      let focus=resume&&Number.isInteger(state.focus)&&looks[state.focus]?state.focus:-1;
      let raf=0,last=-1,playing=false,ready=false,dismissed=false,finished=false,halted=false;
      let startTime,base;
      const pane=el('div',{class:'sf-silent-story'});
      const screen=el('div',{class:'sf-film-art'},el('p',{},'그림을 준비하고 있어요.'));
      const controls=el('div',{class:'sf-film-keys'});
      const toggle=button('재생',()=>playing?pause():play(),'sf-film-toggle');
      const returnTo=button('',()=>dialog.close('field'),'sf-film-return');
      const thumb=field.crop('witness',at);
      thumb.setAttribute('aria-hidden','true');
      returnTo.append(thumb,el('span',{},shot+(paired?'로':'으로')));
      const slider=el('input',{type:'range',min:0,max:800,value:0,step:1,'aria-label':'구름과 멈춘 발 · 그림 시각'});
      const clock=el('span',{'aria-hidden':'true'});
      const status=el('p',{class:'sf-film-help',role:'status'});
      const tabs=el('div',{class:'sf-film-looks',role:'group','aria-label':'멈추고 그림 살피기'});
      const choices=looks.map(([word,t],i)=>{
        const item=button(word,()=>{
          if(!ready)return;
          stop();looked[i]=true;focus=i;time=t;paint();show();store();
        },'sf-film-look');
        item.setAttribute('aria-label',word+' 장면에서 멈추기');tabs.append(item);return item;
      });
      controls.append(el('div',{class:'sf-film-bar'},slider,clock),
        el('div',{class:'sf-film-line'},toggle,returnTo),tabs,status);
      pane.append(screen,controls);
      trigger.focus({preventScroll:true});
      const body=openDialog('구름과 멈춘 발',box=>{
        box.append(pane);
        const wind=box.closest('dialog');
        wind.classList.add('sf-story-window');
        wind.querySelector('h2').prepend(el('small',{},'『탐험대 이야기』 · 무음'));
      },cleanup);
      const dialog=body.closest('dialog'),skip=dialog.querySelector('header button');
      function store(){
        if(!ready)return;
        p.ridgeStory={time:Math.round(time*1000)/1000,ended:finished,looked,focus};
        last=Math.floor(time);save();
      }
      function show(){
        pane.dataset.playing=String(playing);
        toggle.disabled=slider.disabled=!ready;
        toggle.textContent=playing?'잠깐 멈춤':time>=8?'다시 보기':time>0?'이어 보기':'재생';
        skip.textContent=playing||!ready?'건너뛰기':'닫기';
        choices.forEach((item,i)=>{
          item.disabled=!ready;item.dataset.seen=String(looked[i]);
          item.setAttribute('aria-pressed',String(i===focus));
        });
        status.textContent=!ready?'원래 촬영 위치를 그대로 두었어요.':
          focus>=0?looks[focus][2]:playing?'그림이 끝나면 보던 자리로 돌아가요.':
          reduced.matches?'멈춘 그림이에요. 보고 싶은 곳을 골라요.':'보고 싶은 장면을 골라요.';
      }
      function paint(){
        renderPicture(time);
        slider.value=String(Math.round(time*100));
        const seconds=Math.floor(time);
        const label='0:0'+seconds+' / 0:08';
        if(clock.textContent!==label){
          clock.textContent=label;slider.setAttribute('aria-valuetext',seconds+'초 / 8초');
        }
      }
      function stop(){
        cancelAnimationFrame(raf);playing=false;
      }
      function pause(){
        stop();show();store();
      }
      function end(){
        if(!dialog.open||!playing)return;
        finished=true;playing=false;store();show();dialog.close();
      }
      function tick(now){
        if(!playing||!dialog.open)return;
        if(document.hidden){pause();return;}
        startTime??=now;
        time=Math.min(8,base+(now-startTime)/1000);
        paint();
        if(time>=8){raf=requestAnimationFrame(end);return;}
        if(Math.floor(time)!==last)store();
        raf=requestAnimationFrame(tick);
      }
      function play(){
        if(!ready||!dialog.open)return;
        stop();focus=-1;
        if(time>=8)time=0;
        base=time;playing=true;startTime=null;
        paint();show();raf=requestAnimationFrame(tick);
      }
      function cleanup(){
        if(dismissed)return;
        dismissed=true;stop();controller.abort();store();
        if(surface&&screen.contains(surface))surface.remove();
        update();
        // 손과 키보드가 향하던 원래 관측창을 유지한다. 사진을 찍거나 위치를 덮어쓰지 않는다.
        if(!trigger.isConnected)return;
        // ‘두 사진으로’와 ‘관찰 기록으로’는 촬영판 아래에 있는 각각의 실제 목적지로 간다.
        // 닫기나 Esc로 나온 경우에는 바로 다시 열 수 있도록 원래 단추를 유지한다.
        if(dialog.returnValue==='field'&&board.tabIndex!==0){
          const panel=photo.closest('.sf-ridge')?.querySelector('.sf-panel');
          const destination=panel?.querySelector('.sf-pick')||panel?.querySelector('.sf-task-title');
          if(destination){
            destination.focus({preventScroll:true});
            const view=destination.closest('.sf-prints')||destination;
            view.scrollIntoView({block:view===destination?'start':'center',behavior:'instant'});
            return;
          }
        }
        const target=board.tabIndex===0?board:trigger;
        target.focus({preventScroll:true});
        const outer=target.closest('.sf-scroll')?.getBoundingClientRect();
        const r=target.getBoundingClientRect();
        if(!outer||r.top<outer.top||r.bottom>outer.bottom)target.scrollIntoView({block:'center',behavior:'instant'});
      }
      slider.addEventListener('input',()=>{
        stop();focus=-1;time=+slider.value/100;paint();show();
      });
      slider.addEventListener('change',store);
      function hide(){halted=true;if(playing)pause();}
      for(const event of ['blur','pagehide'])window.addEventListener(event,hide,{signal});
      document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();},{signal});
      reduced.addEventListener('change',()=>{if(reduced.matches)hide();},{signal});
      function load(){
        if(!dialog.open||!dialog.isConnected)return;
        try{
          if(!prepare()){raf=requestAnimationFrame(load);return;}
        }catch{
          setup=surface=renderPicture=null;
          screen.replaceChildren(el('p',{},'구름이 덮인 시내산에서 사람들이 멀리 떨어져 서 있어요.'));
          status.textContent='그림을 열 수 없어요. 보던 자리로 돌아갈 수 있어요.';
          skip.textContent='닫기';return;
        }
        ready=true;screen.replaceChildren(surface);
        if(!resume&&!reduced.matches&&!document.hidden&&!halted)play();
        else {paint();show();}
        if(document.activeElement===dialog.querySelector('h2'))toggle.focus({preventScroll:true});
      }
      show();raf=requestAnimationFrame(load);
    }
    update();return trigger;
  }
  BO.sinaiStory={entry};
})();
