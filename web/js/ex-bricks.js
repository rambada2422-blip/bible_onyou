(() => {
  'use strict';
  const games=window.EX10=window.EX10||{};
  // 출 5:6–19의 배경으로 만든 손놀이. 목표 수치와 보너스는 게임 안의 규칙이다.
  games[3]=function(host,api,s){
    const style=document.createElement('style');
    style.textContent=[
      '.ex3{position:absolute;inset:0;overflow:hidden;background:#cb863c;isolation:isolate;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}',
      '.ex3 canvas,.ex3 .ex3-hot{position:absolute;inset:0;width:100%;height:100%;display:block}',
      '.ex3 .ex3-hot button{position:absolute;display:block;box-sizing:border-box;min-width:0;min-height:0;margin:0;padding:0;background:transparent;border:0;box-shadow:none;touch-action:none;cursor:pointer;border-radius:14px;color:transparent;-webkit-tap-highlight-color:transparent}',
      '.ex3 .ex3-hot button:focus-visible{outline:3px solid white;outline-offset:-4px;box-shadow:0 0 0 3px #143e43}',
      '.ex3 .ex3-status{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden;pointer-events:none}'
    ].join('');
    const root=document.createElement('div');
    root.className='ex3';
    root.innerHTML='<canvas aria-hidden="true"></canvas><div class="ex3-hot" role="group" aria-label="벽돌 만들기"></div><span class="ex3-status" role="status"></span>';
    host.append(style,root);
    const canvas=root.firstChild, hot=canvas.nextSibling, live=root.lastChild;
    const scenery=document.createElement('canvas'), screen=canvas.getContext('2d',{alpha:false});
    const calm=matchMedia('(prefers-reduced-motion: reduce)');
    const levels=[
      // 이름, 그루터기, 흙, 물, 틀, 반죽 횟수, 재료 순서, 틀 순서
      ['첫 손도장',3,1,1,3,3,'','forward'],
      ['붉은 흙 언덕',3,3,1,3,3,'','reverse'],
      ['두 바가지',3,2,2,4,4,'','forward'],
      ['바람 부는 밭',5,1,1,4,4,'','zigzag'],
      ['흙부터 차곡차곡',4,2,2,4,4,'102','reverse'],
      ['다섯 칸 나무틀',4,3,1,5,5,'','shuffle'],
      ['물부터 차곡차곡',4,2,2,4,5,'201','zigzag'],
      ['노을빛 들판',5,3,2,5,5,'012','shuffle'],
      ['달빛 반죽',4,3,2,5,6,'mix','shuffle'],
      ['마지막 질주',5,3,2,5,6,'mix','shuffle']
    ];
    const materials=['그루터기','흙','물'];
    const phaseNames=['재료 모으기','반죽하기','틀에 찍기'];
    const limit=(v,a,b)=>Math.max(a,Math.min(v,b)), stage=()=>limit(Math.floor(api.stage())||1,1,10);
    const ta=Math.PI*2, sin=Math.sin, cos=Math.cos;
    const num=(n)=>{const a=sin(n*78.41)*94185;return a-Math.floor(a)};
    const permute=(n,seed)=>{
      const a=Array.from({length:n},(_,i)=>i);
      for(let i=n-1;i>0;i--){
        const j=Math.floor(num(i+seed)*(i+1));
        [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    };
    function startBatch(){
      s.round=stage();
      const lv=levels[s.round-1];
      s.phase=0;
      s.got=[0,0,0];
      s.knead=0;
      s.done=0;
      s.clean=true;
      s.seed=Math.floor(Math.random()*1000000);
      s.order=lv[6]==='mix'?permute(3,s.seed+10).join(''):lv[6];
      const n=lv[4];
      let order=Array.from({length:n},(_,i)=>i);
      if(lv[7]==='reverse')order.reverse();
      if(lv[7]==='zigzag')order=[0,3,1,2];
      if(lv[7]==='shuffle')order=permute(n,s.seed+53);
      s.orderMold=order;
    }
    if (s.v!==1 || !Array.isArray(s.got) || !Array.isArray(s.orderMold) || !levels[s.round-1]) {
      Object.assign(s,{v:1,batches:0,chain:0,best:0});
      startBatch();
    }
    const level=()=>levels[s.round-1], trueCount=bits=>{let n=0;while(bits){bits&=bits-1;n++}return n};
    const needed=k=>level()[k+1]-trueCount(s.got[k]);
    const active=k=>!s.order || +[...s.order].find(k=>needed(+k)>0)===k;
    const nextMold=()=>s.orderMold.find(i=>!(s.done&(1<<i)));
    const bonus=()=>s.clean?(s.chain>=5?3:s.chain>=2?2:1):0;
    let ctx=screen,w=0,h=0,dpr=1,wide=false,head,field,bench,bowl,rack,unit,dead=false;
    let regions=[], targets=[], particles=[], pointer=null,t=0,acc=0,mixVisual=0;
    let shownStage=stage(), pendingDraw=true, lastHint='', toast=null;
    const scenePalette=[
      ['#49b6c6','#ffe8a2','#c97d38','#8a492f'],
      ['#5dbbd5','#fff4b2','#d49350','#925338'],
      ['#ffa270','#ffda85','#c07145','#753e36'],
      ['#544378','#ffa176','#ad5f49','#572e39'],
      ['#1b3661','#7f91ae','#8a5961','#422e43']
    ];
    function rounded(x,y,a,b,r,fill,outline,size=1){
      ctx.beginPath();ctx.roundRect(x,y,a,b,Math.max(0,Math.min(r,a/2,b/2)));
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(outline){ctx.strokeStyle=outline;ctx.lineWidth=size;ctx.stroke()}
    }
    function oval(x,y,a,b,color,angle=0){
      ctx.beginPath();ctx.ellipse(x,y,Math.max(0,a),Math.max(0,b),angle,0,ta);
      ctx.fillStyle=color;ctx.fill();
    }
    function path(a,fill,stroke,width=1){
      ctx.beginPath();ctx.moveTo(a[0],a[1]);
      for(let i=2;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    const line=(a,c,r)=>path(a,null,c,r);
    function grad(y,end,a,b){
      const g=ctx.createLinearGradient(0,y,0,end);g.addColorStop(0,a);g.addColorStop(1,b);return g
    }
    function local(x,y,scale,draw,rot=0){
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);if(rot)ctx.rotate(rot);draw();ctx.restore();
    }
    function label(text,x,y,size,color,width,align='center',shadow=false){
      ctx.textAlign=align;ctx.textBaseline='middle';
      ctx.font='800 '+Math.round(size)+'px "Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif';
      if(shadow){ctx.fillStyle='#3d201c9e';ctx.fillText(text,x,y+1.5,width)}
      ctx.fillStyle=color;ctx.fillText(text,x,y,width);
    }
    function check(x,y,r){
      oval(x,y,r,r,'#fcf2bc');
      oval(x,y,r*.84,r*.84,'#126959');
      line([x-r*.43,y,x-r*.11,y+r*.29,x+r*.45,y-r*.34],'#fffedc',r*.2);
    }
    // 손으로 그린 듯한 게임 조각. 모든 원점은 물체의 가운데다.
    function straw(){
      for(let i=-3;i<=3;i++){
        const x=i*4.1,y=-19+num(i+11)*8;
        line([i*1.6,15,i*1.45,2,x,y],'#874318',3.8);
        line([i*1.6,14,i*1.45,2,x,y],'#ffe373',2.3);
        line([x-1.45,y,x+1.45,y-.5],'#fffaab',1.5);
        if(i%2)line([i*2,0,i*4,-5,i*5,-5],'#e89d22',1.9);
      }
      path([-8,0,8,-2,8,4,-8,6],'#b14b26','#70361d',1);
      line([-7,1,7,-.5],'#ffab54',1);
      oval(1,2,2.3,2.3,'#ffe784');
    }
    function clay(){
      path([-17,6,-15,-4,-7,-12,6,-14,14,-7,18,6,10,12,-6,14,-15,11],'#b85d32','#692e24',2.2);
      path([-16,4,-13,-4,-6,-11,6,-13,12,-6,7,2,-5,6],'#f39255');
      path([5,5,14,-5,17,6,8,11,-5,13],'#93452e');
      path([-11,-4,-5,-10,4,-11,-2,-6],'#ffcf83');
      oval(5,-3,2,1,'#b24f2d');oval(-6,2,1.7,1,'#cd6532');
    }
    function water(){
      ctx.beginPath();ctx.moveTo(0,-19);ctx.bezierCurveTo(-4,-12,-15,-2,-13,6);
      ctx.bezierCurveTo(-11,21,12,21,13,6);ctx.bezierCurveTo(15,-1,5,-11,0,-19);
      ctx.fillStyle=grad(-17,16,'#a9fbff','#1099ed');ctx.fill();
      ctx.lineWidth=1.9;ctx.strokeStyle='#14566d';ctx.stroke();
      oval(-5,-2,2.5,5,'#f3fffc',.43);
      line([1,12,5,10,8,6],'#72e9ff',2);
    }
    const symbols=[straw,clay,water];
    function brick(){
      path([-18,-5,6,-10,18,-4,-7,2],'#ffbd78','#6f2b18',1.5);
      path([-18,-5,-7,2,-7,10,-18,3],'#b85735','#6f2b18',1.4);
      path([-7,2,18,-4,18,4,-7,10],'#df7641','#6f2b18',1.4);
      line([-16,-5,-7,0,15,-5],'#ffe094',1);
    }
    function palm(x,y,k){
      local(x,y,k,()=>{
        path([-5,4,-1,-18,-3,-34,0,-40,6,-16,3,4],'#78422c');
        for(let i=0;i<6;i++)line([0,-5-i*4,3,-7-i*4],'#cb8752',1.6);
        for(let i=-3;i<=3;i++){
          const dx=i*10,dy=-56+Math.abs(i)*9;
          path([-1,-34,dx*.48,-51,dx,dy,dx*.9,dy+8,dx*.6,dy-2,dx*.5,dy+3,dx*.4,-42],i%2?'#226450':'#4e8352');
          line([-1,-35,dx*.48,-45,dx*.85,dy+1],'#a3b552',1);
        }
        oval(2,-34,3,5,'#cc642e');
      });
    }
    function layout(){
      if(dead)return;
      w=root.clientWidth;h=root.clientHeight;
      if(!w||!h)return;
      pointer=null;particles=[];toast=null;
      wide=w/h>1.22;
      dpr=Math.min(2,devicePixelRatio||1);
      for(const c of [canvas,scenery]){
        c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
        c.getContext('2d').setTransform(c.width/w,0,0,c.height/h,0,0);
      }
      unit=limit(Math.min(w/365,h/465),.84,1.48);
      head=limit(h*(wide ? .145:.175),38,119);
      bench=h*(wide ? .575:.59);
      field=bench-head;
      const span=w*.388;
      regions=[
        {x:0,width:span},{x:span,width:w*.32},{x:w*.708,width:w*.292}
      ];
      const mid=(w>610 ? .37:.39)*w;
      const plate=limit((h-bench)*.2,22,48);
      const remaining=h-bench-plate;
      bowl={x:mid*.5,y:bench+plate+remaining*.49,rx:Math.min(mid*.425,remaining*.59),ry:Math.min(mid*.32,remaining*.37),plate};
      rack={x:mid+4*unit,y:bench+plate+1,width:w-mid-12*unit,height:h-bench-plate-10*unit};
      drawBackground();zones();
      paint();
    }
    function drawBackground(){
      ctx=scenery.getContext('2d');ctx.lineCap='round';ctx.lineJoin='round';
      const pal=scenePalette[Math.min(4,Math.floor((shownStage-1)/2))];
      ctx.fillStyle=grad(0,head,pal[0],pal[1]);ctx.fillRect(0,0,w,bench);
      const dusk=shownStage>=9;
      if(dusk)for(let i=0;i<43;i++)oval(num(i)*w,num(i+30)*head*.76,1.05*unit,.95*unit,'#fff8c8');
      const sy=head*.34,sx=w*.64,sr=head*.21;
      oval(sx,sy,sr*1.65,sr*1.65,'#ffdda538');oval(sx,sy,sr,sr,dusk?'#ffffde':'#fff6ae');
      for(let i=0;i<14;i++){
        const x=w*num(i+7),y=head*num(i+12)*.4;
        oval(x,y,head*.26,head*.032,dusk?'#e9e7d024':'#fff8d15c');
      }
      for(let j=0;j<3;j++){
        const pts=[0,head+2];
        for(let i=0;i<=26;i++)pts.push(w*i/26,head*(.55+j*.145+.1*sin(i*.72+j)-.075*num(i+j*8)));
        pts.push(w,head+2);
        path(pts,[pal[2]+'ac',pal[2],pal[3]][j]);
      }
      for(let i=0;i<11;i++){
        const x=(.27+i*.041)*w, y=head*.93, b=head*(.12+.26*num(i+7)), a=w*.05;
        ctx.fillStyle=i%2?pal[3]:'#9d5132';ctx.fillRect(x,y-b,a,b);
        ctx.fillStyle=i%2?'#db8952':'#c17342';ctx.fillRect(x,y-b,a*.68,b);
        ctx.fillStyle='#ffd394';ctx.fillRect(x-1,y-b,a+2,2);
        rounded(x+a*.18,y-b*.67,a*.2,b*.33,2,dusk?'#ffdb70':'#71412d');
      }
      palm(w*.17,head*1.06,head/59); palm(w*.76,head*.99,head/72);
      for(let i=0;i<3;i++) {
        const x=w*(.41+.047*i),y=head*(.22+.065*sin(i*3.5));
        line([x-5*unit,y-2*unit,x,y,x+5*unit,y-2*unit],'#5b413b',1.4);
      }
      // 세 채집 장소가 한 풍경 안에서 이어진다.
      ctx.fillStyle=grad(head,bench,'#e7ac54','#b86b30');ctx.fillRect(0,head,w,field);
      const bw=regions[1].x,rw=regions[2].x;
      for(let i=0;i<14;i++){
        const y=head+i*field/13;
        path([0,y,bw,y-field*.12,bw,y-field*.09,0,y+field*.055],i%2?'#ffda6b61':'#a45a224a');
      }
      for(let i=0;i<150;i++){
        const x=num(i+51)*bw, y=head+num(i+27)*field;
        line([x,y,x-1.5*unit,y-(2+5*num(i+37))*unit],i%3?'#ffe595a6':'#89512194',1.2*unit);
      }
      ctx.fillStyle=grad(head,bench,'#dc8351','#9d482f');
      ctx.fillRect(bw,head,w-bw,field);
      for(let i=0;i<18;i++){
        const x=bw+num(i+8)*(rw-bw), y=head+num(i+40)*field;
        oval(x,y,unit*(5+num(i)*10),unit*3,'#82392344');
        oval(x,y-1,unit*5,unit*1.4,'#ffba8152');
      }
      for(let i=0;i<8;i++){
        const y=head+field*i/8;
        line([bw+10,y,bw,y+8,bw-4,y+field*.14],'#ffcf8160',2*unit);
      }
      const river=[w,head,rw,head];
      for(let i=1;i<=21;i++)river.push(rw+7*unit*sin(i*.57),head+field*i/21);
      river.push(w,bench);path(river,grad(head,bench,'#46bebf','#117790'),'#ffd997',3*unit);
      for(let j=0;j<69;j++){
        const x=rw+10+num(j+73)*(w-rw),y=head+num(j+99)*field;
        line([x,y,x+4*unit,y-1,x+(7+5*num(j))*unit,y],j%3?'#a4ffea6e':'#fff3b79f',1.5*unit);
      }
      for(let i=0;i<20;i++){
        const x=w*(i%2 ? .995:.015)+unit*(num(i+22)-.5)*20;
        line([x,bench,x+unit*6,bench-field*num(i+10)*.26],i%3?'#647c36':'#4d652e',2.5*unit);
      }
      ctx.save();ctx.beginPath();ctx.rect(0,head,w,field);ctx.clip();
      for(let i=0;i<940;i++){
        oval(num(i+181)*rw,head+num(i+3131)*field,(.4+num(i)*1.4)*unit,.68*unit,i%3?'#ffe4a242':'#702b2048');
      }
      const bank=ctx.createLinearGradient(rw,0,w,0);
      bank.addColorStop(0,'#eafbad8a');bank.addColorStop(.2,'#68fff43b');bank.addColorStop(1,'#063d6f86');
      path(river,bank);
      for(let i=0;i<104;i++){
        const f=num(i+89),y=head+field*f;
        oval(rw+7*unit*sin(f*21*.57)+3*unit+num(i+128)*8*unit,y,unit*(.65+num(i)*2),unit*.9,'#e9fff479');
        oval(rw+(w-rw)*(.45+(num(i+53)-.5)*(.52-.32*f)),y,unit*(1+num(i+11)*6),unit*.83,i%3?'#dcfff464':'#fff9c5b0');
      }
      ctx.fillStyle=grad(bench-field*.25,bench,'#391e0f00','#391e0f75');ctx.fillRect(0,bench-field*.25,w,field*.25);
      ctx.restore();
      if(dusk){ctx.fillStyle='#40244d38';ctx.fillRect(0,head,w,field)}
      ctx.fillStyle=grad(bench,h,'#985124','#552a1e');ctx.fillRect(0,bench,w,h-bench);
      line([0,bench,w,bench],'#ffda83',5*unit);
      line([0,bench+4,w,bench+4],'#55261f',3);
      for(let i=0;i<100;i++){
        const x=num(i*13)*w,y=bench+7+num(i+3)*(h-bench);
        line([x,y,x+w*.04,y+1,x+w*.09,y],i%2?'#ffc57a20':'#43131635',1.7*unit);
      }
      // 반죽 그릇의 받침과 앞가림 천
      const {x,y,rx,ry}=bowl;
      for(let i=1;i<=7;i++)oval(x+rx*.06,y+ry*.37,rx*(1.02+i*.025),ry*(1+i*.02),'#1c0c0e19');
      oval(x,y+ry*.37,rx*1.08,ry*.94,'#33161894');
      oval(x,y+ry*.23,rx*.97,ry,'#552716');
      oval(x,y+ry*.16,rx,ry,'#b36335');
      oval(x,y+ry*.09,rx,ry,'#ffdb93');
      oval(x,y,rx,ry,'#cd7840');
      oval(x,y,rx*.94,ry*.93,'#703c2b');
      oval(x,y+2,rx*.87,ry*.79,grad(y-ry,y+ry,'#3c2522','#996448'));
      for(let i=0;i<15;i++){
        const a=.26+i*.185;
        line([x+cos(a)*rx*.96,y+sin(a)*ry*.97,x+cos(a)*rx*.96,y+sin(a)*ry*1.11],'#e7924c',1.8*unit);
      }
      // 나무틀
      const r=rack;
      for(let i=1;i<7;i++)rounded(r.x-i,r.y+4-i,r.width+i*2,r.height+i*2,11*unit,'#16070718');
      rounded(r.x,r.y+4,r.width,r.height,9*unit,'#472218');
      rounded(r.x,r.y,r.width,r.height,9*unit,grad(r.y,h,'#f1b76b','#b96d36'),'#713520',2);
      line([r.x+8,r.y+2,r.x+r.width-8,r.y+2],'#ffe1a3',2*unit);
      line([r.x+3,r.y+9,r.x+3,r.y+r.height-8],'#ffe4a1',2*unit);
      for(let i=0;i<52;i++){
        const u=r.x+num(i)*r.width*.8,v=r.y+num(i+96)*r.height;
        line([u,v,u+r.width*.14,v+num(i+3)],'#7132144a',1);
      }
      for(const dx of [6*unit,r.width-6*unit])for(const dy of [6*unit,r.height-6*unit]){
        oval(r.x+dx,r.y+dy,2.6*unit,2.6*unit,'#633523');oval(r.x+dx,r.y+dy-1,1.5*unit,1.5*unit,'#ffda93');
      }
      ctx=screen;
    }
    const inZone=(a,x,y)=>Math.abs(x-a.x)<=a.w*.5 && Math.abs(y-a.y)<=a.h*.5;
    function zones(){
      targets=[];
      const lv=level();
      for(let k=0;k<3;k++){
        const reg=regions[k],n=lv[k+1],cols=n>3?(reg.width>158?3:2):Math.min(n,Math.max(1,Math.floor(reg.width/46)));
        const rows=Math.ceil(n/cols),y0=head+labelH()+4;
        const space=(bench-y0-4)/rows;
        const order=permute(n,s.seed+17*k);
        for(let j=0;j<n;j++){
          const i=order[j],row=Math.floor(i/cols),ncol=Math.min(cols,n-row*cols);
          const sw=(reg.width-6)/ncol;
          const r=Math.min(sw*.455,space*.44,32*unit);
          const scatter=num(j+s.seed+k*7)-.5;
          const x=reg.x+3+(i%cols+.5)*sw+Math.max(0,sw-r*2.5)*.58*scatter;
          const y=y0+(row+.5)*space+Math.max(0,space-r*2.5)*.72*scatter;
          targets.push({kind:k,i:j,x,y,w:Math.min(sw,Math.max(45,r*2.6)),h:Math.min(space,Math.max(45,r*2.5)),r});
        }
      }
      targets.push({kind:3,i:0,x:bowl.x,y:bowl.y,w:bowl.rx*2.25,h:bowl.ry*2.6});
      const n=lv[4],rows=n>3&&rack.height>=107&&rack.width/n<95?2:1,cols=Math.ceil(n/rows);
      for(let i=0;i<n;i++){
        const row=Math.floor(i/cols),count=Math.min(n-row*cols,cols);
        const sw=(rack.width-14*unit)/count,sh=(rack.height-12*unit)/rows;
        targets.push({kind:4,i,x:rack.x+7*unit+(i%cols+.5)*sw,y:rack.y+6*unit+(row+.5)*sh,w:sw,h:sh});
      }
      buttons();
    }
    function labelH(){return limit(field*.18,23,38*unit)}
    function mixArt(){
      const {x,y,rx,ry}=bowl;
      const n=s.got.reduce((a,b)=>a+trueCount(b),0);
      const ratio=n/(level()[1]+level()[2]+level()[3]);
      const mix=limit(s.knead/level()[5],0,1);
      const ready=s.phase===1;
      const spin=calm.matches?0:mixVisual*ta;
      if(n){
        ctx.save();
        ctx.translate(x,y+2);
        ctx.beginPath();ctx.ellipse(0,0,rx*.84,ry*.77,0,0,ta);ctx.clip();
        const scale=.44+.56*ratio;
        if(s.got[2])oval(0,ry*.15,rx*.82*scale,ry*.65*scale,'#3c9cab');
        if(s.got[1]||mix>0){
          oval(0,ry*.13,rx*.85*scale,ry*(.54+.24*mix)*scale,grad(-ry,ry,'#efb378','#aa5032'));
          const shine=ctx.createRadialGradient(-rx*.28,-ry*.25,0,0,0,rx*.78);
          shine.addColorStop(0,'#ffe5a97d');shine.addColorStop(.52,'#f1924b0d');shine.addColorStop(1,'#6b260f88');
          oval(0,ry*.13,rx*.85*scale,ry*(.54+.24*mix)*scale,shine);
          for(let i=0;i<25;i++){
            const a=i*2.27+spin;
            const u=rx*scale*(.1+.54*num(i+5)),v=ry*scale*(.08+.4*num(i+5));
            oval(cos(a)*u,sin(a)*v,rx*.035,ry*.022,i%2?'#ffbf76':'#8d3f28');
          }
        }
        const clumps=trueCount(s.got[1]);
        for(let j=0;j<clumps;j++){
          const a=(j+.25)*ta/clumps+spin;
          local(cos(a)*rx*.32,sin(a)*ry*.31,rx/81*(1-mix),clay);
        }
        if (s.got[0]){
          for(let i=0;i<trueCount(s.got[0])*4;i++){
            const a=i*1.8+spin,xx=cos(a)*rx*(.18+.44*num(i+3)), yy=sin(a)*ry*(.24+.3*num(i+7));
            line([xx,yy,xx+cos(a+1.6)*rx*(.25-.15*mix),yy+sin(a+1.6)*ry*.21],'#fdd77a',unit*1.75);
          }
        }
        if(mix>0){
          ctx.beginPath();
          for(let j=0;j<=52;j++){
            const a=j*.27+spin,v=j/52;
            ctx.lineTo(rx*.76*cos(a)*v,ry*.65*sin(a)*v);
          }
          ctx.strokeStyle='#70342694';ctx.lineWidth=3*unit;ctx.stroke();
        }
        ctx.restore();
      }
      if(ready){
        ctx.beginPath();ctx.ellipse(x,y,rx*1.02,ry*1.04,0,0,ta);
        ctx.strokeStyle='#ffec99';ctx.lineWidth=3*unit;ctx.stroke();
        const p=spin+1.6;
        const px=x+cos(p)*rx*.46,py=y+sin(p)*ry*.45;
        line([px,py,px+rx*.52,py-ry*.76],'#643024',9*unit);
        line([px,py,px+rx*.52,py-ry*.76],'#ffcb78',6*unit);
        oval(px,py,rx*.12,ry*.14,'#753827');
        oval(px,py-1.8,rx*.106,ry*.11,'#d6975e');
        const cap=Math.min(rx*1.33,114*unit);
        rounded(x-cap*.5,y-11*unit,cap,22*unit,12*unit,'#45251cef','#ffce77',1.2);
        label('젓기 '+Math.floor(s.knead)+'/'+level()[5],x,y,13*unit,'#fff7da',cap-5);
        ctx.beginPath();ctx.ellipse(x,y,rx*1.03,ry*1.055,0,-Math.PI/2,ta*mix-Math.PI/2);
        ctx.strokeStyle='#68f4be';ctx.lineWidth=5*unit;ctx.stroke();
      }
      if(s.phase===2)check(x,y,14*unit);
    }
    function renderTile(a){
      const x=a.x,y=a.y,u=a.w-5*unit,v=a.h-6*unit;
      const pressed=s.done&(1<<a.i),activeStep=s.phase===2, next=activeStep && nextMold()===a.i;
      const r=Math.min(u,v),scale=Math.min(1.4*unit,r/38);
      const number=s.orderMold.indexOf(a.i)+1;
      rounded(x-u/2,y-v/2+2,u,v,6*unit,'#fad18c');
      rounded(x-u/2,y-v/2,u,v,6*unit,grad(y-v/2,y+v/2,'#412217','#8e5031'),'#65321d',1.4*unit);
      line([x-u*.5+3,y+v*.43,x-u*.5+3,y-v*.5+4,x+u*.5-4,y-v*.5+4],'#3d1d1680',3*unit);
      if(pressed){
        rounded(x-u*.49,y-v*.49,u*.98,v*.98,5*unit,'#943826');
        rounded(x-u*.49,y-v*.49,u*.98,v*.98-4*unit,5*unit,grad(y-v/2,y+v/2,'#ffb770','#ce6239'),'#ffce85',1.1*unit);
        const l=x-u*.44,b=y+v*.43,rr=x+u*.44,top=y-v*.44;
        line([l,b,l,top,rr,top],'#ffdb8c',2.4*unit);
        line([rr,top+4,rr,b,l+4,b],'#9e422999',3*unit);
        for(let j=0;j<12;j++){
          const xx=x+(num(7+j)-.5)*u*.68,yy=y+(num(j+85)-.5)*v*.74;
          line([xx,yy,xx+unit*4,yy+(num(j+23)-.5)*7*unit],'#ffd078ab',1.4*unit);
        }
        for(let j=0;j<14;j++){
          const px=x+(num(a.i*17+j)-.5)*u*.81,py=y+(num(j+31)-.5)*v*.73;
          oval(px,py,1.4*unit,1*unit,j%2?'#8f442477':'#ffc69299');
        }
        local(x,y-2*unit,scale,()=>{
          oval(0,3,8.5,7,'#913d27');
          for(let j=0;j<4;j++)oval(-7+j*4.4,-5-2.75*sin(j),1.72,4,'#913d27',-.16);
          oval(-10,0,2,4,'#913d27',-.6);
        },-.12);
        return;
      }
      if(next){
        rounded(x-u/2,y-v/2,u,v,6*unit,'#edac3e40','#fff3ab',3.6*unit);
        const radius=Math.min(r*.37,22*unit)*(1+.045*sin(t*5));
        oval(x,y,radius,radius,'#ffdf78');
        label(String(number),x,y,22*scale,'#60300b',r*.55);
      }else{
        if(activeStep)label(String(number),x,y,19*scale,'#f3d19e',r*.7);
        else{
          // 아직 비어 있는 칸은 음각으로 새긴 벽돌 모양이다.
          ctx.globalAlpha=.33;
          local(x,y,Math.min(1.25*unit,r/51),brick);
          ctx.globalAlpha=1;
        }
      }
    }
    function renderResource(a){
      const {kind:k,i,x,y,r}=a;
      const collected=s.got[k]&(1<<i), enabled=s.phase===0 && active(k);
      if(collected){
        if(k===0) {
          oval(x,y+r*.55,r*.8,r*.2,'#6e35194d');
          for(let j=-2;j<=2;j++)line([x+j*r*.2,y+r*.6,x+j*r*.26,y+r*.2],'#ffe7a4',2*unit);
        }else if(k===1){
          oval(x,y+r*.31,r*.75,r*.32,'#8e402b');oval(x,y+r*.4,r*.52,r*.21,'#743523');
        }else{
          ctx.beginPath();ctx.ellipse(x,y+r*.28,r*.72,r*.27,0,0,ta);
          ctx.strokeStyle='#98f9eb';ctx.lineWidth=1.7*unit;ctx.stroke();
        }
        return;
      }
      oval(x,y+r*.75,r*.88,r*.24,'#59281559');
      if(enabled){
        const g=r*(1.02+.03*sin(t*4+i));
        oval(x,y,g,g,k===2?'#0a727c97':k===1?'#7b301e80':'#9f5912b8');
        ctx.beginPath();ctx.arc(x,y,g,0,ta);ctx.strokeStyle='#fff3ba';ctx.lineWidth=1.6*unit;ctx.stroke();
      }
      ctx.globalAlpha=enabled ? 1:.55;
      local(x,y+(calm.matches?0:sin(t*2.8+i+k)*1.4*unit),r/21,symbols[k],k===0?sin(t*2.9+i)*.075:0);
      ctx.globalAlpha=1;
    }
    function banners(){
      const skyH=limit(head*.51,25,40*unit), left=limit(w*.355,111,210*unit);
      const title=s.round+'. '+level()[0];
      rounded(7,6,left,skyH,skyH*.45,'#243434ed','#ffe194',1.2);
      label(title,7+left/2,6+skyH/2,15*unit,'#fff3cb',left-14);
      const side=limit(w*.265,84,143*unit);
      rounded(w-side-7,6,side,skyH,skyH*.45,'#6e331ce8','#ffefc4',1.2);
      local(w-side+8,6+skyH/2,unit*.47,brick);
      label(s.chain+' 연속',w-side/2+3,6+skyH/2,14*unit,'#fff0b6',side-31);
      if(s.order && s.phase===0){
        const key=+Array.from(s.order).find(k=>needed(+k)>0);
        const x=(w+left-side)/2;
        const cap=Math.min(w-left-side-23,127*unit);
        rounded(x-cap/2,6,cap,skyH,skyH*.42,'#fef2b5ed','#7f4828',1);
        label(materials[key]+' 차례',x,6+skyH/2,14*unit,'#4c2717',cap-6);
      }
      for(let k=0;k<3;k++){
        const reg=regions[k],x=reg.x+reg.width/2;
        const lh=labelH(),lw=Math.min(reg.width-6,(k===0?132:101)*unit);
        const got=trueCount(s.got[k]),complete=got===level()[k+1];
        rounded(x-lw/2,head,lw,lh,lh*.44,complete?'#145645':['#703b13','#763122','#114a65'][k],'#ffebb4',1.4);
        const words=materials[k]+(complete?' 완료':' '+got+'/'+level()[k+1]);
        label(words,x,head+lh*.51,15*unit,complete?'#aaffd7':'#fff3cf',lw-8);
      }
      const y=bench+bowl.plate*.56;
      label('반죽 그릇',bowl.x,y,14*unit,s.phase===1?'#ffef81':'#ffdfb5',bowl.x*1.75,'center',true);
      const desc=s.phase===2 ? (s.clean?'순서대로 +'+bonus()+'장':'남은 틀도 꾹!') : '나무틀 '+level()[4]+'칸';
      label(desc,rack.x+rack.width/2,y,15*unit,s.phase===2?'#ffef81':'#ffdfb5',rack.width-6,'center',true);
    }
    function paint(){
      if(dead||!w||!h)return;
      pendingDraw=false;ctx=screen;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.drawImage(scenery,0,0,w,h);
      for(const a of targets){
        if(a.kind<3)renderResource(a);
        if(a.kind===4)renderTile(a);
      }
      mixArt();
      banners();
      for(const p of particles){
        const f=p.age/p.life;
        if(f>=1)continue;
        const x=p.x+(p.tx-p.x)*f,y=p.y+(p.ty-p.y)*f-48*sin(f*Math.PI)*unit;
        ctx.globalAlpha=Math.min(1,(1-f)*5);
        local(x,y,(.76+.23*sin(f*Math.PI))*unit,p.kind===4?brick:symbols[p.kind],f*.39);
      }
      ctx.globalAlpha=1;
      if(toast && s.phase===0){
        const x=rack.x+rack.width/2,y=rack.y+rack.height/2;
        const u=Math.min(219*unit,rack.width*.95),v=Math.min(42*unit,rack.height*.69);
        rounded(x-u/2,y-v/2+3,u,v,15*unit,'#43201898');
        rounded(x-u/2,y-v/2,u,v,15*unit,'#15483df8','#f5cf77',1.7*unit);
        label(toast.text,x,y,15*unit,'#fff2b2',u-14);
      }
    }
    function allowed(a){
      if(s.phase===0)return a.kind<3 && active(a.kind) && !(s.got[a.kind]&(1<<a.i));
      if(s.phase===1)return a.kind===3;
      return a.kind===4 && !(s.done&(1<<a.i));
    }
    function accessible(a){
      if(a.kind<3)return materials[a.kind]+' '+(a.i+1)+' 모으기';
      if(a.kind===3)return '반죽 젓기 '+Math.floor(s.knead)+' / '+level()[5];
      return (s.orderMold.indexOf(a.i)+1)+'번 틀 누르기';
    }
    function hint(){
      let msg;
      if(s.phase===0){
        const next=[...s.order].find(k=>needed(+k)>0);
        msg=next!==undefined ? materials[+next]+' 차례! 밝은 재료를 쓸거나 눌러요.' :
          '그루터기와 흙, 물을 쓸거나 눌러요.';
      }else if(s.phase===1) msg='그릇을 빙빙 젓거나 여러 번 눌러요.';
      else msg=s.clean?'빛나는 번호를 따라 누르면 보너스!':'틀을 모두 누르면 다음 판이에요.';
      if(lastHint!==msg){lastHint=msg;api.hint(msg)}
    }
    function buttons(){
      const hadFocus=hot.contains(document.activeElement);
      const valid=targets.filter(allowed);
      if(s.phase===2)valid.sort((a,b)=>s.orderMold.indexOf(a.i)-s.orderMold.indexOf(b.i));
      const first=valid[0];
      const nodes=[];
      for(const a of valid){
        const b=document.createElement('button');
        b.type='button';b.setAttribute('aria-label',accessible(a));
        b.style.cssText='left:'+(a.x-a.w/2)+'px;top:'+(a.y-a.h/2)+'px;width:'+a.w+'px;height:'+a.h+'px';
        b.addEventListener('click',e=>{if(!e.detail)take(a)});
        nodes.push(b);
      }
      hot.replaceChildren(...nodes);
      if(hadFocus && first)nodes[0].focus({preventScroll:true});
      hint();
      live.textContent=phaseNames[s.phase]+' · '+(first?accessible(first):'')+' · '+s.chain+'회 연속';
      pendingDraw=true;
    }
    function fly(a){
      if(calm.matches)return;
      const cargo=a.kind===4;
      particles.push({kind:a.kind,x:a.x,y:a.y,tx:cargo?w-33:bowl.x,ty:cargo?23:bowl.y,age:0,life:cargo ? .52 : .32});
      if(particles.length>16)particles.shift();
    }
    function take(a,amount=1){
      if(dead||host.inert||api.time()>=600||!allowed(a))return;
      if(a.kind<3){
        s.got[a.kind]|=1<<a.i;
        fly(a);
        if(needed(0)+needed(1)+needed(2)===0)s.phase=1;
        if(needed(a.kind)===0)api.fx('good');
      }else if(a.kind===3){
        const before=Math.floor(s.knead);
        s.knead=Math.min(level()[5],s.knead+amount);
        mixVisual=s.knead/2;
        if(s.knead>=level()[5]){
          s.phase=2;
          api.fx('good');
        }else if(before===Math.floor(s.knead)){pendingDraw=true;return}
      }else{
        if(a.i!==nextMold()){s.clean=false;s.chain=0}
        s.done|=1<<a.i;
        fly(a);
        if(nextMold()===undefined){
          const extra=bonus(),n=level()[4];
          s.batches++;
          if(s.clean)s.chain++;
          s.best=Math.max(s.best,s.chain);
          const text=n+'장 완성!'+(extra?'  연속 보너스 +'+extra+'장':'');
          startBatch();mixVisual=0;zones();
          api.add(1+extra);
          api.fx('win');
          toast={text,age:0};
          live.textContent=text;
          return;
        }
        api.add(1);
        api.fx('good');
      }
      buttons();
    }
    function localPoint(e){
      const rect=root.getBoundingClientRect();
      return {x:(e.clientX-rect.left)*w/rect.width,y:(e.clientY-rect.top)*h/rect.height};
    }
    function hit(x,y){
      const a=targets.find(a=>allowed(a)&&inZone(a,x,y));
      if(a)take(a);
    }
    function press(e){
      if(dead||host.inert||!e.isPrimary||e.button!==0||api.time()>=600)return;
      e.preventDefault();
      const p=localPoint(e);
      root.setPointerCapture(e.pointerId);
      pointer={id:e.pointerId,x:p.x,y:p.y,phase:s.phase,batch:s.batches};
      hit(p.x,p.y);
    }
    function drag(e){
      const last=pointer;
      if(!last||e.pointerId!==last.id||last.phase!==s.phase||last.batch!==s.batches||host.inert)return;
      const p=localPoint(e);
      if(s.phase===1){
        const current=targets.find(a=>a.kind===3);
        const angle=q=>Math.atan2((q.y-bowl.y)/bowl.ry,(q.x-bowl.x)/bowl.rx);
        const radius=q=>Math.hypot((q.x-bowl.x)/bowl.rx,(q.y-bowl.y)/bowl.ry);
        if(inZone(current,last.x,last.y)&&inZone(current,p.x,p.y)&&radius(last)>.16&&radius(p)>.16){
          const d=angle(p)-angle(last);
          const arc=Math.abs(Math.atan2(sin(d),cos(d)));
          if(arc>.004)take(current,Math.min(1,arc/Math.PI));
        }
      }else {
        // 빠른 쓸기에서 포인터 이벤트 사이에 있던 묶음도 놓치지 않는다.
        const n=Math.min(64,Math.max(1,Math.ceil(Math.hypot(p.x-last.x,p.y-last.y)/12)));
        for(let i=1;i<=n && last.phase===s.phase && last.batch===s.batches;i++)
          hit(last.x+(p.x-last.x)*i/n,last.y+(p.y-last.y)*i/n);
      }
      last.x=p.x;last.y=p.y;
    }
    function cancel(e){if(pointer?.id===e.pointerId)pointer=null}
    root.addEventListener('pointerdown',press);
    root.addEventListener('pointermove',drag);
    root.addEventListener('pointerup',cancel);
    root.addEventListener('pointercancel',cancel);
    root.addEventListener('lostpointercapture',cancel);
    const observer=new ResizeObserver(layout);observer.observe(root);
    mixVisual=s.knead/2;
    layout();
    return {
      tick(dt){
        if(dead||host.inert)return;
        acc+=dt;
        if(calm.matches){
          if(t||particles.length)pendingDraw=true;
          t=0;particles=[];
        }else t+=dt;
        if(stage()!==shownStage){
          shownStage=stage();
          toast=null;
          // 진행 중인 판은 지금 재료와 순서를 유지하고 다음 판부터 새 규칙을 쓴다.
          if(s.phase===0 && !s.got.some(Boolean)){startBatch();zones()}
          drawBackground();
          pendingDraw=true;
        }
        if(toast){
          toast.age+=dt;
          if(toast.age>=1.2){toast=null;pendingDraw=true}
        }
        if(particles.length){
          for(const p of particles)p.age+=dt;
          particles=particles.filter(p=>p.age<p.life);
          if(!particles.length)pendingDraw=true;
        }
        if((pendingDraw && acc>=1/60)||(!calm.matches && acc>=1/30)){acc=0;paint()}
      },
      destroy(){
        dead=true;pointer=null;particles=[];
        observer.disconnect();
        root.removeEventListener('pointerdown',press);root.removeEventListener('pointermove',drag);
        root.removeEventListener('pointerup',cancel);root.removeEventListener('pointercancel',cancel);root.removeEventListener('lostpointercapture',cancel);
        root.remove();style.remove();scenery.width=scenery.height=canvas.width=canvas.height=0;
      }
    };
  };
})();
