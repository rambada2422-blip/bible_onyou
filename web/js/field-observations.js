// Optional field sketches. The six-second films and manuscript always remain in their own screen.
(() => {
  'use strict';
  const W=720,H=510,pi=Math.PI,tau=2*pi;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const ease=n=>(n=clamp(n),n*n*(3-2*n));
  const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function gradient(c,x,y,X,Y,...tones){
    const g=c.createLinearGradient(x,y,X,Y);
    tones.forEach((color,i)=>g.addColorStop(i/(tones.length-1),color));return g;
  }
  function oval(c,x,y,a,b,color,rot=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,rot,0,tau);c.fill();
  }
  function path(c,d,fill,stroke,w=1){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.lineWidth=w;c.lineCap=c.lineJoin='round';c.strokeStyle=stroke;c.stroke(p);}
    return p;
  }
  function shadow(c,x,y,w,h,alpha=.7){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(45,21,9,'+alpha+')');g.addColorStop(1,'#39160400');
    oval(c,0,0,1,1,g);c.restore();
  }
  function speckle(c,count,w,h,x,y,size,seed=2){
    const r=rand(seed);
    for(let i=0;i<count;i++){
      const a=.3+r()*size;
      oval(c,x+r()*w,y+r()*h,a,a*(.25+.5*r()),r()>.5?'#42190c28':'#ffeeb64a',r()-.5);
    }
  }
  function layer(draw){
    const el=document.createElement('canvas');el.width=W;el.height=H;draw(el.getContext('2d'));return el;
  }
  function ground(c){
    c.fillStyle=gradient(c,0,0,0,H,'#88512c','#efb575','#ae6538');
    c.fillRect(0,0,W,H);
    const r=rand(127);
    for(let i=0;i<300;i++)oval(c,r()*W,r()*H,12+r()*83,2+r()*24,r()>.5?'#6832190c':'#ffeaba15',r()*.2);
    for(let i=0;i<85;i++){
      const x=r()*W,y=r()*H,a=.8+r()*5;
      shadow(c,x-a,y+1,2*a,a);
      oval(c,x,y,a,.45*a,gradient(c,x,y-a*.4,x,y+.4*a,'#ffd497','#945029'),r()-.5);
    }
    speckle(c,14000,W,H,0,0,1.35);
  }
  function doorway(c){
    ground(c);
    c.fillStyle=gradient(c,0,0,0,178,'#7cb7c6','#fff2ba','#cf8945');
    c.fillRect(0,0,W,178);
    path(c,'M0 140L58 105L112 124L179 94L226 102L285 83L440 123V170H0Z','#b59052');
    const r=rand(975);
    for(let i=0;i<180;i++)oval(c,r()*410,138+r()*28,14,7,r()>.45?'#989137':'#73732d');
    for(let x of [115,270]){
      c.save();c.translate(x,146);if(x===270)c.scale(.61,.61);
      path(c,'M-4 0Q-17 -54 1 -91Q-9 -56 7 0Z','#89592b');
      for(let a=-1.25;a<1.4;a+=.33){
        c.save();c.translate(1,-89);c.rotate(a);
        path(c,'M0 0Q19 -31 57 -4Q27 -15 0 0',a>0?'#68601d':'#a1972e');c.restore();
      }
      c.restore();
    }
    path(c,'M0 156H300V190H0Z','#ce905c');
    path(c,'M0 0H73L68 219L0 226Z M292 0H720V255L294 207Z',gradient(c,304,38,565,165,'#6a3921','#9f603b','#562a19'));
    path(c,'M275 0H293L297 208L275 216Z M15 0H58L46 214L15 228Z','#502d1c');
    path(c,'M0 216L295 204L319 226L0 257Z','#f3c487');
    path(c,'M0 257L319 226V254L0 295Z',gradient(c,0,249,0,287,'#804627','#b87743'));
    path(c,'M0 295L319 254L640 510H0Z','#ffe5a73d');
    // Earthenware bowl with a rolled rim and proofed dough.
    shadow(c,601,342,212,48);
    path(c,'M433 184Q440 289 512 337Q608 369 692 325L735 189Z',gradient(c,443,210,733,267,'#eab468','#ae572d','#74341b','#532418'));
    oval(c,589,186,157,49,'#ffdc8a');oval(c,589,186,147,43,'#67311e');
    path(c,'M455 195C444 127 533 93 592 117Q686 111 717 201C670 229 490 238 455 195Z',gradient(c,529,125,567,228,'#fff1bd','#f3ce87','#b97a43'));
    path(c,'M475 176Q486 136 559 138 M560 157Q607 127 650 153',null,'#fff6ce99',5);
    path(c,'M433 186C460 258 733 237 744 191',null,'#803317',14);
    path(c,'M434 185C460 250 733 234 744 189',null,'#f2b268',7);
    path(c,'M459 265Q572 320 720 267 M465 276Q572 333 711 281',null,'#f2b268a0',4);
    speckle(c,8500,W,277,0,0,1.2);
    for(let i=0;i<680;i++){
      const a=r()*tau,d=r()*r();
      oval(c,536+165*d*Math.cos(a),377+53*d*Math.sin(a),.4+r()*2,1,'#fff5d791');
    }
  }
  function jump(t){
    const f=clamp((t-.4)/1.06),g=clamp((t-2.12)/1.11);
    const h=4*f*(1-f)+4*g*(1-g);
    return {x:136+118*f+174*g,y:203+96*f+105*g,h,
      turn:Math.sin(f*tau)+Math.sin(g*tau),
      squash:Math.max(0,1-Math.min(Math.abs(t-.28),Math.abs(t-1.52),Math.abs(t-2),Math.abs(t-3.29))*6)};
  }
  function frog(c,t,found){
    const {x,y,h,turn,squash}=jump(t),scale=.49+(y-203)*.0027;
    if(found){
      c.save();c.setLineDash([5,13]);
      path(c,'M136 203Q195 7 254 299Q341 28 428 404',null,'#fff3b3',5);c.restore();
    }
    shadow(c,x-9,y+2,scale*(106-19*h),scale*27,.8-.56*h);
    c.save();c.translate(x,y-136*h);c.scale(scale,scale);c.rotate(-.32*turn);c.scale(1,1-.26*squash);
    const olive=gradient(c,0,-76,19,-9,'#cdce56','#718435','#465924','#252f14');
    function limb(pts,width){
      const d='M'+pts.map(a=>a.join(' ')).join('L');
      path(c,d,null,'#303313',width+3);path(c,d,null,olive,width);
      path(c,d,null,'#a2a342',width*.32);
      const [X,Y]=pts[2];
      for(let i=-1;i<=1;i++){
        const b=X+17-19*h+5*i,e=Y+5*i;
        path(c,'M'+X+' '+Y+'L'+b+' '+e,null,'#737130',3);oval(c,b,e,2.9,2,'#a59739');
      }
    }
    limb([[19,-35],[29,-15],[51+16*h,-5-24*h]],8);
    const belly=gradient(c,0,-50,0,-7,'#69772b','#ffefa8','#a5934e');
    path(c,'M-62 -21Q-47 -67 12 -68Q45 -74 72 -47Q46 -9 4 -7Q-49 -3 -62 -21Z',belly,'#303313',2);
    path(c,'M-62 -21Q-47 -67 12 -68Q45 -74 72 -47Q47 -34 21 -39Q-2 -40 -41 -14Z',olive);
    path(c,'M-53 -34Q-24 -64 26 -62',null,'#f1e087',3);
    const r=rand(27);
    for(let i=0;i<25;i++)oval(c,r()*61-42,r()*14-49,1+r()*5,1+r()*3,'#2536158a',-.21);
    limb([[-47,-29],[-7-66*h,-20],[-65-55*h,-8+19*h]],16);
    limb([[14,-29],[5+27*h,-12],[32+22*h,-3-19*h]],10);
    oval(c,-27-16*h,-25,33-10*h,14,olive,-.3+.26*h);
    path(c,'M-46 -27L-29 -20M-31 -35L-15 -24',null,'#39431b',5);
    oval(c,28,-63,18,16,olive);
    const blink=1-.92*Math.max(0,1-Math.min(Math.abs(t-1.86),Math.abs(t-3.66))*13);
    oval(c,31,-65,13,12*blink,'#292810');oval(c,31,-65,11,10*blink,'#e2b541');
    oval(c,32,-64,10,5*blink,'#151910');oval(c,35,-68,2.2,2*blink,'#fff');
    oval(c,61,-52,2.2,1.3,'#343616');
    path(c,'M17 -42Q40 -34 71 -47',null,'#362912',2);
    c.restore();
    const d=Math.min(t-1.46,t>=3.23?t-3.23:5);
    if(d>0&&d<.49){
      c.save();c.globalAlpha=1-d*2;
      for(let i=0;i<18;i++)oval(c,x-20-170*d*r(),y-80*r()*d,2+d*6,2+d*5,'#fff3ba9c');
      c.restore();
    }
  }
  // One world coordinate system for the bare soil and for the optical image.
  function mites(c,t,detail){
    const r=rand(18);
    for(let i=0;i<66;i++){
      const a=r()*tau,d=18+45*Math.sqrt(r());
      const x=[359,170,547][i%3]+Math.cos(a)*d*1.65,y=[356,296,410][i%3]+Math.sin(a)*d*.73;
      c.save();
      if(i<3)c.translate(355+i*7,352+(i%2)*10);
      else c.translate(x+7*Math.cos(t+a),y+4*Math.sin(t+a));
      c.rotate(t+a);
      shadow(c,-1,1,5,3);
      if(detail){
        for(let k=-1;k<=1;k++)for(let sign of [-1,1]){
          const f=.65*Math.sin(13*t+k*3+sign);
          path(c,'M'+k+' 0l'+(k+f)+' '+sign*1.7+'l'+(.4+f)+' '+sign*1.3,null,'#371906',.5);
        }
        path(c,'M2 0L3 -1M2 0L3 1',null,'#331601',.3);
      }
      oval(c,-1.1,0,2,1.4,'#452510');oval(c,1.2,0,1.1,1.1,'#211506');
      oval(c,-.8,-.5,1,.4,'#986533');c.restore();
    }
  }
  function soil(c){
    ground(c);
    const r=rand(92);
    for(let i=0;i<140;i++){
      const x=r()*W,y=80+r()*H;
      path(c,'M'+x+' '+y+'q8 -4 '+19*r()+' '+(r()-.5)*15,null,'#50250f44',1+r()*2);
    }
    // Tree canopy shadow on the ground.
    const leaves=layer(shade=>{
      path(shade,'M-30 104Q160 174 209 66M128 137L240 162',null,'#2a1a1590',25);
      for(let i=0;i<120;i++)oval(shade,240*r(),66+r()*180,27,10,'#2b231633',r()*pi);
    });
    c.save();c.filter='blur(10px)';c.drawImage(leaves,0,0);c.restore();
  }
  function lens(c,t,back,{x,y}){
    mites(c,t,false);
    const radius=110;
    c.save();c.translate(x,y);c.rotate(-.76);
    shadow(c,-3,182,30,112);
    path(c,'M0 103V257',null,'#462613',39);
    path(c,'M0 103V257',null,gradient(c,-15,0,15,0,'#915222','#d59249','#743e1d'),33);
    for(let yy of [130,140,233,242])path(c,'M-17 '+yy+'h34',null,'#e4b65d',5);
    c.restore();
    c.save();c.beginPath();c.arc(x,y,radius,0,tau);c.clip();
    c.translate(x,y);c.scale(5,5);c.translate(-x,-y);
    c.drawImage(back,0,0);mites(c,t,true);
    c.restore();
    c.beginPath();c.arc(x,y,radius,0,tau);
    c.fillStyle=gradient(c,x-90,y-85,x+90,y+90,'#e6ffff75','#84efd405','#b2fff726');
    c.fill();
    for(const [w,color] of [[22,'#392718'],[17,gradient(c,x-80,y-100,x+80,y+100,'#fff2be','#9e5422','#f4c877','#b36b2f')],[4,'#85421f']]){
      c.lineWidth=w;c.strokeStyle=color;c.stroke();
    }
    c.beginPath();c.arc(x,y,91,pi*1.07,pi*1.44);c.strokeStyle='#ffffedb8';c.lineWidth=6;c.stroke();
  }
  function post(c,x,y,width,height){
    c.save();c.translate(x,y);
    const outline=path(c,'M0 5Q26 -4 '+width+' 2L'+width+' '+height+'H0Z',gradient(c,0,0,width,0,'#a86c35','#c88a50','#805027','#532f1a'));
    c.clip(outline);
    const r=rand(x+6);
    for(let i=0;i<width*1.5;i++){
      const X=r()*width,Y=r()*.7*height;
      path(c,'M'+X+' '+Y+'q'+(r()-.5)*11+' 57 0 '+r()*.46*height,null,r()>.5?'#42210747':'#ffe9b037',1+r()*2);
    }
    speckle(c,1200,width,height,0,0,1.3);c.restore();
  }
  function calf(c){
    shadow(c,77,341,163,24);
    for(let [x,y,color] of [[59,329,'#512615'],[34,346,'#99512d']]){
      c.save();c.translate(x,y);
      path(c,'M-31 -146L-13 -74L-9 -31L-7 -4H11L9 -37L17 -68L16 -145Z',color);
      path(c,'M-8 -18L-6 -3L16 -5L11 -18Z','#32201b');c.restore();
    }
    const hide=gradient(c,43,124,73,267,'#db8f4a','#a04c27','#73351e','#421e15');
    path(c,'M-24 140Q12 128 46 142Q84 119 119 143L214 200L181 252L90 228Q59 272 -23 248Z',hide);
    path(c,'M39 140Q76 140 65 169Q48 200 62 231Q20 207 29 187Q44 171 39 140Z','#ffe8bd');
    path(c,'M105 160Q133 207 167 237',null,'#69361b',3);
    c.save();c.translate(176,186);c.rotate(.83);
    path(c,'M8 5Q-5 -37 26 -21Q40 -13 43 0Q53 -6 94 -2Q121 9 111 34Q63 65 29 62Q-8 57 8 5Z',
      gradient(c,40,-16,51,54,'#eda65c','#b86332','#6e301c'));
    path(c,'M33 -5Q22 -32 -7 -42Q11 -10 33 -5Z','#ffe2aa');
    path(c,'M28 5Q14 -18 -40 -3Q-27 31 28 5Z','#854322');
    path(c,'M20 4Q-14 18 -31 0Q-9 -5 20 4Z','#c58464');
    path(c,'M89 0Q112 -10 117 18Q122 39 92 44Q82 30 89 0Z','#52362d');
    oval(c,105,9,6,4,'#170f0b');oval(c,49,13,8,6,'#3d261a');
    oval(c,53,11,2,2,'#fff7db');c.restore();
    path(c,'M139 153Q125 209 95 227',null,'#442419',8);
    path(c,'M139 153Q125 209 95 227',null,'#d09646',3);
    path(c,'M98 223Q112 215 116 242L90 246Q89 227 98 223Z',gradient(c,92,229,113,233,'#79370e','#ffce65','#884012'));
    oval(c,103,246,5,4,'#442411');
  }
  function pen(c,before=false){
    ground(c);
    c.fillStyle=gradient(c,0,0,0,181,'#95c4c7','#fff0c1','#cf944b');c.fillRect(0,0,W,184);
    path(c,'M0 139Q260 143 352 122T720 131V198H0Z','#ae803e');
    path(c,'M0 105L66 101L186 110L415 112V259L0 270Z M588 118L720 112V275L587 268Z',
      gradient(c,0,105,0,269,'#ffc88a','#af703d','#854b2c'));
    path(c,'M0 102L87 97L181 103L392 101L415 111L0 115Z','#ffe0a0');
    path(c,'M0 274L413 257L564 321L0 358Z','#53271763');
    path(c,'M404 142L502 117V221L404 258Z','#94582c','#4c2611',4);
    for(let i=0;i<6;i++)path(c,'M'+(407+i*18)+' '+(144-4*i)+'v104',null,'#563219',4);
    path(c,'M405 236L502 142M405 159L502 134M405 239L502 206',null,'#58351e',9);
    const r=rand(27);
    post(c,30,40,46,287);
    if(before)calf(c);
    shadow(c,288,403,199,42);
    for(let i=0;i<220;i++){
      const x=r()*280+133,y=389+r()*49;
      path(c,'M'+x+' '+y+'l'+(r()-.5)*63+' '+(r()-.5)*21,null,i%2?'#f5ce76':'#855124',2);
    }
    for(let x of [175,352])path(c,'M'+x+' 327l-16 78m0 -78l22 65',null,'#522d17',16);
    path(c,'M117 293L175 269L435 283L391 315Z','#512f16','#e3ad66',8);
    for(let i=0;i<230;i++){
      const x=177+r()*186,y=283+r()*21;
      path(c,'M'+x+' '+y+'l'+(r()-.5)*102+' '+(r()-.7)*42,null,i%2?'#e3a849':'#ffee98',2);
    }
    path(c,'M115 294L393 310L434 282L422 332L386 359L144 343Z',gradient(c,0,290,0,348,'#c38d4c','#865022','#4c2610'),'#603816',4);
    path(c,'M116 294L393 310L434 282',null,'#fed384',5);
    path(c,'M0 0H263L218 66L0 93Z','#5e361c');
    for(let i=0;i<350;i++)path(c,'M'+r()*226+' 5l'+(10+r()*36)+' '+r()*75,null,i%2?'#be873e85':'#ebc37a49',2);
    speckle(c,11000,W,H,0,0,1.35);
    post(c,530,38,106,493);
    oval(c,580,140,40,38,'#552f19');oval(c,580,136,32,33,gradient(c,556,108,594,156,'#ffd586','#5a3115','#8e5825'));
  }
  function halter(c,t){
    const a=.59*Math.exp(-.66*t)*Math.cos(t*4.6);
    c.save();c.translate(575,136);
    // The free lower loop trails the attachment during each swing.
    function strap(x,y,p,q){
      path(c,'M'+x+' '+y+'L'+p+' '+q,null,'#361a0b',17);
      path(c,'M'+x+' '+y+'L'+p+' '+q,null,'#a8612c',12);
      path(c,'M'+(x-3)+' '+y+'L'+(p-3)+' '+q,null,'#e49b52',2);
    }
    const bar=[];
    for(const side of [-1,1]){
      let x=side*15,y=-3;
      for(let i=1;i<=34;i++){
        const u=i/34,b=a+.15*Math.exp(-.93*t)*Math.sin(t*4.6)*u;
        const h=218*u,w=side*(15+46*Math.sin(pi*u));
        const X=w*Math.cos(b)-h*Math.sin(b),Y=h*Math.cos(b)+w*Math.sin(b);
        strap(x,y,X,Y);x=X;y=Y;
        if(i===12)bar.push([x,y]);
      }
    }
    strap(...bar[0],...bar[1]);
    c.rotate(a);strap(-15,219,15,219);strap(0,236,17,309);
    for(let y of [77,221]){
      oval(c,0,y,18,20,'#43220b');oval(c,0,y,15,17,gradient(c,-9,y-15,11,y+10,'#fff5b3','#733709','#ffca69'));oval(c,0,y,9,11,'#693514');
    }
    c.restore();
    oval(c,575,131,25,23,gradient(c,554,112,589,153,'#ffd182','#7c4117','#452412'));
    oval(c,571,125,14,12,'#381e0f70');
  }
  function kiln(c){
    ground(c);
    c.fillStyle=gradient(c,0,0,0,301,'#7bb5ce','#fbe9bc');c.fillRect(0,0,W,301);
    path(c,'M0 220L396 195L587 222L720 189V324H0Z','#c79765');
    path(c,'M0 270L431 246L720 283V334L0 365Z',gradient(c,0,253,0,359,'#f9d39a','#a16542'));
    shadow(c,151,384,300,59);
    const arch=path(c,'M-51 369Q-43 84 153 84Q316 80 343 362Q154 411 -51 369Z',
      gradient(c,21,126,299,304,'#ed9956','#a8441f','#682918'));
    c.save();c.clip(arch);
    for(let i=0;i<11;i++){
      const y=79+i*27;
      path(c,'M-15 '+y+'q186 31 373 0',null,'#602716aa',4);
      for(let x=(i%2)*32;x<350;x+=64)path(c,'M'+x+' '+(y+13)+'l-2 26',null,'#4d210f66',3);
    }
    speckle(c,6000,360,322,0,70,1.6);c.restore();
    path(c,'M64 390Q48 189 152 187Q245 181 243 381Z','#291c15','#662815',19);
    path(c,'M83 388Q98 240 165 244Q236 240 226 380Z','#140f0e');
    shadow(c,429,460,239,45);
    const heap=path(c,'M188 449Q272 439 324 392L387 357L433 376L490 387L589 458Q401 491 188 449Z',
      gradient(c,358,366,418,453,'#f2ddba','#978475','#574942'));
    c.save();c.clip(heap);speckle(c,6000,383,110,201,354,1.9);c.restore();
    speckle(c,9000,W,H,0,0,1);
  }
  function ash(c,t){
    const lift=ease((t-.34)/1.5),release=ease((t-1.44)/.64),away=ease((t-2)/1.84);
    const x=404+46*lift,y=408-187*lift+128*away;
    for(let side of [-1,1]){
      c.save();c.translate(x+side*(42+43*release),y);c.scale(side,1);c.rotate(.19+.4*release);
      const skin=gradient(c,-38,-47,32,26,'#f4bb7b','#ac603b','#713018');
      path(c,'M-16 95L-22 18Q-47 -18 -26 -49Q17 -61 31 -30L23 8L44 85Z',skin,'#813e22',2);
      for(let i=0;i<4;i++){
        c.save();c.translate(-25+15*i,-29);c.rotate((i-1.3)*(.07+.13*release));
        const length=(40-2*(i-1)**2)*(1+.55*release);
        const d='M0 0Q-1 -27 '+(3-release*5)+' -'+length;
        path(c,d,null,'#71341c',16);path(c,d,null,gradient(c,-6,0,7,0,'#f5bd7e','#b5693f','#904321'),14);
        c.restore();
      }
      path(c,'M-25 6Q-47 -8 -40 -49',null,'#78361d',21);
      path(c,'M-25 6Q-47 -8 -40 -49',null,skin,18);
      path(c,'M-37 55L49 37L182 400L-57 380Z',gradient(c,-33,45,49,59,'#edcd8d','#a07647','#d5ab6d','#754e2d'));
      path(c,'M-33 72L48 53M-32 86L55 64',null,'#945333',6);c.restore();
    }
    const r=rand(27);
    for(let i=0;i<750;i++){
      const start=1.19+r()*.65,dt=Math.max(0,t-start),u=ease((t-start)/.4);
      const X=x*(1-u)+450*u+(r()-.5)*(119+82*dt)+dt*36+14*dt*Math.sin(2*t+i);
      const Y=y*(1-u)+213*u-29-r()*24-129*dt+39*dt*dt+14*Math.sin(i+dt*3)*dt;
      oval(c,X,Y,.62+2.51*r(),.6+r()*1.8,i%4?'#514a44a9':'#eedbcacc',i+dt*5);
    }
  }
  const details={
    '02':{title:'문턱 너머',seconds:4,paint:doorway,
      task:'개구리가 마지막에 내린 곳을 짚어요.',tip:'반죽 그릇 앞을 살펴봐요.',record:'문턱에서 반죽 곁까지 두 번 뛰었어요.',target:()=>[428,372]},
    '03':{title:'휴의 확대경',seconds:3,paint:soil,
      task:'바닥의 점 위로 확대경을 옮겨요.',tip:'아래쪽 작은 점 무리를 찾아요.',record:'점처럼 보이던 작은 벌레가 움직여요.',target:()=>[359,356]},
    '05':{title:'빈 우리',seconds:5,paint:pen,
      task:'고삐가 걸린 문고리를 찾아요.',tip:'고삐 위 둥근 손잡이를 짚어요.',record:'여물은 남았는데 우리 안은 비어 있어요.',target:()=>[575,132]},
    '06':{title:'화덕 옆에서',seconds:4,paint:kiln,
      task:'날아오른 재에 관찰틀을 맞춰요.',tip:'두 손 위로 흩어진 재를 찾아요.',record:'화덕 아래 재가 손에서 하늘로 흩어졌어요.',
      target:t=>{const dt=Math.max(0,t-1.52);return [450+36*dt,172-129*dt+39*dt*dt];}}
  };
  function control(text,action){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;
  }
  function styles(){
    if(document.getElementById('observationStyle'))return;
    const node=document.createElement('style');node.id='observationStyle';
    node.textContent=`
      dialog.field-sketch{position:fixed;inset:0;box-sizing:border-box;margin:auto;padding:12px;border:2px solid #d6ae70;
        width:min(94vw,650px);max-width:94vw;height:fit-content;max-height:95dvh;overflow:auto;border-radius:20px;
        color:#fff2d4;background:#1d3735;font:600 16px/1.42 system-ui,sans-serif;box-shadow:0 12px 45px #00161180;text-align:center;word-break:keep-all}
      .field-sketch::backdrop{background:#051d1bdf}
      dialog.field-sketch canvas{position:static;display:block;width:min(100%,73dvh);height:auto;margin:auto;border-radius:10px;touch-action:none;cursor:crosshair}
      dialog.field-sketch canvas:focus-visible{outline:4px solid #ffda79}
      dialog.field-sketch h2{font-size:18px;color:#fff2d4;margin:0 0 8px}
      dialog.field-sketch p{font-size:16px;color:#fff2d4;min-height:1.5em;margin:6px 0;line-height:1.5}
      dialog.field-sketch footer{position:static;display:flex;gap:6px;flex-wrap:wrap;margin:0}
      dialog.field-sketch button{font:inherit;font-size:15px;font-weight:700;min-width:0;min-height:44px;width:auto;flex:1;padding:6px;
        white-space:nowrap;border:1px solid #ffe49977;border-radius:12px;color:#fff5dc;background:#2e524e}
      dialog.field-sketch button:last-child{color:#402611;background:#ffd489}
      dialog.field-sketch input{box-sizing:border-box;width:100%;accent-color:#efc37b;min-height:44px}
      @media(max-height:410px) and (min-width:530px){
        dialog.field-sketch[open]{width:97vw;max-width:97vw;padding:6px;display:grid;column-gap:10px;
          grid-template-columns:48% minmax(0,1fr);align-items:center;
          grid-template-areas:"head head" "scene words" "scene seek" "scene actions"}
        dialog.field-sketch h2{grid-area:head}
        dialog.field-sketch canvas{grid-area:scene;width:min(100%,106dvh)}
        dialog.field-sketch p{grid-area:words}
        dialog.field-sketch input{grid-area:seek;margin:0}
        dialog.field-sketch footer{grid-area:actions}
      }
    `;
    document.head.append(node);
  }
  function open(id,age,launcher){
    const item=details[id],duration=item.seconds;
    const key='onyou.field-sketch.v1.'+age+'.'+id;
    let state;
    try{state=JSON.parse(localStorage.getItem(key));}catch{}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let found=state?.found===true;
    let t=reduced?duration:Number.isFinite(state?.time)?clamp(state.time,0,duration):0;
    let playing=false,frame=0,last=0,focus=null,moved=false;
    styles();
    const dialog=document.createElement('dialog'),title=document.createElement('h2'),text=document.createElement('p'),
      canvas=document.createElement('canvas'),bar=document.createElement('footer');
    dialog.className='field-sketch';dialog.dataset.scene=id;
    title.textContent='『탐험대 이야기』 '+item.title+' · '+duration+'초';
    dialog.setAttribute('aria-label',title.textContent);text.setAttribute('role','status');
    canvas.width=W;canvas.height=H;canvas.tabIndex=0;
    canvas.setAttribute('role','application');canvas.setAttribute('aria-label',item.task+' 방향키로 이동하고 엔터로 확인해요.');
    const c=canvas.getContext('2d'),back=layer(item.paint);
    const older=id==='05'?layer(c=>pen(c,true)):null;
    const action=control('재생',()=>playing?pause():play());
    const hint=control(age===0?'같이 찾기':'위치 힌트',()=>{
      pause();t=duration;const [x,y]=item.target(t);focus={x,y};text.textContent=item.tip+' 한 번 더 짚어요.';
      canvas.focus({preventScroll:true});draw();
    });
    const leave=control('돌아가기',()=>dialog.close());
    const compare=document.createElement('input');
    compare.type='range';compare.value='0';compare.hidden=!older||!found;
    compare.setAttribute('aria-label','지금부터 이전 우리까지 겹쳐 보기');
    compare.oninput=()=>{
      const p=Number(compare.value);
      text.textContent=p===0?'지금 · '+item.record:p===100?'이전 · 여물통 앞에 송아지가 있어요.':'왼쪽은 이전 우리, 오른쪽은 지금이에요.';
      draw();
    };
    bar.append(action,hint,leave);dialog.append(title,canvas,compare,text,bar);
    text.textContent=found?'기록 · '+item.record:item.task;
    function save(){
      try{localStorage.setItem(key,JSON.stringify({time:t,found}));}catch{}
    }
    function draw(){
      c.drawImage(back,0,0);
      if(id==='02')frog(c,t,found);
      if(id==='03')lens(c,t,back,focus||{x:108+251*ease(t/2.85),y:128+228*ease(t/2.85)});
      if(older){
        const line=W*compare.value/100;
        if(line){
          c.save();c.beginPath();c.rect(0,0,line,H);c.clip();c.drawImage(older,0,0);c.restore();
          c.fillStyle='#fff3b4';c.fillRect(line-2,0,4,H);
        }
        halter(c,t);
      }
      if(id==='06')ash(c,t);
      if(focus&&id!=='03'){
        c.save();c.translate(focus.x,focus.y);
        const bracket='M-51 -21V-45H-25 M25 -45H51V-21 M51 21V45H25 M-25 45H-51V21';
        path(c,bracket,null,'#23211b',10);path(c,bracket,null,'#fff8b2',6);
        oval(c,0,0,5,5,'#fff8b2');c.restore();
      }
      c.fillStyle='#142c2ca8';c.fillRect(0,H-8,W,8);
      c.fillStyle='#fbd28b';c.fillRect(0,H-8,W*t/duration,8);
      const label=playing?'멈춤':t===duration?'다시 보기':t?'이어 보기':'재생';
      if(action.textContent!==label)action.textContent=label;
    }
    function pause(){
      playing=false;cancelAnimationFrame(frame);draw();save();
    }
    function tick(){
      if(!playing||!dialog.isConnected)return;
      if(document.hidden)return pause();
      // The timestamp passed to rAF may predate the first paint by the time
      // spent preparing the artwork. Count only time inside the visible scene.
      const now=performance.now();
      if(last)t=Math.min(duration,t+(now-last)/1000);
      last=now;
      if(t===duration)return pause();
      draw();frame=requestAnimationFrame(tick);
    }
    function play(){
      if(t===duration)t=0;
      compare.value='0';
      text.textContent=found?'기록 · '+item.record:item.task;
      focus=null;last=0;playing=true;draw();frame=requestAnimationFrame(tick);
    }
    function check(){
      const [X,Y]=item.target(t),gap=age===0?90:69;
      const near=(x,y)=>Math.hypot(focus.x-x,focus.y-y)<gap;
      const ready=id==='02'?t>=3.18:id==='06'?t>=1.5:true;
      if(!ready||(!near(X,Y)&&!(id==='03'&&(near(170,296)||near(547,410))))){
        text.textContent=ready?item.tip:'끝 장면에서 다시 짚어 봐요.';return;
      }
      found=true;text.textContent='기록 · '+item.record;
      if(older){
        compare.hidden=false;
        text.textContent='기록 · 손잡이를 밀어 여물통 앞을 견줘요.';
      }
      pause();
    }
    function locate(e){
      const box=canvas.getBoundingClientRect();
      focus={x:clamp((e.clientX-box.left)/box.width)*W,y:clamp((e.clientY-box.top)/box.height)*H};draw();
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);moved=true;locate(e);};
    canvas.onpointermove=e=>{if(moved)locate(e);};
    canvas.onpointercancel=()=>{moved=false;};
    canvas.onpointerup=e=>{if(moved){moved=false;locate(e);check();}};
    canvas.onkeydown=e=>{
      const [dx,dy]={ArrowLeft:[-26,0],ArrowRight:[26,0],ArrowUp:[0,-26],ArrowDown:[0,26]}[e.key]||[0,0];
      if(!focus)focus={x:W/2,y:H/2};
      if(dx||dy){e.preventDefault();focus.x=clamp(focus.x+dx,0,W);focus.y=clamp(focus.y+dy,0,H);draw();}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();check();}
    };
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.onclose=()=>{pause();dialog.remove();launcher.focus({preventScroll:true});};
    launcher.parentNode.append(dialog);dialog.showModal();draw();
    if(!reduced&&!state)play();
  }
  (window.BO ||= {}).fieldObservations={button(id,age=1,before){
    if(!details[id]||!window.HTMLDialogElement)return null;
    const b=control(details[id].title+' · '+details[id].seconds+'초',()=>{before?.();open(id,age,b);});
    b.dataset.observation=id;
    b.style.cssText='min-height:44px;white-space:normal;padding:6px 10px';
    return b;
  }};
})();
