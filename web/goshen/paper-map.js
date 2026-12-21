/* 휴의 그림 지도. 담길과 같은 위치에서, 같은 스틱 방향으로 걷는다.
   화면에 그린 인물과 물건의 자리만 기록해 손가락으로도 짚게 한다. */
(function(){
  'use strict';
  const U=56,B=U*.81,tau=Math.PI*2;
  const ground=(x,z)=>[(x*.981-z*.194)*U,(x*.194+z*.981)*B];
  const green='#254a42',umber='#68442d',ink='#322e2d',milk='#fff6dc',sun='#ffcb57';
  function create(canvas){
    const layer=document.createElement('canvas');
    layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    layer.setAttribute('aria-hidden','true');layer.className='gs-paper';
    const brush=layer.getContext('2d',{alpha:false}),paper=document.createElement('canvas');
    if(!brush)throw new Error('고센의 그림 지도를 그릴 수 없어요.');
    let c=brush,scale=1,ox=0,oy=0,pixel=1,W=0,H=0,clock=-1,marks=[];
    const spots=[['house',-4.8,0,'집'],['field',4.5,0,'밭'],['lookout',6.5,-2.3,'전망'],
      ['material',-6,2.5,'천'],['resident',2.2,-1.8,'주민']];
    const friendIds=['hyu','choeon','onwoo'];
    const friends=friendIds.map(id=>{
      const image=new Image();
      image.decoding='async';
      image.src=window.GoshenMapFriends?.[id] || '../assets/char/nile-1213/'+id+'-full.webp';
      return image;
    });
    function disc(x,y,w,h,color,a=0){
      c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fillStyle=color;c.fill();
    }
    // 고침 102 (12-19): iOS·iPadOS 16 전 사파리에는 canvas roundRect가 없다. 없으면 네모로 그린다 (river-map.js와 같은 방식).
    function tile(x,y,w,h,r,color){
      c.fillStyle=color;c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill();
    }
    function line(color,width,...pts){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();
      for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke();
    }
    function face(color,...pts){
      c.fillStyle=color;c.beginPath();
      for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill();
    }
    function at(u,v,fn,k=1){c.save();c.translate(u,v);c.scale(k,k);fn();c.restore();}
    function put(x,z,fn,k){at(...ground(x,z),fn,k);}
    function palm(){
      disc(18,3,29,9,'#825a382f',.12);
      line('#8c5b3e',8,0,0,-5,-25,-1,-57);
      for(let i=0;i<5;i++)line('#bd8357',3,-5,-6-i*8,0,-9-i*8);
      for(let i=0;i<10;i++){
        c.save();c.translate(-1,-55);c.rotate(i*2.38);c.scale(1-i*.034,1);
        c.fillStyle=i%2?'#326752':'#48855a';c.beginPath();c.moveTo(0,0);
        c.quadraticCurveTo(15,-21,42,-1);c.quadraticCurveTo(20,12,0,0);c.fill();
        line(i%2?'#77a65c':'#b4bf59',2,1,0,19,-4,36,-2);c.restore();
      }
      disc(1,-52,4.5,6,'#c56d36');disc(7,-53,4,5,'#f3b946');
    }
    function house(){
      face('#78543440',-54,-9,50,-18,93,9,-4,19);
      face('#a96746',35,-56,55,-65,55,-8,35,6);
      tile(-50,-59,86,64,3,'#dd995d');
      tile(-50,-47,86,44,2,'#edb878');tile(-23,-30,20,35,7,'#834f39');
      tile(-20,-27,14,32,4,'#483734');tile(12,-29,12,14,2,'#935e42');
      face('#ffdb91',-54,-58,33,-58,57,-73,-28,-73);
      face('#b27a4d',-36,-62,29,-62,43,-70,-23,-70);
      tile(-54,-58,91,8,2,'#ffdc9b');
      for(let j=0;j<6;j++){
        face(j%2?'#f9d899':'#c25936',-46+j*10,-40,-36+j*10,-40,-39+j*10,-30,-49+j*10,-30);
        disc(-44+j*10,-30,5,3,j%2?'#ebc284':'#a54629');
      }
      line('#ac643e',2,-47,-27,-47,6,9,6,9,-27);
    }
    function jar(){
      disc(3,0,13,5,'#784c2f4d');disc(0,-8,10,11,'#a85c36');
      disc(-2,-10,7,10,'#de8655');tile(-9,-21,18,7,3,'#aa6037');
      disc(0,-20,9,3.8,'#f4b976');disc(0,-20,6.7,2.3,'#673f30');
      line('#ffd891',2,-8,-10,-1,-9,8,-10);
    }
    function field(x,z,w,h){
      put(x,z,()=>{
        c.rotate(.16);tile(-3,-3,w+6,h+6,14,'#b8a04e');
        tile(0,0,w,h,12,'#779149');
        for(let j=10;j<h-2;j+=17){
          line('#566e37',8,7,j,w-7,j);
          for(let i=10;i<w-6;i+=13){
            disc(i,j-3,3,8,'#e5cc5e',-.7);disc(i+4,j-4,3,9,'#b1c24a',.65);
          }
        }
      });
    }
    function prepare(){
      // 배경의 질감과 가장자리 문양은 한 번만 그린다. 놀이 정보와 무관한 고정 배치다.
      paper.width=U*32;paper.height=U*28;c=paper.getContext('2d',{alpha:false});
      if(!c)throw new Error('고센의 배경을 그릴 수 없어요.');
      c.translate(paper.width/2,paper.height/2);c.lineCap=c.lineJoin='round';
      const wash=c.createLinearGradient(-480,-360,340,390);
      wash.addColorStop(0,'#dea360');wash.addColorStop(.5,'#f6d69a');wash.addColorStop(1,'#c8b46f');
      c.fillStyle=wash;c.fillRect(-900,-790,1800,1580);
      let seed=1367;
      const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      for(let i=0;i<3900;i++){
        const x=rand()*1700-850,y=rand()*1500-750;
        disc(x,y,1+rand()*5,.7+rand(),i%3?'#ac743f30':'#fff5c778',-.2);
      }
      for(let z=-14;z<14;z+=4){
        field(8.9,z,215,145);
        if(z<-4||z>4)field(1.35,z,328,135);
      }
      for(const [x,z,k] of [[-8,-6,1.2],[-5.7,-6,1.04],[-3.6,-6,.94],[-7.5,6,1.15],[-4,7,1.4],[-9.4,.9,1.1]])put(x,z,house,k);
      for(const [x,z,k] of [[-8,-4,1.4],[-6.5,-3.6,1.2],[-4,-4.45,1],[-3,6,1.35],[4,-4,1.1],[1.5,6,1],[9,1,1.25],[-8,3,.8],[-1.6,-4.3,1]])put(x,z,palm,k);
      // 수로의 두 둑과 마른 건널목
      c.save();c.transform(.981,.194*B/U,-.194*U/B,.981,0,0);
      tile(-15,-790,60,1580,12,'#c88b50');tile(-10,-790,48,1580,8,'#fae3ad');
      tile(2,-790,34,1580,8,'#398e86');tile(7,-790,26,1580,8,'#60b8a7');
      for(let j=-760;j<760;j+=21)line('#b7e7cc99',1.7,9,j,15,j+2,22,j+1);
      tile(-45,-2.26*B,125,4.94*B,18,'#f2cf94');
      for(const z of [-2.26,2.57]){
        tile(-10,z*B,57,11,3,'#a56843');tile(-13,z*B-3,59,6,3,'#f5ca82');
      }
      for(let j=0;j<9;j++){
        const x=-8.4*U+j*30;
        tile(x,-1.4*B-25,29,30,2,'#ba7852');tile(x,-1.4*B-28,29,9,3,'#ffe09c');
      }
      for(let i=-10;i<=10;i++){
        const h=Math.abs(i)===10?17:7;
        tile(i*43-21,3.66*B,42,h,6,'#a36d46');
        tile(i*43-23,3.66*B-4,42,h,6,'#fbd794');
      }
      for(let i=0;i<350;i++){
        const x=rand()*858-429;
        disc(x,22+Math.sin(x/46)*9+(rand()-.5)*35,1+rand()*3,1,'#b1804557');
      }
      c.restore();
      put(-5.38,-.7,house,1.1);put(-4.37,-.52,jar,.96);put(-4.03,-.58,jar,.66);
      put(-6.85,-.4,palm,1.08);
      field(3.9,-2.85,137,67);field(4.3,1.32,171,83);
      put(7.5,-2.24,palm,1.1);
      put(6.46,-2.3,()=>{
        tile(-21,-41,42,44,3,'#aa6d40');tile(-24,-33,39,38,2,'#f2bc7d');
        tile(-12,-30,10,15,3,'#945235');tile(-28,-47,52,15,3,'#e0a569');
        for(let i=0;i<4;i++)tile(-28+14*i,-56,10,13,1,'#ffdba0');
      });
      put(-6,2.5,()=>{
        tile(-35,-12,70,22,6,'#ad643a');
        for(let i=0;i<3;i++){
          tile(-31,-18+i*7,64,9,4,['#40796f','#e6b548','#c06443'][i]);
          for(const x of [-24,-19,18,23])line(milk,2,x,-16+i*7,x,-11+i*7);
        }
      });
      for(const [x,z,k] of [[-2,4.6,1.26],[-7,4.85,1.37],[2.55,4.9,1.15],[8.34,3,1.3],[-8.6,-.2,1]])put(x,z,palm,k);
      c=brush;
    }
    // 두 그리기 공간이 준비된 다음에만 화면을 덮는다. 실패하면 사진이나 보던 지도로 돌아간다.
    prepare();
    canvas.after(layer);
    function companion(i,t,moving,hidden,turn){
      const image=friends[i];
      disc(2,1,14,5,'#673d314c');
      if(!image.complete||!image.naturalWidth)return;
      // 세 전신은 같은 450×780 화폭, 발끝은 750줄이다. 같은 배율로 원화 속 키 차이를 남긴다.
      const unit=.082;
      const stride=moving?Math.sin(t*12+i):0;
      c.save();
      c.translate(0,-Math.abs(stride)*1.8);
      c.scale(turn<0?-1:1,hidden?.73:1);
      c.rotate(stride*.045);
      c.drawImage(image,-225*unit,-750*unit,450*unit,780*unit);
      c.restore();
    }
    function adult(who,t,moving,turn){
      const robe=who===3?'#c7863a':'#856145';
      const stride=moving?Math.sin(t*12+who)*4:0;
      const skin='#bb764c',hair='#643a2b';
      disc(2,1,16,6,'#673d314c');c.save();
      if(turn<0)c.scale(-1,1);
      for(const d of [-1,1]){
        const x=d*6+stride*d;
        line(ink,5,d*6,-12,x,-3);disc(x+1,-2,4.4,2.8,umber);
      }
      c.translate(0,-Math.abs(stride)*.55);
      for(const d of [-1,1]){
        const y=who===3&&d===1?-31+Math.sin(t*3)*3:-12+d*stride*1.6;
        line(robe,6,d*9,-23,d*14,y);disc(d*14,y,3.4,3.7,skin);
      }
      tile(-12,-27,24,20,6,ink);tile(-11,-26,22,18,5,robe);
      line('#ffe1a6',2,-9,-23,0,-18,9,-23);
      disc(0,-36,17,16,hair);disc(1,-34,14,13,skin);
      tile(-18,-52,36,11,5,who===4?'#985032':milk);tile(-18,-45,36,4,2,who===4?'#efbb54':'#619393');
      const blink=(t+who*.6)%4<.1;
      for(const x of [-5,7])disc(x+.6,-34,1.7,blink?.65:2.35,ink);
      line('#87452e',1.6,-1,-27,1,-26,4,-27.5);
      c.restore();
    }
    // 인물과 화면 가장자리를 피하되 그림과 글자가 같은 대상을 가리키게 한다.
    function caption(id,x,y,name,active=false){
      const mx=x*scale+ox,my=y*scale+oy;
      if(mx<0||mx>W||my<35||my>H-42)return;
      const margin=(name.length>1?24:18)*Math.max(1,scale*.83)+3;
      const px=Math.max(margin,Math.min(W-margin,mx));
      const low=H-(px>W-149?108:px<119?93:21);
      const high=px<216?109:71;
      if(high>low)return;
      let py=Math.max(high,Math.min(low,my));
      const bump=(y)=>marks.some(m=>m.actor&&Math.abs(m.x-px)<margin+17*scale&&Math.abs(m.y-y)<m.ry+13);
      if(bump(py)){
        const better=[py-53*scale,py+51*scale,py-93*scale,py+88*scale].find(t=>t>=high&&t<=low&&!bump(t));
        if(better!==undefined)py=better;
      }
      const tx=(px-ox)/scale,ty=(py-oy)/scale;
      if(Math.abs(ty-y)>20)line('#72533d',1.7,x,y,tx,ty);
      label(tx,ty,name,active);mark(id,tx,ty);
    }
    function label(x,y,name,active){
      const k=Math.max(.83,1/scale);
      at(x,y,()=>{
        c.textAlign='center';c.textBaseline='middle';c.font='bold 13px system-ui,sans-serif';
        const w=c.measureText(name).width+17;
        tile(-w/2-1,-12,w+2,26,12,'#8e603c59');
        tile(-w/2,-12,w,24,12,active?green:milk);
        c.fillStyle=active?milk:green;c.fillText(name,0,.4);
      },k);
    }
    function mark(id,x,y,r=21,rz=r){
      marks.push({id,actor:['hyu','choeon','onwoo'].includes(id),x:x*scale+ox,y:y*scale+oy,rx:Math.max(22,r*scale),ry:Math.max(22,rz*scale)});
    }
    function bugs(x,y,t){
      for(let i=0;i<13;i++){
        const u=x+Math.cos(i*2.1+t*2)*(8+i*2.2),v=y+Math.sin(i*3.9+t*3)*(12+i*.8);
        disc(u-2,v-2,2.5,1.6,milk,.52);disc(u+2,v-2,2.5,1.6,milk,-.52);disc(u,v,1.8,2.4,ink);
      }
    }
    function paint(s){
      if(!s.width||!s.height)return;
      const resize=W!==s.width||H!==s.height;
      if(!resize&&clock>=0&&s.time-clock<1/32&&!s.moving)return;
      clock=s.time;marks=[];
      if(resize){
        W=s.width;H=s.height;
        pixel=Math.min(1.5,devicePixelRatio||1,Math.sqrt(1550000/(W*H)));
        layer.width=Math.round(W*pixel);layer.height=Math.round(H*pixel);
        c.lineCap=c.lineJoin='round';
      }
      const [x,y]=ground(s.p.x,s.p.z),t=s.reduced?0:s.time;
      scale=Math.max(.72,Math.min(1.75,W/610,H/460),W/1500,H/1200);
      const follow=Math.max(0,Math.min(.92,1.8-W/(scale*U*10)));
      ox=W*.5-x*scale*follow;oy=H*.50-y*scale*.72;
      c.setTransform(pixel*scale,0,0,pixel*scale,pixel*ox,pixel*oy);
      const halfX=paper.width/2,halfY=paper.height/2;
      const left=Math.max(0,Math.floor(halfX-ox/scale)),top=Math.max(0,Math.floor(halfY-oy/scale));
      const dw=Math.min(paper.width-left,Math.ceil(W/scale)+2),dh=Math.min(paper.height-top,Math.ceil(H/scale)+2);
      c.fillStyle='#ebc484';c.fillRect(-ox/scale,-oy/scale,W/scale+1,H/scale+1);
      c.drawImage(paper,left,top,dw,dh,left-halfX,top-halfY,dw,dh);
      for(const trail of s.tracks)if(trail.m.visible){
        const {x,z}=trail.m.position;
        disc(...ground(x,z),3.4,1.9,'#805c3c55',trail.m.rotation.z);
      }
      const [gx,gy]=ground(s.guard.x,s.guard.z);
      const end=a=>ground(s.guard.x+s.reach*Math.sin(a),s.guard.z+s.reach*Math.cos(a));
      c.beginPath();c.moveTo(gx,gy);
      for(let j=-10;j<=10;j++)c.lineTo(...end(s.facing+j*s.angle/10));
      c.closePath();c.fillStyle='#bb592344';c.fill();c.strokeStyle='#b4552e';c.lineWidth=1.5;c.stroke();
      at(gx,gy,()=>adult(4,t,true,Math.sin(s.facing)),.89);mark('guard',gx,gy-20);
      put(2.2,-1.8,()=>adult(3,t,false,1));
      bugs(...ground(-4.42,-.59),t);
      bugs(...ground(-6.18,.41),t*.85);
      const notes=[];
      // 앞면·지붕과 밭의 두 갈래를 함께 짚을 수 있다. 다른 집과 장식 밭은 과제에 들어가지 않는다.
      const [doorX,doorY]=ground(-5.38,-.7);
      mark('house',doorX,doorY-36,68,49);
      const [upperX,upperY]=ground(3.9,-2.85),[lowerX,lowerY]=ground(4.3,1.32);
      mark('field',upperX+61,upperY+43,77,40);
      mark('field',lowerX+75,lowerY+52,95,52);
      for(const [id,a,b,name] of spots){
        const [u,v]=ground(a,b),dy=id==='resident'||id==='lookout'?-71:id==='material'?24:-26;
        if(s.near===id){disc(u,v,28,12,'#fffaad73');disc(u,v,14,6,'#fffed2');}
        mark(id,u,v+(id==='house'?-21:id==='field'?6:-13),id==='house'?53:35,id==='house'?38:26);
        // 낮은 가로 화면에서는 주민 머리 위에 상단 도구가 있어 이름을 옆에 둔다.
        if(id==='resident'&&(v+dy)*scale+oy<94){
          notes.push([id,u+(u*scale+ox<W-60?1:-1)*47/scale,v-21,name,s.near===id]);
        }else notes.push([id,u,v+dy,name,s.near===id]);
      }
      const cargo=s.phase==='carry';
      const group=s.party.map((m,i)=>{
        const a=m.group.position;
        return {i,pt:ground(a.x,a.z)};
      });
      const [ax,ay]=ground(s.parcel.x,s.parcel.z),by=ay-s.parcel.y*34;
      function drawBag(){
        at(ax,by,()=>{
          c.rotate(s.tension===null?0:(s.tension-.5)*.52);
          disc(0,0,21,7,'#65463745');
          line(umber,5,-8,-20,-7,-31,7,-31,8,-20);
          tile(-18,-25,36,26,6,umber);tile(-16,-24,32,22,6,'#bb683a');
          tile(-17,-25,34,13,4,'#f4a148');tile(-4,-23,8,18,2,'#834725');tile(-3,-17,6,7,2,milk);
        },cargo?.88:1);
        if(!cargo&&s.phase!=='read'&&s.phase!=='album'){
          notes.push(['pack',ax,by+20,'가방',s.near==='pack']);
        }
        if(cargo&&s.resting&&s.p.x<0)bugs(ax,by-15,t);
        mark('pack',ax,by-13,22,23);
      }
      if(!cargo)drawBag();
      disc(x,y+2,19,8,'#ffffee');disc(x,y+2,15,6,'#2f8a78');
      group.sort((a,b)=>a.pt[1]-b.pt[1]);
      for(const {i,pt:[u,v]} of group){
        at(u,v,()=>companion(i,t,s.moving,s.hidden,s.dx));
        mark(friendIds[i],u,v-(s.hidden?18:27),18,28);
      }
      if(cargo)drawBag();
      for(const note of notes)caption(...note);
      if(s.pointer){
        const [a,b]=ground(s.pointer.x,s.pointer.z),d=Math.hypot(a-x,b-y);
        const head=Math.atan2(b-y,a-x);
        for(let i=44;i<d-15;i+=18)disc(x+i*Math.cos(head),y+i*Math.sin(head),4,4,'#ffffdd');
        const r=Math.min(d,70);
        at(x+r*Math.cos(head),y+r*Math.sin(head),()=>{
          c.rotate(head);face(umber,-11,-14,17,0,-11,14,-7,0);
          face(sun,-8,-10,13,0,-8,10,-4,0);
        });
      }
    }
    function pick(event){
      const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
      let best=1,hit=null;
      for(const item of marks){
        const d=((item.x-x)/item.rx)**2+((item.y-y)/item.ry)**2;
        if(d<=best){best=d;hit=item;}
      }
      return hit;
    }
    return {paint,pick,dispose(){layer.remove();paper.width=paper.height=0;marks=[];}};
  }
  window.GoshenPaperMap={create};
})();
