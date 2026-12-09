/* EX08-01. All coordinates are in the editable SVG's 768 × 512 viewBox.
   The bowl, both wrists and the loaded shoulder share the same contact rig.
   World-space foot plants keep the sandstone sill fixed under the stride. */
'use strict';
const $ = id => document.getElementById(id);
const mix = (a,b,t) => a+(b-a)*t;
const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => { t=clamp(t); return t*t*(3-2*t); };
const rise = (t,a,b) => ease((t-a)/(b-a));
const pt = (x,y) => ({x,y});
const mid = (a,b,t=.5) => pt(mix(a.x,b.x,t),mix(a.y,b.y,t));
const xy = p => p.x.toFixed(2)+' '+p.y.toFixed(2);
const path = (d,fill,stroke='none',width=1) =>
  '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const line = (d,color,width=1) => path(d,'none',color,width);
const moved = (x,y,angle=0) => 'translate('+x+' '+y+') rotate('+angle+')';
const group = (trans,contents) => '<g transform="'+trans+'">'+contents+'</g>';
function attr(id,values) {
  for(const [key,value] of Object.entries(values)) $(id).setAttribute(key,value);
}
function bend(start,end,upper,lower,side) {
  const dx=end.x-start.x,dy=end.y-start.y,d=Math.max(.1,Math.hypot(dx,dy));
  const along=Math.min(upper,Math.max(-upper,(upper*upper-lower*lower+d*d)/(2*d)));
  const lift=side*Math.sqrt(Math.max(0,upper*upper-along*along));
  return pt(start.x+(dx*along-dy*lift)/d,start.y+(dy*along+dx*lift)/d);
}
// Tapered contours meet under the sleeve or inside the wrist, even while the joint rotates.
function limb(a,b,shape) {
  const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  return group(moved(a.x,a.y,angle)+' scale('+Math.hypot(b.x-a.x,b.y-a.y)/100+' 1)',shape);
}
function upperArm(a,b,near) {
  const dark=near?'#847c6d':'#7b7468';
  return limb(a,b,
    path('M-12 -9Q-4 -21 20 -20L84 -17 87 -14 98 -15 102 -3 97 14Q83 20 68 18L19 21Q-7 20 -12 10Z',near?'url(#linen)':'#c1b496','#746957',1.3)+
    path('M-8 9Q12 15 48 8L77 1 67 10 95 4 98 14Q58 22 17 20 -6 20 -8 9Z',dark)+
    path('M2 -10Q24 -22 67 -15L41 -11 16 -9Z','#e8d7b1')+
    line('M72 -14q11 7 4 22m-49 6 29 -8',dark,1.9)+
    path('M87 -15L99 -16 103 -2 98 15 87 17Q93 1 87 -15Z',near?'#c9b491':'#a49076')+
    line('M92 -14q8 12 0 29','#786c5c',2)+line('M96 -13q7 12 -1 26','#e9cea3',1.6));
}
function forearm(elbow,wrist,near) {
  return limb(elbow,wrist,
    path('M-7 -6Q-6 -13 9 -13 30 -14 53 -10L100 -6 102 5Q77 7 53 11 29 16 8 13 -7 11 -7 -6Z',near?'url(#skin)':'#a16c4f','#765440',1.45)+
    path('M-4 4Q15 12 48 4L87 0 99 3 98 6Q75 8 49 12 11 19 -4 8Z',near?'#a3684b':'#83583f')+
    line('M12 -10q12 -3 38 1m23 3 17 2',near?'#e0a275':'#c9916a',1.6));
}
function arm(id,start,wrist,near,side,lift) {
  const solved=bend(start,wrist,62,65,side);
  // The far elbow comes towards the viewer as the hand steadies the bundle.
  // Foreshorten the upper arm in projection instead of flipping its bend.
  const elbow=near?solved:mid(solved,pt(start.x+18,start.y+42),lift);
  // Hide the forearm insertion and shoulder seam under the short woven sleeve.
  const cuff=mid(start,elbow,.76);
  const sleeve=limb(cuff,elbow,
    path('M-6 -12L96 -12Q119 -10 109 5 105 13 90 13L-8 15Z',near?'url(#skin)':'#a77252'))+
    upperArm(start,cuff,near);
  $(id).innerHTML=sleeve+forearm(elbow,wrist,near);
}
function hand(wrist,kind,angle,open=0) {
  if(kind==='grip') return group(moved(wrist.x,wrist.y,angle),
    path('M6 1Q2 -6 -5 -9L-14 -15Q-18 -19 -20 -16L-17 -10 -24 -12Q-29 -13 -29 -9L-30 -7Q-30 -4 -27 -3L-26 1 -19 5Q-10 11 -4 8L6 5Z','#c98c61','#80553c',1.35)+
    line('M-27 -9l9 4m-10 1 9 4m-6 1 7 3','#966347',1.45)+
    path('M-4 -5l-10 -10q-4 -4 -5 -1l4 9 8 4Z','#e4a875'));
  const spread=open*6;
  return group(moved(wrist.x,wrist.y,angle),
    path('M6 -5Q0 -6 -6 -9L-14 -17Q-18 -21 -20 -18L-15 -8 -23 -9 -30 '+(-15-spread)+'Q-34 '+(-18-spread)+' -35 '+(-14-spread)+'L-32 -7Q-35 -9 -36 -6L-32 -1 -28 3Q-16 9 -5 8L6 5Z','url(#skin)','#78533e',1.45)+
    line('M-32 -8l6 7 10 2m-16 -3 6 6 9 1','#9a674a',1.4)+
    line('M-27 -7l5 4 12 2m-8 -16 4 8','#e7ad7c',1.35));
}
function leg(id,hip,foot,isNear,tilt) {
  const ankle=pt(foot.x-4,foot.y-16);
  const knee=bend(hip,ankle,67,70,-1);
  $(id).innerHTML=limb(hip,knee,
    path('M-4 -15Q33 -21 58 -16L94 -14Q111 -11 106 6 103 13 95 14L53 12 0 19Z',isNear?'#ae7956':'#9c7258'))+
    limb(knee,ankle,
      path('M-7 -6Q-11 -18 4 -16 15 -14 25 -10 42 -6 66 -5L96 -6Q107 -8 104 4L99 8 83 6 55 10Q38 13 24 14 6 14 -7 5Z',isNear?'url(#skin)':'#aa7c5b','#765640',1.25)+
      path('M9 8Q35 11 71 4L101 1 101 6 57 11Q20 17 9 11Z',isNear?'#a97553':'#845c48')+
      line('M-4 -8q3 -5 10 -4m9 4 35 5',isNear?'#e5a879':'#c2946f',1.7))+
    '<use href="#sandal" transform="'+moved(foot.x,foot.y,tilt)+'"/>';
  if(!isNear) {
    // The split front panel drapes over the moving thigh. Its hem follows the
    // top of the shin, while the nearer panel hangs from the stationary hip.
    const hem=mid(knee,ankle,.37);
    const front=knee.x+15;
    $('farPanel').innerHTML=path('M-10 '+(hip.y-23)+'L32 '+(hip.y-24)+
      'Q'+(front-8)+' '+(knee.y-25)+' '+front+' '+(knee.y-3)+
      'L'+(hem.x+12)+' '+(hem.y+6)+'Q'+(hem.x-10)+' '+(hem.y+15)+' -11 '+(hip.y+80)+'Z',
      'url(#skirt)','#786e60',1.3)+
      line('M'+(hem.x+12)+' '+(hem.y+1)+'Q'+(hem.x-8)+' '+(hem.y+12)+' 13 '+(hip.y+73),'#e6cfa5',2.5)+
      line('M31 '+(hip.y-6)+'Q'+(front-12)+' '+(knee.y-6)+' '+(hem.x+4)+' '+(hem.y-9),'#ac9f87',1.6);
  }
}
function robe(hipY,sway,lean,kneeLift) {
  const left=-42+sway,right=46+sway+kneeLift*19;
  $('robe').innerHTML=group(moved(0,hipY-232),
    path('M-27 209Q2 199 32 211L'+(right-8)+' 275Q'+right+' 294 '+(right+7)+' 320L'+(right+3)+' 325Q19 322 2 330L'+(left+8)+' 329 '+(left-7)+' 322Q-41 282 -36 250Z','url(#skirt)','#645c52',1.7)+
    path('M-26 218Q-33 273 '+(left-7)+' 322L'+(left+8)+' 328 '+(left+21)+' 328Q-27 299 -20 279L-5 226Z','#827f77')+
    path('M9 224Q13 260 -4 315L-11 326 1 326Q24 283 18 250L27 281 35 322 43 321Q31 279 31 244L27 220Z','#b4a58d')+
    path('M-12 235Q-18 275 -27 305L-18 291 3 238ZM23 226l15 57 -5 -59Z','#efe0be')+
    path('M'+(left-5)+' 315Q-9 326 9 318T'+(right+5)+' 314l2 7Q22 319 5 325T'+(left-6)+' 321Z','#a7937b')+
    line('M'+(left-4)+' 319Q-10 329 9 322T'+(right+4)+' 318','#e5d2af',1.7)+
    line('M-24 243q-3 26 -10 52m45 -44 -8 40m29 11 2 10','#817c70',1.2));
  $('chest').innerHTML=group(moved(lean,hipY-232),
    path('M-40 110Q-30 101 -14 103L6 102Q21 100 30 107L39 120 34 154 28 176 34 211 25 227Q1 235 -31 223L-37 214 -31 186 -43 145Z','url(#linen)','#696252',1.7)+
    path('M-37 111Q-34 138 -28 153L-18 182 -22 160 -16 167 -4 208 -9 216 -31 213 -28 187 -40 150Z','#928b7b')+
    path('M20 110Q32 115 31 127 19 142 17 157L24 151 20 171 10 186 14 164 1 183Q4 164 13 149L-3 156 8 139Z','#f0dec0')+
    path('M-23 114Q-10 120 4 112L14 104 21 107Q16 117 0 124L-9 126Z','#817363')+
    line('M-18 117q13 13 35 -10','#decaac',2.4)+
    path('M-34 201Q-2 212 30 199L33 215Q-1 228 -35 214Z','#465b63')+
    path('M-32 205q31 9 62 -2l1 4q-30 11 -64 2Z','#8d9790')+
    line('M-29 213q32 7 57 -2','#c7ae85',2)+
    path('M-21 215l14 2 -9 29 -12 16 2 -20Z','#536770')+
    line('M-20 225l-5 22m9 -24 -4 14','#8d9690',1.5));
}
function clothEdge(w) {
  return {x:mix(46,15,w),y:mix(11,-26,w)};
}
function parcel(w,tuck) {
  const hem=clothEdge(w),top=mix(25,-30,w),left=mix(12,-14,tuck);
  const fabric='M-55 '+left+'Q-52 '+(left-4)+' -42 '+(left-1-12*tuck)+'Q-25 '+(top+7-11*tuck)+' -4 '+top+
    'Q5 '+(top-2)+' '+hem.x+' '+hem.y+'Q34 '+(hem.y+1)+' 50 '+mix(7,-16,w)+
    'L55 '+mix(4,-12,w)+'Q56 4 49 18L37 28Q22 35 2 36Q-23 36 -39 28L-50 20Z';
  attr('wrapMask',{d:fabric});
  const sleeve='M-53 '+(left-1)+'Q-64 '+(left+3)+' -66 '+(left+15)+
    'L-73 '+mix(41,22,w)+' -67 '+mix(42,26,w)+' -62 '+mix(47,29,w)+
    'Q-59 23 -46 17L-37 8Z';
  $('bundle').innerHTML=
    path('M-57 -6Q-26 -18 21 -17L55 -9 58 0Q55 21 35 33 1 50 -36 31 -53 17 -57 -6Z','url(#ochre)','#805238',1.5)+
    path('M-55 -4Q-35 -14 2 -13 36 -13 54 -5L50 8Q45 25 26 31 0 38 -23 31 -47 22 -55 -4Z','url(#clay)','#783f36',1.6)+
    path('M-55 -5C-41 -19 32 -22 54 -8 60 -3 52 2 46 4 12 16 -41 11 -54 2Z','#d69a70','#8c5747',1.7)+
    path('M-49 -5C-24 -16 29 -16 49 -7 49 -1 28 4 -2 5 -27 6 -44 2 -49 -5Z','#754c3a')+
    path('M-43 -5Q-44 -13 -35 -15L-26 -20Q-18 -24 -6 -21 6 -25 17 -20L26 -19Q42 -18 44 -9L45 -6Q31 2 6 3 -24 5 -43 -2Z','url(#dough)','#c7a577',1.35)+
    path('M-36 -10Q-31 -17 -21 -16L-15 -18 -3 -18 -16 -14 -24 -14Z','#fff1ca')+
    line('M-26 -7q4 -5 14 -5m10 -6q8 0 11 4l6 1m4 6q8 -2 12 -1m-45 6 9 -2','#c9ad83',1.65)+
    line('M-43 3Q-12 14 33 6m-65 12q29 11 63 1','#e4a074',1.7)+
    path(sleeve,'url(#ochre)','#8b5c36',1.3)+
    line('M-68 '+mix(37,19,w)+'l8 4m-9 -1 7 4','#794c3a',2)+
    path(fabric,'url(#ochre)','#805433',1.7)+
    '<g clip-path="url(#wrapClip)">'+
      path('M-59 -17Q-34 13 0 23L32 29 9 31Q-34 28 -58 4Z','#d28d41')+
      path('M-39 -14Q-32 6 -13 16L5 28Q-20 21 -32 10ZM18 -28L-2 15 4 13 26 -15ZM47 -21Q39 4 28 14L12 28Q37 18 50 -3Z','#a26736')+
      path('M14 -22Q5 1 -12 14L-20 16Q-4 4 5 -19Z','#eeb966')+
      path('M-63 '+(left+1)+'Q-28 '+(top+24)+' -4 '+(top+8)+'T'+(hem.x+7)+' '+(hem.y+1)+'l1 4Q11 '+(top+19)+' -4 '+(top+12)+'Q-28 '+(top+26)+' -63 '+(left+6)+'Z','#8f4b36')+
      line('M-61 '+(left+8)+'Q-30 '+(top+26)+' -4 '+(top+15)+'T'+(hem.x+11)+' '+(hem.y+8),'#f4cc81',1.8)+
      path(fabric,'url(#weave)')+
    '</g>'+
    line('M-37 26Q-10 40 18 33','#f1b75f',1.75);
}
function worldFoot(t,near) {
  const stops=near
    ? [[4.51,5.46,282,468,491,437,31]]
    : [[3.86,4.63,328,458,421,445,18],[5.24,5.97,421,445,555,425,25]];
  let x=stops[0][2],y=stops[0][3],angle=0,height=0;
  for(const [begin,end,ax,ay,bx,by,clearance] of stops) {
    if(t<begin) break;
    const phase=clamp((t-begin)/(end-begin)),s=ease(phase);
    height=Math.sin(Math.PI*phase)*clearance;
    angle=phase===1?0:Math.sin(phase*2*Math.PI)*14;
    x=mix(ax,bx,s); y=mix(ay,by,s);
  }
  return {x,y,height,angle};
}
function travelPose(t) {
  const u=clamp((t-3.82)/2.18);
  // Accelerate into the walk, then keep moving through the cut.
  const distance=225*u*u*(2-u);
  const far=worldFoot(t,false),near=worldFoot(t,true);
  const stride=(far.height+near.height)/34;
  return {x:303+distance,scale:1-distance*.00037,
    floorY:464-distance*.14,far,near,stride};
}
function seek(frame) {
  const t=Math.min(143,Math.max(0,Math.trunc(frame)))/24;
  const wrap=rise(t,.33,1.66),tuck=rise(t,.72,1.85);
  const prep=rise(t,1.55,1.91)*(1-rise(t,1.91,2.49));
  const lift=rise(t,1.84,3.00),load=rise(t,2.94,3.37);
  const recovery=rise(t,3.37,3.78),release=rise(t,3.38,3.99);
  const walk=travelPose(t), gait=Math.sin((t-4)*6.4)*rise(t,3.97,4.45);
  const weight=18*load-5*recovery;
  const hipY=232+8*prep+9*load-3*recovery-4*walk.stride;
  const lean=4*lift+3*load+walk.stride*2;
  attr('actor',{transform:'translate('+walk.x+' '+(walk.floorY-walk.scale*392)+') scale('+walk.scale+')'});
  function actorFoot(id,f,near) {
    const local=pt((f.x-walk.x)/walk.scale,392+(f.y-f.height-walk.floorY)/walk.scale);
    leg(id,pt(near?-14:17,hipY+9),local,near,f.angle);
    attr(near?'nearShade':'farShade',{cx:f.x+2,cy:f.y+2,rx:32+f.height*.18,ry:5+f.height*.13,opacity:1-f.height*.021});
  }
  actorFoot('farLeg',walk.far,false);actorFoot('nearLeg',walk.near,true);
  attr('cast',{cx:walk.x-36,cy:walk.floorY+2,rx:105*walk.scale,ry:14,transform:'rotate(-10 '+walk.x+' '+walk.floorY+')'});
  robe(hipY,-gait*4,lean,walk.far.height/24);
  attr('chest',{transform:'translate(0 '+weight*.33+') skewY('+(-weight*.39)+')'});
  attr('head',{transform:moved(9+lean+load*3,108+(hipY-232)+5*load,8*(1-lift)-5*lift+3*load+gait*1.6)});
  attr('scarfTail',{transform:'rotate('+(gait*8-prep*4)+' -24 -50)'});
  const shoulder=pt(-30+lean,120+(hipY-232)+weight);
  const farShoulder=pt(23+lean,118+(hipY-232)-weight*.14);
  // At full lift the broad underside rests on the near shoulder. As the shoulder
  // gives, the load follows it down by the same distance.
  const bowl=pt(mix(-78,shoulder.x-15,lift)-11*Math.sin(lift*Math.PI),
    mix(207+6*prep,shoulder.y-45,lift));
  const angle=mix(-4,4,lift)+2*prep+.8*gait;
  const radians=angle*Math.PI/180;
  function onBowl(x,y) {
    return pt(bowl.x+x*Math.cos(radians)-y*Math.sin(radians),bowl.y+x*Math.sin(radians)+y*Math.cos(radians));
  }
  attr('bundle',{transform:moved(bowl.x,bowl.y,angle)});
  parcel(wrap,tuck);
  const hem=clothEdge(wrap);
  const grip=onBowl(mix(hem.x+18,61,lift),mix(hem.y+9,22,lift));
  const supporting=onBowl(mix(0,-10,lift),36);
  const free=pt(-38+lean+gait*21,hipY+7+gait*3);
  const wrist=mid(supporting,free,release);
  arm('farArm',farShoulder,grip,false,-1,lift);
  arm('nearArm',shoulder,wrist,true,-1,lift);
  $('farHand').innerHTML=hand(grip,'grip',angle-4);
  $('nearHand').innerHTML=hand(wrist,'support',angle+release*(-81+gait*9),release);
  for(const [i,p] of motes.entries()) {
    p.node.setAttribute('cx',p.x+Math.sin(t*.61+i)*2.6+t*.9);
    p.node.setAttribute('cy',p.y-t*(.8+i%3*.3));
  }
}
let state=8492;
function random() { state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; }
function dabs(count,make) {
  return Array.from({length:count},(_,i)=>make(i)).join('');
}
$('plasterMarks').innerHTML=dabs(2000,()=>{
  const x=random()*416,y=random()*430,w=.4+random()**3*9,h=.25+random()*1.8;
  return '<path d="M'+xy(pt(x,y))+'l'+w.toFixed(2)+' '+(-h).toFixed(2)+' -.8 '+(h*1.5).toFixed(2)+'Z" fill="'+(random()>.44?'#e6c59b':'#292e39')+'" opacity="'+(.045+random()*.12)+'"/>';
});
$('floorMarks').innerHTML=dabs(680,()=>{
  const x=random()*510,y=random()*190+331;
  if(y<413-x*.20 || x>385+(y-334)*.62) return '';
  return '<path d="M'+xy(pt(x,y))+'l'+(random()*7+.6)+' '+(-random()*2.4)+'" fill="none" stroke="'+(random()>.5?'#ecc697':'#524a4b')+'" opacity=".26" stroke-width="'+(.4+random()*1.4)+'"/>';
});
const particles=Array.from({length:22},()=>({x:60+random()*445,y:125+random()*265,r:.6+random()*.8}));
$('dust').innerHTML=particles.map(p=>'<circle r="'+p.r+'" fill="#ffe3ad" opacity=".38"/>').join('');
const motes=particles.map((p,i)=>({...p,node:$('dust').children[i]}));
const paper=document.createElement('canvas');
paper.width=768;paper.height=512;
const ctx=paper.getContext('2d'),bits=ctx.createImageData(768,512);
for(let i=0;i<bits.data.length;i+=4) {
  const v=random()>.5?235:24;
  bits.data.set([v,v,v,Math.floor(random()*174)],i);
}
ctx.putImageData(bits,0,0);
$('grain').setAttribute('href',paper.toDataURL());
window.seekFrame=seek;
seek(0);
if(!new URLSearchParams(location.search).has('render')) {
  let start;
  function play(now) {
    if(start===undefined) start=now;
    seek(Math.floor((now-start)*.024)%144);
    requestAnimationFrame(play);
  }
  requestAnimationFrame(play);
}
