/* 광야의 단봉낙타. 앞은 -Z, 네 발의 접지는 frame의 바닥을 따른다. */
(() => {
 'use strict';
 window.BOExpCamel=function(frame,friend,{T,shadow,reduce}){
  const pi=Math.PI,tau=pi*2,S=Math.sin,C=Math.cos,clamp=x=>Math.max(0,Math.min(1,x));
  const tan=0xd88c42,warm=0xeaa754,sand=0xffcf80,cream=0xffe7ac,dark=0x7a3f25,
        hair=0x995028,hoof=0x53302b,ink=0x251929,red=0xb72639,coral=0xed4d37,
        blue=0x103d57,teal=0x149e9e,gold=0xffbd39,light=0xffec93;
  const group=(par,x=0,y=0,z=0)=>{const g=new T.Group();par.add(g);g.position.set(x,y,z);return g};
  const main=group(frame),body=group(main),neck=group(body,0,1.53,-.7),head=group(neck,0,1.19,-.67);
  const skin=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const geos=[],sides=[-1,1],legs=[],reins=[],rider=friend.group;
  const shade=shadow(frame,0,-.12,1.35,3.16);
  main.scale.set(.935,1,.924);main.position.z=.188;
  body.add(rider);
  const color=new T.Color(),v=new T.Vector3(),rot=new T.Euler();
  // 관절이나 천 한 묶음마다 색을 정점에 넣어 한 번에 그린다.
  function part(parent,draw){
   const p=[],c=[],index=[];
   function point(x,y,z,tint,k=1){
    p.push(x,y,z);color.set(tint);
    c.push(color.r*k,color.g*k,color.b*k);
   }
   function strip(n,m,fn,loop=true){
    const a=p.length/3;
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
     fn(i,j);if(!j||(!loop&&i===n-1))continue;
     const b=a+n*j+i,d=a+n*j+(i+1)%n;
     index.push(b-n,b,d,d,d-n,b-n);
    }
   }
   function oval(t,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=12,m=8){
    rot.set(rx,ry,rz);
    strip(n,m+1,(i,j)=>{
     const a=tau*i/n,b=pi*(j/m-.5);
     v.set(w*C(a)*C(b),h*S(b),d*S(a)*C(b)).applyEuler(rot);
     point(x+v.x,y+v.y,z+v.z,t,.79+.22*S(b)+.06*C(a));
    });
   }
   //  몸통은 뒤에서 앞으로, 목은 아래에서 위로 단면을 연결한다.
   function loft(t,rows,up=false,n=16){
    strip(n,rows.length,(i,j)=>{
     const [z,y,w,d,tint=t,x=0]=rows[j],a=tau*i/n;
     point(x+w*C(a),y+(up?0:d*S(a)),z+(up?d*S(a):0),tint,up ? 0.86-.1*S(a):.84+.22*S(a));
    });
   }
   function cord(t,r,pts,n=7){
    const a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3();
    strip(n,pts.length,(i,j)=>{
     if(!i){
      a.fromArray(pts[Math.min(j+1,pts.length-1)]);b.fromArray(pts[Math.max(0,j-1)]);
      axis.subVectors(a,b).normalize();
      a.set(Math.abs(axis.x)<.85?1:0,0,Math.abs(axis.x)<.85?0:1);
      b.crossVectors(axis,a).normalize();a.crossVectors(b,axis);
     }
     const [x,y,z,rr=r]=pts[j],ang=tau*i/n;
     v.copy(a).multiplyScalar(C(ang)*rr).addScaledVector(b,S(ang)*rr);
     point(x+v.x,y+v.y,z+v.z,t);
    });
   }
   function diamond(t,x,y,z,w,h,side=false){
    const a=p.length/3;
    for(const [u,b] of [[0,h],[-w,0],[0,-h],[w,0]])point(x+(side?0:u),y+b,z+(side?u:0),t);
    index.push(a,a+1,a+2,a,a+2,a+3);
   }
   draw(oval,loft,cord,diamond);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
   g.setIndex(index);g.computeVertexNormals();geos.push(g);
   const m=new T.Mesh(g,skin);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  part(body,(o,l,r,d)=>{
   l(tan,[[1.13,1.47,.01,.04],[1.09,1.48,.21,.26],[.96,1.49,.36,.4],[.72,1.54,.46,.51],
    [.47,1.57,.49,.59],[.24,1.57,.51,.61],[0,1.52,.51,.57],[-.38,1.47,.48,.53],[-.68,1.46,.44,.48],
    [-.9,1.48,.34,.39],[-1.01,1.51,.14,.23],[-1.04,1.51,.01,.03]],false,24);
   o(warm,0,2.018,.506,.392,.349,.392);
   o(hair,0,2.242,.507,.225,.146,.206);
   for(let k=-1;k<=1;k++)o(k?hair:0xb56731,.094*k,2.298,.498,.096,.105,.155,.46,0,-k*.192);
   r(blue,.047,[[-.322,2.119,.709],[-.23,2.178,.774],[0,2.211,.819],[.23,2.178,.774],[.322,2.119,.709]]);
   r(gold,.018,[[-.32,2.076,.739],[-.23,2.131,.817],[0,2.166,.858],[.23,2.131,.817],[.32,2.076,.739]]);
   o(sand,0,1.13,-.1,.39,.141,.68);
   // 뒷안장 아래를 덮는 직물과 좌우 베틀 무늬
   o(red,0,1.87,.04,.555,.29,.793);
   o(blue,0,2,.07,.48,.195,.56);
   o(dark,0,2.13,-.09,.42,.106,.47);
   o(hair,0,2.245,.33,.38,.13,.121);
   o(gold,0,2.29,.37,.35,.069,.103);
   o(dark,0,2.221,-.47,.36,.095,.083);
   o(hair,0,2.194,-.41,.313,.099,.15);
   o(gold,0,2.262,-.466,.289,.059,.056);
   o(blue,0,1.336,-.733,.344,.214,.264);
   for(let j=0;j<6;j++){
    const i=j-2.5;
    o(j%2?teal:coral,i*.093,1.153+.014*i*i,-.892+.009*i*i,.05,.091,.041,.11,0,-.062*i,8,5);
    o(gold,i*.093,1.201+.014*i*i,-.923+.009*i*i,.039,.039,.039,0,0,0,8,5);
   }
   for(const s of sides){
    o(hair,s*.305,1.386,.73,.226,.368,.29,.18);
    o(warm,s*.291,1.424,-.61,.214,.357,.274,-.16);
    o(blue,s*.491,1.697,.045,.09,.36,.727);
    for(const [x,y,a,b,t] of [[.535,1.673,.314,.673,gold],[.549,1.686,.289,.645,red],[.566,1.694,.213,.604,blue]]){
     o(t,s*x,y,.036,.044,a,b);
    }
    for(let k=-2;k<=2;k++){
     const z=.04+.226*k,x=.619-.005*k*k;
     d(light,s*x,1.68,z,.108,.147,true);d(k%2?coral:teal,s*(x+.003),1.68,z,.077,.104,true);
     d(cream,s*(x+.006),1.68,z,.031,.039,true);
    }
    r(dark,.036,[[s*.37,1.97,.58],[s*.44,1.78,.86],[s*.38,1.59,1],[s*.2,1.53,1.109],[0,1.52,1.137]]);
    for(let i=0;i<3;i++)o(gold,s*(.11+i*.121),1.53+i*.032,1.142-i*i*.031,.038,.046,.031);
   }
   o(blue,0,1.895,.828,.449,.26,.172,-.64);
   o(gold,0,1.855,.876,.423,.222,.154,-.64);
   o(red,0,1.86,.9,.405,.192,.143,-.64);
   for(let i=-1;i<=1;i++){
    const z=1.063-.014*i*i;
    d(light,i*.218,1.85,z,.114,.136);d(teal,i*.218,1.85,z+.004,.087,.103);d(blue,i*.218,1.85,z+.008,.04,.05);
   }
  });
  part(neck,(o,l,r)=>{
   l(warm,[[0,-.22,.316,.305,tan],[-.17,-.1,.338,.366,tan],[-.34,.051,.318,.365],
    [-.5,.218,.29,.337],[-.615,.401,.24,.291],[-.668,.62,.2,.23],[-.669,.81,.173,.193],
    [-.648,.99,.178,.18],[-.664,1.17,.184,.18],[-.67,1.26,.06,.11]],true,20);
   for(let k=0;k<7;k++)o(k%2?hair:0xaf5d2c,0,.41+k*.112,-.34-Math.min(k,2)*.054,.098,.134,.073,-.34);
   for(const [y,t,h,w] of [[.5,blue,.106,.253],[.455,gold,.028,.262],[.55,teal,.032,.257]]){
    o(t,0,y,-.65,w,h,w+.043,-.13);
   }
   for(const s of sides){
    o(gold,s*.247,.486,-.688,.04,.061,.066);
    o(coral,s*.263,.371,-.689,.046,.086,.048);
    o(light,s*.265,.412,-.69,.049,.023,.047);
   }
  });
  part(head,(o,l,r)=>{
   o(warm,0,.018,-.01,.275,.305,.306);
   o(sand,0,-.062,-.215,.236,.182,.299,-.27);
   o(0xe6a863,0,-.104,-.424,.245,.148,.189,-.17);
   o(cream,0,-.218,-.347,.204,.084,.219,-.23);
   r(hoof,.008,[[0,-.145,-.609],[0,-.184,-.596],[0,-.213,-.578]]);
   for(const s of sides){
    o(warm,s*.216,.257,.11,.09,.178,.081,-.22,0,-s*.42);
    o(0xbc634d,s*.22,.275,.061,.059,.121,.046,-.22,0,-s*.42);
    o(cream,s*.215,.056,-.156,.066,.105,.105,0,-s*.22);
    o(ink,s*.241,.058,-.174,.058,.091,.082,0,-s*.22);
    o(0xffffff,s*.271,.093,-.217,.021,.027,.024);
    o(0xffffff,s*.294,.038,-.172,.009,.01,.01);
    o(dark,s*.206,.173,-.155,.04,.027,.086,-.23,-s*.39,s*.08);
    o(hoof,s*.123,-.089,-.568,.051,.028,.027,-.42,s*.35,-s*.34);
    r(hoof,.011,[[0,-.21,-.582],[s*.12,-.209,-.552],[s*.19,-.184,-.466],[s*.205,-.145,-.391]]);
    r(red,.026,[[s*.165,.225,.128],[s*.269,.022,.067],[s*.242,-.119,-.054],[s*.207,-.158,-.297]]);
    o(gold,s*.245,-.131,-.241,.043,.059,.057);
   }
   o(red,0,-.079,-.3,.245,.175,.056,-.27);
   o(gold,0,-.071,-.27,.245,.177,.019,-.27);
   o(hair,.006,.284,-.033,.142,.077,.122);
   o(red,0,.108,.237,.246,.049,.077,-.38);
   o(gold,0,.122,.284,.206,.029,.05,-.38);
   for(let i=-1;i<=1;i++)o(i?hair:0xb8662b,.074*i,.303,-.072,.063,.109,.08,-.62,.14,.31);
  });
  const tail=group(body,0,1.58,1.08),tassels=group(body,0,1.486,.09);
  part(tail,(o,l,r)=>{
   r(hair,.041,[[0,0,0,.068],[0,-.12,.107,.051],[0,-.32,.156,.038],[0,-.50,.182,.032],[0,-.61,.209,.037]]);
   o(hoof,0,-.645,.215,.067,.153,.071,-.18);
   for(const s of sides)o(dark,s*.037,-.697,.219,.034,.114,.041,-.2,0,s*.32,8,5);
  });
  part(tassels,(o,l,r)=>{
   for(const s of sides)for(let j=-2;j<=2;j++){
    const x=s*(.565-.01*Math.abs(j)),z=.24*j;
    const high=.031*j*j;
    r(j%2?teal:coral,.031,[[x,.033+high,z,.017],[x,-.039+high,z,.03],[x,-.152+high,z,.056],[x,-.16+high,z,.001]]);
    o(gold,x,-.03+high,z,.038,.039,.039,0,0,0,8,5);
   }
  });
  for(const s of sides)for(const fore of [true,false]){
   const upper=group(main),lower=group(main),pad=group(main);
   const leg={s,fore,upper,lower,pad};
   legs.push(leg);
   part(upper,(o,l)=>{
    l(tan,[[0,-1,.073,.074],[0,-.79,.08,.098],[fore ? 0.02:-.038,-.59,.117,.151],
     [fore ? 0.016:-.03,-.36,.161,.213,warm],[0,-.11,.168,.215,warm],[0,.101,.124,.157],[0,.18,.02,.03]],true,12);
    o(hair,0,-.979,0,.098,.124,.118);
   });
   part(lower,(o,l)=>{
    l(tan,[[0,-1,.07,.081,dark],[0,-.83,.067,.076],[0,-.42,.061,.071,warm],[0,-.19,.078,.09],[0,0,.081,.086]],true,10);
    o(dark,0,-.948,0,.077,.105,.083);
    o(sand,0,-.79,0,.07,.044,.079);
   });
   part(pad,(o,l)=>{
    o(hoof,0,-.039,-.035,.111,.066,.158);
    o(hair,0,.013,-.02,.106,.094,.124);
    for(const k of sides)o(0xbf8054,k*.052,-.026,-.131,.054,.051,.076,.14,-k*.075,0,8,5);
   });
  }
  const rope=new T.CylinderGeometry(.014,.014,1,6),leather=new T.MeshLambertMaterial({color:0x763422});
  geos.push(rope);
  const parts=friend.parts,scale=2.41/friend.size.height;
  rider.scale.setScalar(scale);rider.rotation.y=pi;
  for(const p of Object.values(parts.props))p.visible=false;
  // 등자는 발목에 고정해 점프할 때도 발바닥에서 떨어지지 않는다.
  const irons=parts.legs.map(({foot})=>{
   const h=friend.size.height,sole=-h*({choeon:.062,hyu:.06,onwoo:.058}[friend.id]);
   return part(foot,(o,l,r)=>{
    const z=.055*h;
    o(dark,0,sole-.005,z,.052*h,.012,.032*h,0,0,0,10,5);
    const pts=[[-.047,0],[-.044,.054],[-.026,.086],[0,.1],[.026,.086],[.044,.054],[.047,0]];
    r(gold,.009,pts.map(([x,y])=>[x*h,sole+y*h,z]),6);
    o(dark,0,sole+.105*h,z,.018,.017,.014,0,0,0,8,5);
   });
  });
  const inv=new T.Matrix4(),up=new T.Vector3(0,1,0),aim=new T.Vector3();
  for(const arm of parts.arms){
   const bits=[];
   for(let i=0;i<3;i++){const bit=new T.Mesh(rope,leather);body.add(bit);bits.push(bit)}
   reins.push({arm,bits,start:new T.Vector3(),end:new T.Vector3(),mid:new T.Vector3(),low:new T.Vector3()});
  }
  function tie(bit,a,b){
   bit.position.copy(a).lerp(b,.5);
   aim.subVectors(b,a);
   bit.scale.y=aim.length()+.01;
   bit.quaternion.setFromUnitVectors(up,aim.normalize());
  }
  function mount(dt,sway,pulse,air,turn,fast){
   friend.update(dt,0);
   parts.rig.position.y=0;
   rider.position.set(.015*sway,2.324-parts.legs[0].hip.position.y*scale+.019*pulse+.046*air,-.079);
   parts.chest.rotation.set(.129+fast*.108+.032*pulse+.11*air,.04*turn,-.09*turn-.023*sway);
   parts.head.rotation.set(-.102-.083*fast-.077*air,-.176*turn,-.064*turn+.028*sway);
   for(const {hip,knee,foot,side} of parts.legs){
    hip.visible=true;
    hip.rotation.set(-.56-.043*air,0,side*1.226,'ZXY');
    knee.quaternion.copy(hip.quaternion).invert().multiply(rotQ.setFromEuler(rot.set(.143+.052*pulse+.16*air,0,side*.148)));
    foot.rotation.set(-.075,-side*.077,0);
   }
   for(const {arm} of reins){
    arm.sh.rotation.set(-.597-.085*fast,0,arm.side*.171);
    arm.el.rotation.set(-1.007+.08*pulse,0,-arm.side*.26);
    arm.wr.rotation.set(.11,0,0);arm.wr.scale.setScalar(1);
   }
   body.updateWorldMatrix(true,false);inv.copy(body.matrixWorld).invert();
   head.updateWorldMatrix(false,false);
   for(const {arm,bits,start,mid,low,end} of reins){
    arm.wr.updateWorldMatrix(true,false);
    start.set(0,-.051,0).applyMatrix4(arm.wr.matrixWorld).applyMatrix4(inv);
    end.set(-arm.side*.242,-.129,-.239).applyMatrix4(head.matrixWorld).applyMatrix4(inv);
    mid.copy(start).lerp(end,.38);mid.y-=.111+.025*pulse;mid.x-=arm.side*.058;
    low.copy(start).lerp(end,.74);low.y-=.086+.02*pulse;low.x-=arm.side*.041;
    tie(bits[0],start,mid);tie(bits[1],mid,low);tie(bits[2],low,end);
   }
  }
  const rotQ=new T.Quaternion();
  let phase=.17,drive=0,pressure=0;
  function update(dt,speed,jump,lean,boost,t){
   const fast=clamp((speed-8)/24),air=clamp(jump/.79),soft=(reduce===true||reduce?.matches) ? 0.29:1;
   drive+=(Math.min(1,Math.max(-1,lean/22))-drive)*(1-Math.exp(-dt*9));
   pressure+=((boost?1:0)-pressure)*(1-Math.exp(-dt*7));
   phase=(phase+dt*(1.49+.76*fast+.14*pressure)*(1-air*.7))%1;
   const a=phase*tau,sway=S(a)*soft,pulse=S(a*2-.81)*soft*(1-air),bob=.044*pulse;
   body.position.set(0,bob,0);
   body.rotation.x=.026*C(a*2)*soft-.065*air;
   neck.rotation.set(-.038-.06*fast+.046*sway,.399-.114*drive+.068*sway,.149+.029*drive);
   head.rotation.set(.063+.018*pulse+.032*fast,-.25-.162*drive,-.142+.031*sway);
   tail.rotation.set(-.184-.123*fast+.103*pulse-.23*air,0,.185*sway+.12*S(t*2.7)*soft+.18*drive);
   tassels.rotation.x=-.154-.126*fast+.095*soft*S(2*a-.44);
   if(shade)shade.visible=jump<.04;
   for(const {s,fore,upper,lower,pad} of legs){
    // 같은 쪽 앞뒤 발의 시차를 두고 디딜 때와 발을 거둘 때 무릎의 진행 방향을 나눈다.
    const f=(phase+(s<0 ? 0.5:0)+(fore ? 0.113:0))%1,contact=.457-.074*fast;
    const travel=clamp((f-contact)/(1-contact)),swing=S(pi*travel);
    const reach=(.417+.151*fast)*(f<contact?2*f/contact-1:C(pi*travel));
    const z=fore?-.657:.699,x=s*(fore ? 0.294:.322);
    const hip=1.435+bob-z*body.rotation.x;
    const footY=.107+swing*(.282+.083*fast)*(1-air)+air*(fore ? 0.58:.32);
    const delta=(1-air)*reach+air*(fore ? 0.186:.43);
    const dy=hip-footY;
    const bend=Math.sqrt(Math.max(.004,(.683+.037*swing)**2-(dy*dy+delta*delta)*.25));
    const k=(fore?-1:1)*bend;
    const kneeZ=delta*.5+k*dy/Math.hypot(dy,delta);
    const kneeY=(hip+footY)*.5+k*delta/Math.hypot(dy,delta);
    upper.position.set(x,hip,z);
    upper.rotation.x=Math.atan2(-kneeZ,hip-kneeY);upper.scale.y=Math.hypot(kneeZ,hip-kneeY);
    lower.position.set(x,kneeY,z+kneeZ);
    lower.rotation.x=Math.atan2(kneeZ-delta,kneeY-footY);lower.scale.y=Math.hypot(kneeZ-delta,kneeY-footY);
    pad.position.set(x,footY,z+delta);
    pad.rotation.x=swing*(.65*travel-.44)-.392*air;
   }
   mount(dt,sway,pulse,air,drive,fast);
  }
  update(0,8,0,0,false,0);
  return {update,destroy(){
   for(const iron of irons)iron.parent.remove(iron);
   for(const p of Object.values(parts.props))p.visible=true;
   frame.add(rider);frame.remove(main);if(shade)frame.remove(shade);
   for(const g of geos)g.dispose();skin.dispose();leather.dispose();
  }};
 };
})();
