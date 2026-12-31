/* 시내산 입체 기억판과 성막 베틀. ex-camp의 시간, 문제, 저장 방식과 접근성 입력은 그대로 쓴다.
   모든 모형과 직물은 이 파일 안에서 만들며 장면을 떠날 때 GPU 자원을 반납한다. */
(()=>{
 'use strict';
 const T=window.THREE, games=window.EX10;
 if(!T||!games)return;
 const {sin,cos,PI,min,max,abs,exp}=Math, TAU=2*PI,
   clamp=(x,a=0,b=1)=>min(b,max(a,x)),range=n=>Array.from({length:n},(_,i)=>i);
 const colors=[0x1486bc,0xde3644,0x9a4abd,0xffe3a3],marks=['○','▲','◆','✚'];
 const css=`
.exCamp.atelier3d .atLanding{pointer-events:none;position:absolute;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);z-index:7;background:conic-gradient(#fff59b var(--arc,0deg),#2c173a7d 0);mask:radial-gradient(closest-side,transparent 89%,#000 90%);filter:drop-shadow(0 1px 4px #fa5)}
.exCamp.atelier3d button.ecTile[data-landing]{outline:5px solid #9effe9;outline-offset:-5px;filter:drop-shadow(0 0 10px #79ffee)}
.exCamp.atelier3d .atPeak button.atFly{position:absolute;left:0;top:0;z-index:4;white-space:nowrap;color:#fff2c8;min-height:41px;font-size:clamp(13px,3.9cqw,17px);font-weight:900;padding:5px 12px;line-height:1.1;border:1.5px solid #ffe3a0;border-radius:22px;background:linear-gradient(#186f79,#0d3652);box-shadow:inset 0 2px 0 #c4fdf625,0 3px 6px #14112550;touch-action:none}
.exCamp.atelier3d .atPeak button.atFly.atGold{color:#271234;background:linear-gradient(#fffabe,#ffbe44);box-shadow:0 0 12px #ffef80}
.exCamp.atelier3d .atPeak button.atFly.won{color:#ffefb1;background:#083b4ed4}
.exCamp.atelier3d .atPeak .atPrize{visibility:hidden}
.exCamp.atelier3d .ecTile[data-beacon]{outline:4px solid #fff481;outline-offset:-3px;box-shadow:inset 0 0 10px #ffca32,0 0 12px #ffc636}
@container(max-height:462px){.exCamp.atelier3d .atPeak button.atFly{min-height:33px;padding:4px 8px;font-size:13px}}
.exCamp.atelier3d .atPeak button.atNeedle{position:absolute;z-index:3;bottom:4%;left:0;max-width:42%;font-size:clamp(13px,3.54cqw,17px);font-weight:900;white-space:nowrap;border:1px solid #fdf3ae;border-radius:18px;padding:6px 12px;background:linear-gradient(#107775,#0c3042);color:#fff2b6;box-shadow:0 3px #08253b,inset 0 1px #a5ffff99;min-height:38px}
.exCamp.atelier3d .atPeak button.atNeedle:disabled{background:#143351c9;color:#fff4dc;opacity:.95}
.exCamp.atelier3d.ecLoom .atPeak .atPrize{display:none}
@container(max-height:462px){.exCamp.atelier3d .atPeak button.atNeedle{left:0;max-width:40%;padding:4px 6px;font-size:12px;min-height:34px}}
.exCamp.atelier3d .at3d{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.exCamp.atelier3d .ecSky,.exCamp.atelier3d::before{display:none}
.exCamp.atelier3d .ecCard{background:linear-gradient(155deg,#122944ef,#152041ec 69%,#2d3049ee);border:1px solid #ffdd90a8;box-shadow:inset 0 1px #fffdc347,0 5px 15px #040b27a1}
.exCamp.atelier3d .ecReplay,.exCamp.atelier3d .ecGuide{color:#3c1e19;background:linear-gradient(#fff4bc,#f4c456);border:1px solid #fff2b4;box-shadow:0 3px #955729;font-weight:900}
.exCamp.atelier3d .ecReplay:disabled{color:#bbd7e6;background:#244064;border-color:#83a4c8;box-shadow:0 3px #0e1d32}
.exCamp.atelier3d .ecChain{background:linear-gradient(#102541ee,#142147ee);border-color:#e5ba65}
.exCamp.atelier3d button.ecTile,.exCamp.atelier3d button.ecSpool,.exCamp.atelier3d .ecFrame,.exCamp.atelier3d .ecRod,
.exCamp.atelier3d .ecWork, .exCamp.atelier3d .ecWork button.ecCell{background:none!important;box-shadow:none!important;transform:none!important;border-color:transparent!important;transition:none}
.exCamp.atelier3d button.ecTile svg,.exCamp.atelier3d button.ecTile::before,.exCamp.atelier3d button.ecTile::after,.exCamp.atelier3d .ecWork .ecCell::before,
.exCamp.atelier3d .ecRod::before,.exCamp.atelier3d .ecRod::after,.exCamp.atelier3d button.ecSpool svg{display:none!important}
.exCamp.atelier3d button.ecTile span{position:absolute;bottom:9%;color:#fff5d6;text-shadow:0 1px 3px #100d1b,0 0 5px #16042766;letter-spacing:.02em;line-height:1.15;font-weight:900;pointer-events:none}
.exCamp.atelier3d .ecPrompt{min-height:59px}
.exCamp.atelier3d .ecWork button.ecCell{color:transparent;text-shadow:none}
.exCamp.atelier3d .ecSpool{justify-content:flex-end;padding-bottom:6px;color:#fff6d8;text-shadow:0 1px 3px #221321;font-weight:800;touch-action:none}
.exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(2)){height:min(96%,144px)}
.exCamp.atelier3d .ecSpool .ecLeft{font-variant-numeric:tabular-nums;min-width:22px;text-shadow:none}
.exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(3)){grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:1fr;height:min(96%,132px)}
.exCamp.atelier3d button.ecSpool[aria-pressed=true]{color:#fff0a0}
.exCamp.atelier3d.ecLoom .ecCard{background:linear-gradient(140deg,#442338f5,#21162fea)}
.exCamp.atelier3d .ecSwatch b{text-shadow:0 1px 4px #130d1d}
.exCamp.atelier3d .ecRibbon{top:31%;font-size:clamp(14px,4cqw,21px);pointer-events:none}
.exCamp.atelier3d .atChain{position:absolute;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#084859f4,#172445f7);color:#fff6b9;border:1px solid #ffdc80;border-radius:18px;box-shadow:0 3px 10px #1a081c80;white-space:nowrap;font-size:clamp(12px,3.7cqw,16px);font-weight:900;padding:6px 13px;pointer-events:none;z-index:10}
.exCamp.atelier3d .ecSwatch .ecMini .ecCell.ecGuideCell{box-shadow:inset 0 0 0 3px #fff851,inset 0 0 0 5px #111327}
@container (max-height:420px){.exCamp.atelier3d .ecPrompt{min-height:44px}.exCamp.atelier3d button.ecTile span{font-size:12px;bottom:6%}.exCamp.atelier3d .ecMemory{inset:2% 2% 4%;gap:4px}.exCamp.atelier3d .ecPane{gap:5px}}
@container (max-height:317px) and (min-aspect-ratio:1.4) {
 .exCamp.atelier3d .ecMemory{display:grid;grid-template-columns:23% 1fr;grid-template-rows:minmax(0,1fr) auto;gap:4px 10px}
 .exCamp.atelier3d .ecPrompt{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;padding:7px 4px;min-height:0}
 .exCamp.atelier3d .ecPrompt .ecRound{display:flex;gap:4px;align-items:center;white-space:nowrap}
 .exCamp.atelier3d .ecPrompt .ecMode span{font-size:11px}
 .exCamp.atelier3d .ecPrompt button.ecReplay{padding:7px 10px}
 .exCamp.atelier3d .ecPane{grid-column:2;grid-row:1/3;height:100%;gap:3px;justify-content:center}
 .exCamp.atelier3d .ecChain{padding:3px 10px}
}

.exCamp.atelier3d .ecCard{border-color:#ffe0a5;box-shadow:inset 0 1px 4px #feefbd5c,0 4px 0 #211734ce,0 9px 20px #0c163868}
.exCamp.atelier3d .ecMemory{gap:6px;inset:1.6% 3% 3%}
.exCamp.atelier3d .ecMode b{color:#ffdc75}
.exCamp.atelier3d .ecChain{min-height:42px;gap:6px;padding:6px 11px;justify-content:center}
.exCamp.atelier3d .atTools{display:flex;align-items:center;justify-content:center;gap:7px;flex:none;max-width:100%;white-space:nowrap}
.exCamp.atelier3d button.atStorm{position:relative;min-height:42px;padding:6px 13px;border-radius:24px;border:1.5px solid #fff4b8;
 color:#45211d;background:linear-gradient(#fff9ca,#ffcf53 55%,#f99521);box-shadow:0 3px 0 #7e370c,0 2px 18px #ff7e0b80;
 font-size:clamp(13px,3.6cqw,17px);font-weight:900;overflow:hidden;isolation:isolate}
.exCamp.atelier3d button.atStorm.on{background:#0e2748;color:#fff}
.exCamp.atelier3d button.atStorm.on:before{content:'';position:absolute;inset:0;transform-origin:left center;transform:scaleX(var(--power));z-index:-1;background:linear-gradient(130deg,#006479,#017f92);transition:transform .1s linear}
.exCamp.atelier3d button.atStorm.late:before{background:linear-gradient(130deg,#d84311,#a02138)}
.exCamp.atelier3d button.atStorm.off{background:#152140;color:#ffe7aa;box-shadow:0 3px 0 #111429}
.exCamp.atelier3d .ecTile.ecLit span{color:#fffbd6}
.exCamp.atelier3d button.ecTile.ecLit{filter:drop-shadow(0 0 5px #ffb935)}
.exCamp.atelier3d .ecMini .ecCell.atKnot{outline:2px solid #fff9ad;outline-offset:-3px;box-shadow:inset 0 0 0 4px #d77c1b}
.exCamp.atelier3d .ecMini .ecCell.atKnot:after{content:"";position:absolute;right:1px;top:1px;background:#fff5b0;width:21%;height:21%;border-radius:50%;box-shadow:0 0 0 1.5px #773203}
.exCamp.atelier3d .atCount{position:absolute;left:50%;transform:translateX(-50%);top:100%;pointer-events:none;z-index:1;color:#fce6a1;background:linear-gradient(#492339,#200e2e);border:1px solid #eaba75;border-top:none;border-radius:0 0 13px 13px;white-space:nowrap;font-size:clamp(11px,3.2cqw,15px);padding:2px 15px 4px;font-weight:900}
.exCamp.atelier3d .atCount.gilt{color:#391223;background:linear-gradient(#ffe575,#ffa328);border-color:#fff4bd}
.exCamp.atelier3d .ecWeaveTop{position:relative}
.exCamp.atelier3d .ecBench{inset:1.7% 3% 2.3%;row-gap:10px}
.exCamp.atelier3d .ecSwatch b{padding:2px 12px;border-radius:14px;color:#ffdf9b;background:#2d112ec2;border:1px solid #ddb775ad}
.exCamp.atelier3d .ecWork{overflow:visible}
.exCamp.atelier3d .atCall{position:absolute;z-index:6;left:50%;transform:translate(-50%,-50%);padding:6px 14px;border:1.5px solid #fff5bc;border-radius:24px;background:linear-gradient(#783760,#331945);box-shadow:0 4px 14px #10092080;color:#ffeb99;font-size:clamp(14px,4cqw,20px);font-weight:900;white-space:nowrap;pointer-events:none}
.exCamp.atelier3d .ecPane{gap:11px}
@container (max-width:369px){
 .exCamp.atelier3d .ecChain{gap:4px;padding:4px 7px}
 .exCamp.atelier3d button.atStorm{padding:6px 8px}
}
@container (max-height:460px){
 .exCamp.atelier3d .ecChain,.exCamp.atelier3d button.atStorm{min-height:34px;padding:4px 10px}
 .exCamp.atelier3d .ecPane{gap:5px}
 .exCamp.atelier3d .atCount{display:none}
 .exCamp.atelier3d .ecSwatch b{padding:0 8px}
}
@container (min-height:461px) and (max-aspect-ratio:1/1){
 .exCamp.atelier3d .ecBench{grid-template-rows:auto minmax(0,34fr) minmax(0,60fr);row-gap:clamp(13px,3.5cqh,26px)}
}
@container (min-height:595px) and (max-aspect-ratio:4/5){
 .exCamp.atelier3d .ecBench{grid-template-rows:auto minmax(0,17fr) minmax(0,27fr) minmax(0,56fr);row-gap:clamp(7px,1.2cqh,14px);grid-template-areas:"top top" ". ." "sample palette" "warp warp"}
 .exCamp.atelier3d .ecBench:has(.ecPalette > :nth-child(4)){grid-template-rows:auto minmax(0,12fr) minmax(0,31fr) minmax(0,57fr)}
 .exCamp.atelier3d .ecPalette{gap:4px}
 .exCamp.atelier3d .ecSwatch b{margin-bottom:4px}
}

.exCamp.atelier3d .atPeak{position:relative;flex:1 0 0;width:100%;min-height:0;align-self:stretch;isolation:isolate;cursor:pointer;touch-action:none;user-select:none}
.exCamp.atelier3d .ecMemory .atPeak{flex:none;height:clamp(86px,28cqh,360px)}
.exCamp.atelier3d .ecBench .atPeak{grid-area:peak}
.exCamp.atelier3d .ecBench,.exCamp.atelier3d .ecBench:has(.ecPalette > :nth-child(4)){grid-template-rows:auto minmax(0,26fr) minmax(0,25fr) minmax(0,49fr);grid-template-areas:"top top" "peak peak" "sample palette" "warp warp";gap:clamp(4px,1.3cqh,12px)}
.exCamp.atelier3d .atPeak .atTrick{position:absolute;right:0;bottom:5%;width:42%;max-width:245px;background:linear-gradient(145deg,#13375bfa,#081532f5);padding:6px 8px;border:1px solid #ffefba;border-radius:16px;min-height:44px;display:flex;flex-direction:column;gap:5px;justify-content:center;align-items:center;box-shadow:inset 0 0 7px #62f7ff60,0 3px 1px #220f2c9c;color:#fff3c8;font-size:clamp(12px,3.6cqw,19px);font-weight:900;white-space:nowrap;touch-action:none;line-height:1.23;transform:none}
.exCamp.atelier3d .atPeak .atTrick.gilt{background:linear-gradient(#fff6ba,#ffbc37);color:#381e27;box-shadow:0 2px 3px #48113a,0 0 18px #fff5c5aa}
.exCamp.atelier3d .atPeak .atTrick.lock{background:linear-gradient(#147367,#083447);color:#fff7cb}
.atTrick i{position:relative;background:#051531;border-radius:10px;width:94%;height:9px;display:block;box-shadow:inset 0 1px 2px #000,0 0 0 1px #fff4}
.atTrick i:before{content:'';position:absolute;left:51%;width:34%;top:0;bottom:0;background:linear-gradient(120deg,#ff9b22,#fff894,#ff9b22);border-radius:6px}
.atTrick i:after{content:'';position:absolute;left:var(--rod,0%);top:50%;height:15px;width:5px;transform:translate(-50%,-50%);background:#fff;border-radius:3px;box-shadow:0 0 0 1px #352300,0 1px 4px #13235b}
.atTrick.lock i{display:none}
.exCamp.atelier3d .atPeak .atPrize{position:absolute;top:8%;left:3%;padding:3px 9px;border-radius:22px;text-shadow:0 2px 3px #20071f;background:#162642d9;color:#ffe483;border:1px solid #ffe1a288;font-size:clamp(12px,3.2cqw,17px);font-weight:900;pointer-events:none}
.exCamp.atelier3d .ecPane{gap:8px}
.exCamp.atelier3d .atCount{left:69%}
.exCamp.atelier3d .ecBench .atPeak .atPrize{top:1%;left:1%}
.exCamp.atelier3d .ecPrompt{min-height:48px}
@container (min-aspect-ratio:1/1) {
 .exCamp.atelier3d .ecMemory{display:grid;grid-template-columns:minmax(0,35fr) minmax(0,65fr);grid-template-rows:auto 1fr;gap:8px 14px;inset:2% 2.5% 3%}
 .exCamp.atelier3d .ecPrompt{justify-content:center;gap:5px;flex-wrap:wrap;padding:6px}
 .exCamp.atelier3d .ecMemory .atPeak{height:auto;grid-column:1;grid-row:2}
 .exCamp.atelier3d .ecPane{grid-column:2;grid-row:1/3;height:100%;justify-content:center}
 .exCamp.atelier3d .ecBench,.exCamp.atelier3d .ecBench:has(.ecPalette > :nth-child(4)){grid-template-areas:"top warp palette" "peak warp palette" "sample warp palette";grid-template-columns:minmax(0,1.36fr) minmax(0,1.80fr) minmax(0,.82fr);grid-template-rows:auto minmax(0,44fr) minmax(0,56fr);gap:7px;inset:1.5% 2% 2%}
 .exCamp.atelier3d .ecWeaveTop{display:flex;flex-wrap:wrap;gap:3px;padding:4px;justify-content:space-evenly}
 .exCamp.atelier3d .atCount{display:none}
 .exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(2)){height:min(100%,320px);grid-template-columns:1fr;grid-template-rows:repeat(2,1fr)}
 .exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(3)){height:min(100%,390px);grid-template-columns:1fr;grid-template-rows:repeat(3,1fr)}
 .exCamp.atelier3d .atPeak .atTrick{font-size:clamp(12px,1.83cqw,18px);width:60%;min-height:40px;bottom:1%}
 .exCamp.atelier3d .atPeak .atPrize{font-size:13px}
}
@container (max-height:460px){
 .exCamp.atelier3d .atPeak .atPrize{display:none}
 .exCamp.atelier3d .ecPrompt{min-height:35px;flex-direction:row}
 .exCamp.atelier3d .ecMode span{display:none}
 .exCamp.atelier3d .ecPane{gap:5px}
 .exCamp.atelier3d .ecSwatch b{display:none}
 .exCamp.atelier3d .ecPalette{gap:4px}
}
@container (max-height:600px) and (max-aspect-ratio:1/1){
 .exCamp.atelier3d .ecMemory .atPeak{height:22cqh}
 .exCamp.atelier3d .atCount{display:none}
}

@media(prefers-reduced-motion:reduce){.exCamp.atelier3d button.atStorm.on:before{transition:none}}


`;
 for(const id of [9,10]){
  const legacy=games[id];
  if(typeof legacy!=='function')continue;
  games[id]=(host,api,s)=>{
   let renderer;
   try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
   catch(_){return legacy(host,api,s)}
   let art;
   const base=legacy(host,{...api,fx(tag){api.fx(tag);art?.award(tag)}},s);
   const root=host.querySelector('.exCamp');
   const clean=()=>{root.classList.remove('atelier3d');renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
   try{art=studio(renderer,root,s,id===10,api)}
   catch(err){console.warn('Atelier 3D',err);clean();return base}
   return {tick(dt){base.tick(dt);art.tick(dt)},destroy(){art.destroy();clean();base.destroy()}};
  };
 }
 function studio(renderer,root,s,loom,api){
  const $=q=>root.querySelector(q),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const style=document.createElement('style');style.textContent=css;
  const canvas=renderer.domElement; canvas.className='at3d';canvas.setAttribute('aria-hidden','true');
  const label=document.createElement('div');label.className='atChain';label.hidden=true;label.setAttribute('role','status');
  root.append(style,canvas,label);root.classList.add('atelier3d');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,4500);
  camera.position.z=1900;
  const sky=new T.HemisphereLight(0xd9f0ff,0xc59cb0,.71);
  const sun=new T.DirectionalLight(0xffefd9,.82);sun.position.set(-4,7,5);
  const rim=new T.DirectionalLight(loom?0xffbe57:0xa7e2ff,.61);rim.position.set(3,4,-2);scene.add(sky,sun,rim);
  let W,H,t=0,playing=0,last=null,rebuild=true,boost=0,clock=0,wave=0,draw=0,seed=1024,stamp=0,live=true;
  const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
  const board=group(scene),world=group(scene),fx=group(scene);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const materials=new Map(),geom=[],textures=[],scratch=[];
  function mat(color,flat=false){
   if(color?.isMaterial)return color;
   const k=String(color)+(flat?'f':'p');
   if(!materials.has(k)) materials.set(k,flat?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:32,specular:0x39322a}));
   return materials.get(k);
  }
  const obj=(p,g,c,x=0,y=0,z=0,w=1,h=1,d=1)=>{const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m};
  function geo(v){geom.push(v);return v}
  const cube=geo(new T.BoxGeometry()),ball=geo(new T.SphereGeometry(1,16,10)),disk=geo(new T.CylinderGeometry(1,1,1,28)),
   gem=geo(new T.OctahedronGeometry()),rock=geo(new T.DodecahedronGeometry(1,0)),spire=geo(new T.CylinderGeometry(.08,1,1,8)),
   ring=geo(new T.TorusGeometry(1,.075,7,32)),plane=geo(new T.PlaneGeometry());
  const box=(p,c,...a)=>obj(p,cube,c,...a),orb=(p,c,...a)=>obj(p,ball,c,...a),rod=(p,c,x,y,z,r,h)=>obj(p,disk,c,x,y,z,r,h,r);
  function relief(points,depth,bevel=1){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   shape.closePath();
   return geo(new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:4}));
  }
  const slab=relief([[-43,-46],[43,-46],[47,-42],[47,40],[40,46],[-40,46],[-47,40],[-47,-42]],5,2.1),
    bolt=relief([[-15,-26],[0,-3],[-16,-3],[1,23],[16,23],[4,5],[17,5]],5,1),
    star=relief(range(16).map(i=>{let r=i%2?.45:1;return [r*cos(i*PI/8),r*sin(i*PI/8)]}),.1,.015),
    heart=relief(range(42).map(i=>{let a=i*TAU/42;return [16*sin(a)**3,13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)]}),4,.7),
    tent=relief([[-24,-16],[0,21],[24,-16]],16,1),
    flame=relief([[-3,-18],[-13,-15],[-19,-4],[-10,10],[-9,0],[3,26],[13,8],[14,13],[19,-1],[13,-14],[6,-18]],4,1.4),
    cloth=relief([[-15,-20],[-14,5],[-21,-1],[-25,12],[-13,20],[0,15],[13,20],[25,12],[21,-1],[14,5],[15,-20]],6,.9);
  // Bake each rigid assembly once. Hundreds of tiny facets and stitches cost one call per assembly.
  const porcelain=new T.MeshPhongMaterial({vertexColors:true,shininess:38,specular:0x35322e});
  // The edge of each carved tablet catches a thin ribbon of skylight.
  const burnish={value:0};
  porcelain.onBeforeCompile=shader=>{
   shader.uniforms.glazeTime=burnish;
   shader.vertexShader='varying vec2 glazeCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n glazeCoord=position.xy;');
   shader.fragmentShader='uniform float glazeTime;varying vec2 glazeCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float g=glazeCoord.x+.49*glazeCoord.y;
    float sheen=pow(.5+.5*cos(g*.047-glazeTime*.96),24.);
    float brass=smoothstep(.27,.64,diffuseColor.r-diffuseColor.b);
    diffuseColor.rgb+=vec3(.21,.241,.31)*brass*sheen;
    float fleck=fract(sin(dot(floor(glazeCoord*1.57),vec2(13.52,18.376)))*6712.2);
    diffuseColor.rgb*=.887+.084*smoothstep(-46.,21.,glazeCoord.y)+.045*fleck;`);
  };
  function bake(p){
   p.updateMatrixWorld(true);
   const inv=new T.Matrix4().copy(p.matrixWorld).invert(),pos=[],norm=[],col=[];
   let v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3();
   p.traverse(piece=>{
    if(!piece.isMesh)return;
    const g=piece.geometry,{position:A,normal:B}=g.attributes,ci=piece.material.color,ix=g.index;
    m.multiplyMatrices(inv,piece.matrixWorld);n.getNormalMatrix(m);
    for(let i=0,size=ix?ix.count:A.count;i<size;i++){
     const j=ix?ix.getX(i):i;
     v.fromBufferAttribute(A,j).applyMatrix4(m);pos.push(v.x,v.y,v.z);
     v.fromBufferAttribute(B,j).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
     col.push(ci.r,ci.g,ci.b);
    }
   });
   p.clear();const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
   scratch.push(g);return obj(p,g,porcelain);
  }
  function texture(size,draw){
   const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
   const tx=new T.CanvasTexture(c);textures.push(tx);return tx;
  }
  const air=texture(96,(g,n)=>{const r=n/2,gl=g.createRadialGradient(r,r,0,r,r,r);gl.addColorStop(0,'#fff');gl.addColorStop(.25,'#ffffff80');gl.addColorStop(.7,'#ffffff16');gl.addColorStop(1,'#fff0');g.fillStyle=gl;g.fillRect(0,0,n,n)});
  function light(p,x,y,z,w,h,c,opacity=.75,shade=false){
   const material=new T.MeshBasicMaterial({map:air,color:c,transparent:true,depthWrite:false,opacity,blending:shade?T.NormalBlending:T.AdditiveBlending});
   scratch.push(material);return obj(p,plane,material,x,y,z,w,h,1);
  }
  const skyTexture=texture(512,(g,n)=>{
   const colors=loom?['#0c1837','#182659','#683c65','#db8250','#2f1331']:['#060d35','#182e79','#ed7195','#874268','#090f22'];
   const gradient=g.createLinearGradient(0,0,0,n);
   [0,.215,.349,.56,1].forEach((s,i)=>gradient.addColorStop(s,colors[i]));g.fillStyle=gradient;g.fillRect(0,0,n,n);
   for(let i=0;i<17000;i++){g.fillStyle=random()>.5?'#ffa67312':'#140b2317';g.fillRect(random()*n,random()*n,loom?1:3,1)}
   if(loom)for(let j=-1;j<21;j++)for(let i=-1;i<21;i++){
    g.save();g.translate(i*28+14*(j%2),j*28);g.rotate(PI/4);
    g.strokeStyle='#ffcd7644';g.strokeRect(-8,-8,16,16);g.fillStyle='#ffb67245';g.fillRect(-3,-3,6,6);g.restore();
   }
  });
  scene.background=skyTexture;
  const noon=window.BOSummer?.sky(scene,camera,loom?10:9);
  if(noon)noon.fraction=loom?.326:.392;
  const honey=0xffbb4d,gold=0xe39a33,cream=0xffe8a7,bronze=0x72321b,wood=0x773222,dark=0x25152d,indigo=0x192655;
  const wisps=[],lights=[],embers=[];

  // Optional mini-challenges share the clock and score of their own 10-minute game.
  // Their state survives pause/restore but changes only on a new board.
  const badge=document.createElement(loom?'div':'button'),call=document.createElement('div');
  call.className='atCall';call.setAttribute('role','status');call.hidden=true;root.append(call);
  if(loom){
   badge.className='atCount';$('.ecWeaveTop').append(badge);
  }else{
   badge.type='button';badge.className='atStorm';badge.textContent='⚡ 번개 도전';
   const row=document.createElement('div'),meter=$('.ecChain');
   row.className='atTools';meter.before(row);row.append(meter,badge);
  }
  const sample=loom?$('.ecMini'):null;
  let callTime=0,sparkPower=0,focus=-1,starTimer=0,starTarget;
  const nameTag=(o,v)=>{if(o.textContent!==v)o.textContent=v};
  function announce(message,duration=1.18){
   nameTag(call,message);call.hidden=false;callTime=duration;
   call.style.top=(loom?(W>H?39:48):H<355?57:28)+'%';
  }
  function golden(b,after=-1){
   const free=[];
   for(let i=0;i<s.filled.length;i++)if(!s.filled[i]&&i!==after)free.push(i);
   if(!free.length){b.cell=after;return}
   const different=free.filter(i=>after<0?s.pattern[i]===s.picked:s.pattern[i]!==s.pattern[after]);
   const set=different.length?different:free;
   b.cell=set[(s.round+3*b.catch+b.moves)%set.length];b.left=7;
  }
  function challenge(){
   const no=loom?s.round:s.turn;
   if(!s.festival||s.festival.board!==no){
    const b=s.festival={board:no,catch:0,cell:-1,moves:0,status:'ready',left:0,total:0};
    if(loom)golden(b);
    else b.total=(s.pairs?s.board.length*.99:s.seq.length*1.14)+2.6;
   }
   return s.festival;
  }
  function ready(b){return b.status==='ready'&&!s.hits&&!s.open.length&&!s.strikes&&!s.replays&&(s.phase==='preview'||s.phase==='play')}
  function activate(){
   const b=challenge();
   if(!ready(b)||root.closest('[inert]'))return;
   b.status='armed';b.left=b.total;sparkPower=.8;
   api.hint('번개 도전! 틀리지 않고 제한 시간 안에 끝내면 별 하나와 25점!');
   bonusTick(0);
  }
  if(!loom)badge.addEventListener('click',activate);
  function result(tag){
   const b=challenge(),won=tag==='win';
   if(!loom){
    if(b.status!=='armed')return;
    if(tag==='bad'){b.status='ended';announce('다음 판에서 다시 도전!',.84)}
    else if(won){
     b.status='won';s.thunderStars=(s.thunderStars||0)+1;
     api.add(25);announce('번개 도전 성공!  ★ +25');sparkPower=1;
    }
    return;
   }
   if(tag==='bad')return;
   if(!won&&tag!=='good')return;
   if(b.catch>=3){api.add(5);sparkPower=.59;return}
   if(b.cell>=0&&s.filled[b.cell]){
    b.catch++;sparkPower=.85;api.add(7);
    if(b.catch===3){
     api.add(12);s.goldStars=(s.goldStars||0)+1;
     announce(won?'금실 완성!  +19':'금실 완성!  남은 칸마다 +5');b.cell=-1;
    }else{
     announce('금빛 매듭 '+b.catch+'/3  +7',.87);
     if(!won)golden(b,b.cell);
    }
   }
  }
  function bonusTick(dt){
   const b=challenge();
   callTime=max(0,callTime-dt);if(!callTime&&!call.hidden)call.hidden=true;
   sparkPower=max(0,sparkPower-dt*1.11);
   if(loom){
    if(s.phase==='work'&&b.catch<3){
     b.left-=dt;
     if(b.left<=0&&s.filled.filter(v=>!v).length>1){b.moves++;golden(b,b.cell)}
     else if(b.left<=0)b.left=7;
    }
    const target=b.catch<3&&s.phase==='work'?b.cell:-1;
    const mark=sample.children[target];
    if(starTarget!==mark){
     starTarget?.classList.remove('atKnot');mark?.classList.add('atKnot');starTarget=mark;
    }
    badge.classList.toggle('gilt',b.catch>=3);
    nameTag(badge,b.catch>=3?'★ 금실  '+(s.goldStars||1)+'  ·  칸마다 +5':'금빛 매듭부터!  '+b.catch+' / 3');
    return;
   }
   if(b.status==='armed'){
    if(s.replays)b.status='ended';
    if(s.phase==='play'){
     b.left=max(0,b.left-dt);
     if(!b.left){b.status='ended';announce('시간 끝! 천천히 이어가자',.85)}
    }
   }
   const on=b.status==='armed',ok=ready(b),late=on&&b.left<2.35;
   badge.disabled=!ok;badge.classList.toggle('on',on);badge.classList.toggle('late',late);badge.classList.toggle('off',!on&&!ok);
   if(on)badge.style.setProperty('--power',String(clamp(b.left/b.total)));
   nameTag(badge,on?(s.phase==='preview'?'도전 준비!':'⚡ '+b.left.toFixed(1)+'초'):ok?'⚡ 번개 도전':'★ 번개별 '+(s.thunderStars||0));
  }


  // A separate layer of luminous cloud banks. The hills stay still while mist and storm branches move.
  const horizon=[],drapes=[],lightningBands=[];
  let sunBurst,knot,rune,portal,flare,ray,arrows;
  const dusk=loom?null:texture(384,(g,n)=>{
   // Several scales of wind-sheared noise break up the cloud silhouette. Sample
   // density again toward the sun for a gold edge and blue-grey thunder heads.
   const field=new Float32Array(n*n),height=new Float32Array(n*n),a=g.createImageData(n,n);
   for(let gap=64,weight=.57;gap>=2;gap/=2,weight*=.58){
    const w=n/gap+1,grid=new Float32Array(w*w);
    for(let i=0;i<grid.length;i++)grid[i]=random()-.5;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     let q=i%gap/gap,r=j%gap/gap;
     q=q*q*(3-2*q);r=r*r*(3-2*r);
     const ix=Math.floor(i/gap)+Math.floor(j/gap)*w;
     field[i+j*n]+=weight*((1-r)*((1-q)*grid[ix]+q*grid[ix+1])+r*((1-q)*grid[ix+w]+q*grid[ix+w+1]));
    }
   }
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,p=j*n+i;
    const x=u-.5,y=v-.459+.034*sin(u*19);
    let vol=.32-x*x*1.29-y*y*3.71+field[p]*.82;
    const peak=exp(-69*(x-.027)*(x-.027)-180*(v-.27)*(v-.27));
    vol+=peak*.14;
    height[p]=clamp(vol*3.45);
   }
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,p=j*n+i,m=height[p],f=field[p];
    const sample=(dx,dy)=>height[clamp(i+dx,0,n-1)+clamp(j+dy,0,n-1)*n];
    const normal=.47*(m-sample(2,-3))+.33*(m-sample(6,-7))+.2*(m-sample(10,-22));
    const lit=clamp(normal*3.5+.65*(1-m)+.6*(.46-v)+.079+.29*f);
    const rim=clamp(normal*5.8+.43*(1-m)-.42);
    a.data[p*4]=48+142*lit+67*rim+52*f;
    a.data[p*4+1]=40+69*lit+85*rim+29*f;
    a.data[p*4+2]=113+36*lit+31*rim+44*f;
    a.data[p*4+3]=255*clamp(m*2.4)*clamp(14*min(u,1-u))*clamp((.765-v)*3.16);
   }
   g.putImageData(a,0,0);
  });
  function stormBank(unit){
   for(const [x,y,z,sz] of [[-.39,.26,-788,.73],[.49,.154,-702,.76],[.34,.36,-751,.57],[-.35,.1,-462,.58]]){
    const haze=new T.MeshBasicMaterial({map:dusk,color:0xbbdeff,transparent:true,depthWrite:false,opacity:noon?.21:z===-462?.42:.94});
    scratch.push(haze);const p=obj(world,plane,haze,x*W,y*H,z,sz*W,min(sz*W,H*.53),1);
    horizon.push({p,x:x*W,y:y*H});
   }
   sunBurst=light(world,-.118*W,.236*H,-454,.61*unit,.35*unit,0xffbd84,.79);
   for(let i=0;i<3;i++){
    const canvas=bolts[i],mat=new T.MeshBasicMaterial({map:canvas,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    scratch.push(mat);const q=obj(world,plane,mat,-W*.114,H*.36,-413,min(W*.93,H*.89),H*.36,1);
    lightningBands.push(q);
   }
  }
  function boltTexture(i){
   return texture(512,(g,n)=>{
    g.lineCap='round';g.lineJoin='round';
    const branches=[];
    function fork(x,y,X,Y,width,count){
     const a=[[x,y]];
     for(let k=1;k<=count;k++){
      const q=k/count,xx=x+(X-x)*q+sin(q*11)*9*(1-q)+(random()-.5)*width*5*(1-q*.7),
      yy=y+(Y-y)*q+(random()-.5)*width*2;
      if(width>4&&k%8===2&&k<count-4)fork(xx,yy,xx+(random()-.5)*250,yy+96,2.15,15);
      a.push([xx,yy]);
     }
     branches.push([a,width])
    }
    fork([390,190,90][i],0,259,n-22,7.4,41);
    for(const [size,c] of [[7.1,'#3126ab8b'],[2.4,'#5aaffecc'],[.61,'#fff']])for(const [path,width] of branches){
     g.beginPath();for(const [x,y] of path)g.lineTo(x,y);
     g.shadowBlur=size>2?19:0;g.shadowColor='#4839ec';g.strokeStyle=c;g.lineWidth=width*size;g.stroke()
    }
   });
  }
  const bolts=loom?[]:range(3).map(boltTexture);
  // Gilded Jacquard borders run continuously along the suspended folds.
  function velvet(){
   const cloth=texture(512,(g,n)=>{
    const grad=g.createLinearGradient(0,0,0,n);['#501c69','#bf2949','#672050','#2a245f','#a9192d'].forEach((c,i)=>grad.addColorStop(i/4,c));
    g.fillStyle=grad;g.fillRect(0,0,n,n);
    for(let x=0;x<n;x+=3){g.fillStyle=x%2?'#e99a6c22':'#21072a26';g.fillRect(x,0,1,n)}
    for(let y=0;y<=n;y+=40)for(let x=0;x<=n;x+=72){
     g.save();g.translate(x+(y%80?36:0),y);g.rotate(PI/4);
     g.strokeStyle='#fec27076';g.lineWidth=2;g.strokeRect(-13,-13,26,26);
     g.fillStyle='#ffc58c66';g.fillRect(-6,-6,12,12);g.restore()
    }
    for(const x of [5,18,461,470,506]){g.fillStyle='#fdd676';g.fillRect(x,0,4,n)}
    g.fillStyle='#20365d';g.fillRect(475,0,31,n);
    for(let y=0;y<n;y+=23){g.save();g.translate(490,y);g.rotate(PI/4);g.fillStyle='#ffcc66';g.fillRect(-7,-7,14,14);g.restore()}
   });
   cloth.wrapT=T.RepeatWrapping;cloth.repeat.y=2;
   const m=new T.MeshPhongMaterial({map:cloth,shininess:15,specular:0x8d5936,side:T.DoubleSide});
   materials.set('velvet',m);return m;
  }
  const damask=loom?velvet():null;
  function canopy(){
   for(const side of [-1,1]){
    const g=new T.PlaneGeometry(1,1,46,26);scratch.push(g);
    const p=obj(world,g,damask,0,0,-187);p.frustumCulled=false;
    drapes.push({side,g});
    const clasp=group(world,W*.458*side,H*.047,-68),u=min(W,H)*.00143;
    clasp.scale.setScalar(u);
    for(let i=0;i<5;i++){
     const b=rod(clasp,i===1||i===3?gold:cream,0,i*4,0,3.45,100);b.rotation.z=PI/2+side*.39
    }
    obj(clasp,gem,honey,-side*30,20,5,20,23,10);obj(clasp,gem,0x15d6cb,-side*30,20,15,13,16,5);
    for(let i=0;i<8;i++)rod(clasp,i%2?cream:gold,-side*30+(i-4)*2,-20,9,1,48+12*sin(i*.47));
    bake(clasp);
   }
  }
  function fold(g,side,z){
   const pos=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<pos.count;i++){
    const x=uv.getX(i),y=uv.getY(i),a=x*TAU*3+.54*sin(5*y+z)+3.87*y,
      amount=abs(y-.56),billow=sin(7*y+2*x+z),k=.104+.66*amount*amount;
    pos.setXYZ(i,side*W*(.56-x*k+.012*billow*amount),H*(y-.5)*1.11,13*cos(a)+4*sin(2*a)+18*x*billow);
   }
   pos.needsUpdate=true;g.computeVertexNormals();
  }
  function scenic(){
   const stage=s.stage||1;
   if(!loom){
    for(const [i,{p,x,y}] of horizon.entries()){
     p.position.x=x+sin(.126*playing+i*2)*W*.06;
     p.position.y=y+.009*H*sin(.39*playing+i*2);
    }
    const cycle=(playing+(s.turn||1)*.08)%4.7,armed=s.festival.status==='armed';
    const power=reduced?.49:clamp(.105+.8*exp(-cycle*2)+sparkPower*.76+(armed?.22:0));
    const which=(Math.floor(playing/4.7)+stage)%3;
    for(const [i,p] of lightningBands.entries()){p.visible=which===i;p.material.opacity=power}
    sunBurst.material.opacity=.34+power*.77;
   }else if(!reduced||stamp===1||!drapes[0].init){
    for(const d of drapes){fold(d.g,d.side,playing*.82);d.init=true}
   }
  }


  // A continuous tapestry lifts from the reed when the final patch is in place.
  // It is woven directly from the current board, never a pre-painted success image.
  let tapestry,curtainGlow,roll,trail,trailShape;
  function presentation(){
   if(loom){
    const cols=Number(root.style.getPropertyValue('--cols'));
    const rows=Number(root.style.getPropertyValue('--rows'));
    const sheet=document.createElement('canvas');sheet.width=cols*128;sheet.height=rows*128;
    const p=sheet.getContext('2d');
    for(let j=0;j<s.pattern.length;j++)p.drawImage(fabric(s.pattern[j]).map.image,j%cols*128,Math.floor(j/cols)*128,128,128);
    const texture=new T.CanvasTexture(sheet);texture.anisotropy=2;
    const material=new T.MeshPhongMaterial({map:texture,side:T.DoubleSide,specular:0x493e21,shininess:23});
    const geometry=new T.PlaneGeometry(1,1,32,22);
    scratch.push(material,texture,geometry);
    tapestry=obj(fx,geometry,material,barrier.x,barrier.y,107);
    tapestry.frustumCulled=false;
    const {x,y,w,h}=barrier;
    curtainGlow=light(fx,x,y,101,w*1.56,h*1.53,0xffca48,.65);
    roll=group(fx,x,y,168);
    rod(roll,gold,0,0,0,5,w+11).rotation.z=PI/2;
    rod(roll,cream,0,1,3,3.2,w+16).rotation.z=PI/2;
    for(let dir of [-1,1])obj(roll,gem,0x32d6cb,dir*(w/2+6),0,1,7,7,7);
    for(let i=0;i<24;i++){
     const a=(i/23-.5)*w,size=5+3*cos(i*PI*.25);
     rod(roll,gold,a,-size,0,1.35,2*size);
     obj(roll,gem,honey,a,-size*2,0,2.35,4.5,2.35);
    }
    bake(roll);
   }else{
    const material=new T.MeshBasicMaterial({color:0x71faff,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    trailShape=new T.PlaneGeometry(1,1,26,1);scratch.push(material,trailShape);
    trail=obj(fx,trailShape,material,0,0,130);trail.frustumCulled=false;
   }
  }
  function present(){
   if(loom){
    const lifted=s.phase==='won'&&!reduced;
    tapestry.visible=curtainGlow.visible=roll.visible=lifted;
    if(!lifted)return;
    const {w,h,x,y}=barrier,completion=clamp((1.45-s.delay)/1.45);
    const open=clamp(completion*2.3),spring=sin(PI*completion),lift=sin(open*PI*.5);
    const a=tapestry.geometry.attributes.position,b=tapestry.geometry.attributes.uv;
    const scale=.982-.043*spring;
    for(let i=0;i<a.count;i++){
     const u=b.getX(i),v=b.getY(i),k=1-v;
     const phase=u*2.35*TAU-v*1.25+playing*5;
     const fold=.28+.72*k;
     const dx=sin(v*PI)*sin(phase*.5)*w*.012*spring;
     const dy=fold*spring*sin(phase)*h*.023;
     const dz=fold*(14*sin(phase)+4*sin(phase*2))*spring+19*sin(k*PI);
     a.setXYZ(i,(u-.5)*w*scale+dx,(.49-k*lift)*h*scale+dy,dz);
    }
    a.needsUpdate=true;tapestry.geometry.computeVertexNormals();
    roll.position.y=y+(.49-lift)*h*scale;roll.scale.x=scale;
    curtainGlow.material.opacity=.75*spring;
    for(const sample of threads)sample.sample.visible=lift<.995;
    fringe.visible=beater.visible=false;
   }else{
    const pair=s.pairs&&s.done.length>=2&&wave>.05,sequence=!s.pairs&&s.phase==='preview'&&s.flash>=1&&starTimer<.55;
    const a=pair?tiles[s.done.at(-2)]:sequence?tiles[s.seq[s.flash-1]]:null;
    const b=pair?tiles[s.done.at(-1)]:sequence?tiles[s.seq[s.flash]]:null;
    trail.visible=!!(a&&b&&!reduced);
    if(!trail.visible)return;
    const p=trailShape.attributes.position,uv=trailShape.attributes.uv,scale=min(a.h,a.w);
    const width=pair?4:2.5,run=pair?clamp((.8-wave)*5):clamp(starTimer*4);
    trail.material.opacity=pair?wave:clamp(.8-1.4*starTimer);
    for(let i=0;i<p.count;i++){
     const v=(uv.getY(i)-.5)*width,u=uv.getX(i)*run;
     const x=(1-u)*a.x+u*b.x,y=(1-u)*a.y+u*b.y+scale*.1;
     p.setXYZ(i,x+v+1.9*sin(u*96),y+v+sin(u*PI)*scale*.31+1.7*sin(42*u+playing*11),0)
    }
    p.needsUpdate=true;
   }
  }
  function ornaments(){
   presentation();
   if(loom){
    knot=group(fx,0,0,48);
    flare=light(knot,0,0,1,156,156,0xf98c14,1);
    const jewel=group(knot,0,0,4);
    obj(jewel,ring,0xb46111,0,0,0,30,30,55);
    obj(jewel,ring,0xffdf75,0,0,3,30,30,30);
    for(let i=0;i<8;i++){
     const a=i*PI*.25;
     obj(jewel,gem,0xf9ad27,35*cos(a),35*sin(a),6,5,10,4).rotation.z=a-PI*.5;
     obj(jewel,gem,0xffefb4,35*cos(a),35*sin(a),9,2,6,2).rotation.z=a-PI*.5;
    }
    bake(jewel);
    rune=group(knot,0,0,10);
    obj(rune,star,0xb95a0e,0,0,0,28,28,6);obj(rune,star,0xffdf65,0,0,4,25,25,6);
    obj(rune,gem,0xfff7db,0,0,8,10,14,8);bake(rune);
    const clockArc=new T.RingGeometry(25,27,72,1,0,TAU);
    scratch.push(clockArc);
    portal=obj(knot,clockArc,mat(0xffffcc,true),0,0,14);portal.rotation.z=PI*.5;
   }else{
    portal=group(fx,0,0,72);const tracer=group(portal);
    obj(tracer,ring,mat(0xffd74a,true),0,0,0,38,38,18);
    obj(tracer,ring,mat(0xfff5c2,true),0,0,2,35,35,8);
    for(let j=0;j<8;j++){
     const a=j*PI*.25;
     obj(tracer,gem,cream,39*cos(a),39*sin(a),3,2,6,3).rotation.z=a-PI*.5;
    }
    flare=light(portal,0,0,2,126,105,0xffd455,.31);
    rune=tracer;
    const l=group(fx,0,0,122);
    arrows=range(16).map((_,i)=>obj(l,star,mat(i<3?0xfff6cd:0xffdc76,true)));
    ray=light(l,0,0,3,50,50,0xffe66a,.9);
    focus=-1;starTimer=0;
   }
  }
  function lightPath(dt){
   const active=s.festival;
   if(loom){
    const a=threads[active.cell];knot.visible=Boolean(a&&s.phase==='work'&&!s.filled[active.cell]&&s.bad!==active.cell&&s.help!==active.cell);
    if(!knot.visible)return;
    const scale=min(a.w,a.h)/100;
    knot.position.x=a.x;knot.position.y=a.y;knot.scale.setScalar(scale);
    rune.rotation.z=playing*.51;
    rune.scale.setScalar(.91+.1*sin(playing*6));flare.material.opacity=.7+.1*sin(playing*6);
    portal.geometry.setDrawRange(0,Math.ceil(72*active.left/7)*6);
    return;
   }
   const id=s.phase==='preview'&&!s.pairs?s.seq[s.flash]:s.phase==='play'?s.pairs?s.open[0]:s.show:-1;
   const a=tiles[id];
   if(id!==focus){starTimer=0;focus=id}
   starTimer+=dt;
   const flying=a&&!reduced&&starTimer<.41&&!s.pairs;
   if(a){
    portal.position.set(a.x,a.y+a.h*.091+min(a.h*.04,5),93);
    portal.scale.setScalar(.925*min(a.w,a.h)/100);
    rune.rotation.z=playing*1.235;flare.material.opacity=.17+.065*sin(playing*6);
   }
   portal.visible=!!(a&&!s.pairs);
   ray.visible=!!flying;
   for(const [i,q] of arrows.entries()){
    q.visible=!!flying;if(!flying)continue;
    const u=clamp(starTimer/.36-i/54),v=1-u;
    const x=-W*.114*v+a.x*u+(a.x>0?-1:1)*min(W,H)*.135*sin(PI*u);
    const y=H*.236*v+(a.y+a.h*.09)*u+sin(PI*u)*min(W,H)*.066;
    q.position.x=x;q.position.y=y;q.rotation.z=playing*3+i*.29;
    q.scale.setScalar((i===0?11:5-i*.268)*clamp((.42-starTimer)*12));
    if(i===0){ray.position.x=x;ray.position.y=y}
   }
  }


  function landscape(){
   seed=75;
   const back=group(world,0,0,-680),unit=min(W,H);
   if(!loom||noon){
    if(!noon){
    const moon=group(back,W*.248,H*.269,-112);orb(moon,0xfff3c2,0,0,0,unit*.067,unit*.067,5);
    light(world,W*.248,H*.269,-766,unit*.59,unit*.59,0xffc774,.91);
    }
    // Split ridges into lit and shaded stone faces. Separate bands sit at different depths.
    for(let layer=0;layer<3;layer++){
     const positions=[],tints=[],tri=(u,v,w,c)=>{
      positions.push(...u,...v,...w);for(let j=0;j<3;j++)tints.push(c.r,c.g,c.b);
     };
     const levels=11,count=106,band=[],top= [0xb88caa,0x79577d,0x453868][layer],
       side= [0x74668d,0x3d2e60,0x141f41][layer],ridge= [0xffd992,0xf9aa69,0xf99993][layer];
     for(let i=0;i<=count;i++){
      const x=i/count-.5,a=x*1.13,
       amp=layer===1?(loom?.075:.168):.068,
       peak=(layer===1?-.137:.28+layer*.2),
       silhouette=.113-.072*layer+amp*max(0,1-abs(a-peak)*4.55)+.023*cos(i*.35+layer)+.018*sin(i*.73+layer*4)+(random()-.5)*.034;
      const row=[];
      for(let j=0;j<=levels;j++){
       const u=j/levels,xv=(a+u*.45*(a-peak)+.012*sin(i*.49+j*.77)+(j>0?random()*.008:0))*W,
         yv=(silhouette*(1-u)-.59*u+(j===0?0:random()*.044))*H,
         zv=sin(i*.83+u*3)*10+random()*8+120*u-651+layer*172;
       row.push([xv,yv,zv]);
      }
      band.push(row);
     }
     for(let i=0;i<count;i++)for(let j=0;j<levels;j++){
      const a=band[i][j],b=band[i+1][j],c=band[i][j+1],d=band[i+1][j+1],
       k=.52+(b[2]-a[2])*.04+(a[1]-b[1])/max(1,W)*3.9;
      const base=new T.Color(side).lerp(new T.Color(top),clamp(k)).lerp(new T.Color(ridge),(k>.68?.63:.035)*exp(-.51*j))
       .lerp(new T.Color(0x191844),j*.074);
      tri(a,b,c,base);tri(d,b,c,base.clone().multiplyScalar(.87+random()*.21));
     }
     const shape=new T.BufferGeometry();scratch.push(shape);
     shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));shape.setAttribute('color',new T.Float32BufferAttribute(tints,3));
     const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});scratch.push(m);obj(world,shape,m);
    }
    if(!loom)stormBank(unit);
    light(world,-W*.13,H*.222,-489,unit*.75,unit*.25,0xff936f,.51);
    light(world,W*.23,H*.087,-482,unit*1.14,unit*.12,0xfbb083,.37);
    for(let i=0;i<10;i++){
     const h=group(back,(i/9-.5)*W,-H*(.24+random()*.19),542);
     const u=unit*(.001+random()*.0015);h.scale.setScalar(u);h.rotation.y=-.35;
     obj(h,tent,i%3?0xc5562b:0xe09938,0,0,0,1,1,1.8);obj(h,tent,0xffdc80,0,-6,30,.46,.52,.2);
    }
   }if(loom){
    canopy();
   }
   for(let side of [-1,1]){
    const x=W*.45*side,y=H*(loom?.252:.212);const p=group(back,x,y,374),u=unit*.0019;p.scale.setScalar(u);
    rod(p,gold,0,160,0,1.55,300);rod(p,bronze,0,-1,0,19,28);rod(p,honey,0,0,0,18,25);
    obj(p,spire,gold,0,27,0,25,31,25);
    rod(p,gold,0,-16,0,23,5);obj(p,gem,honey,0,-27,0,8,12,8);
    for(let i=0;i<6;i++)rod(p,bronze,19*cos(i*TAU/6),1,19*sin(i*TAU/6),1.6,33);
    lights.push(light(world,x,y,-270,unit*.34,unit*.34,0xffad43,.87));
   }
   bake(back);
   for(let i=0;i<29;i++){
    const q=obj(fx,star,mat(i%3?0xffce78:0xfff8d8,true),0,0,128);q.visible=false;embers.push(q)
   }
   for(let i=0;i<38;i++){
    const q=obj(world,star,mat(i%4?0xffe2a6:0xffffff,true),random()*W-W/2,random()*H-H/2,-151);
    q.userData={base:q.position.x,r:.67+random()*2,sp:4+random()*8};wisps.push(q);
   }
  }
  // Tiny worlds inset behind each memory token. Keep the silhouettes distinct at 90 CSS pixels.
  function enamel(cap,id){
   const shades=[0x236274,0x272261,0x145383,0x851f53,0x501e51,0x117873,0x191a58,0x423469,0x20566c,0x284279];
   const stone=shades[id],warm=id===3||id===4||id===7;
   obj(cap,slab,bronze,0,8,7,.857,.707,.7);
   obj(cap,slab,cream,0,8,8,.829,.677,.71);
   obj(cap,slab,stone,0,8,9,.789,.647,.72);
   for(const dx of [-1,1]){
    for(let k=0;k<5;k++){
     const angle=(.4+k*.17)*dx;
     obj(cap,gem,k%2?0x82eceb:honey,dx*(26+k*1.4),-4+k*4.8,13,1.1,3.1,1).rotation.z=angle;
    }
    for(const a of [0,1])obj(cap,star,cream,dx*(28+a),20+8*a,13,2.5-a,3-a,1);
    for(let j=0;j<3;j++){
     const r=10+5*cos(j*1.6+id);
     obj(cap,spire,warm?0xa44236:0x0f2a4b,dx*(15+j*7),-11+r*.18,14.5,7,r,1).rotation.y=PI*.25
    }
   }
   for(let j=0;j<13;j++){
    const a=j*PI/12;
    orb(cap,j%2?cream:gold,26*cos(a),9+24*sin(a),16,1,.88,.46)
   }
   for(let j=0;j<2;j++)obj(cap,ring,j?bronze:honey,0,9,14.5,24-1.8*j,24-1.8*j,3);
   obj(cap,gem,cream,0,34,16,3.1,4.8,1.5);
   obj(cap,gem,0x1be2c6,0,34,17,1.78,2.72,.89);
   for(let k=0;k<9;k++){
    const px=(k-4)*7.5;
    obj(cap,gem,k%2?honey:cream,px,-22+1.5*cos(k*.73),13,3.9,1.5,1)
   }
  }
  function motif(p,id){
   const blue=0x1067ad,white=0xfff8da,red=0xe4452d;
   if(id===0){
    obj(p,tent,red,0,0,-10,1,1,1.3);obj(p,tent,0x501933,0,-6,14,.46,.56,.12);rod(p,gold,0,20,-4,1.8,14);
    for(const x of [-1,1])box(p,cream,x*13,2,13,2.8,41,1).rotation.z=x*.58;
   }else if(id===1){obj(p,bolt,0xa74c05,1,-1,0);obj(p,bolt,0xffc41d,-1,1,7.15);obj(p,star,white,15,17,16,5,5,5)}
   else if(id===2){
    for(const [x,y,z,r] of [[-14,0,2,10],[2,6,0,15],[16,1,6,10],[1,-2,7,11]])orb(p,0xb7e1fa,x,y,z,r,r,r);
    for(const i of [-1,0,1])obj(p,gem,blue,i*11,-18,6,3,6,4)
   }else if(id===3){
    p.rotation.z=.45;obj(p,spire,honey,8,3,0,16,26,16).rotation.z=PI/2;
    let e=rod(p,bronze,22,3,0,16,2);e.rotation.z=PI/2;
    e=obj(p,ring,cream,23,3,0,16,16,16);e.rotation.y=PI/2;
    rod(p,gold,-15,3,0,4,24).rotation.z=PI/2;obj(p,ring,gold,-6,-7,0,9,9,18);
    rod(p,red,1,3,0,8,5).rotation.z=PI/2;
   }else if(id===4){obj(p,flame,red);obj(p,flame,0xffb123,1,-5,6,.6,.65,.7);obj(p,flame,white,0,-10,10,.29,.38,.5)}
   else if(id===5){obj(p,cloth,white);box(p,blue,0,-12,8,31,4,1);box(p,blue,0,3,8,4,26,1);obj(p,gem,honey,0,3,11,5,6,3)}
   else if(id===6){
    orb(p,honey,-2,0,-5,21,21,4);orb(p,indigo,2,1,-1,17,17,4);
    for(let x of [-8,0,8])obj(p,star,cream,x,x===0?5:-4,5,4.5,4.5,6)
   }else if(id===7){obj(p,heart,red,0,1,0,1.45,1.36,1);orb(p,0xffb191,-12,11,5,4,3,2)}
   else if(id===8){box(p,cream,0,-5,0,35,30,21);obj(p,tent,red,0,15,-10,1,.54,1.5);box(p,wood,-5,-11,11,10,19,4);box(p,blue,8,-3,11,8,8,4)}
   else{orb(p,blue,0,0,0,26,17,8);obj(p,gem,blue,-13,-13,0,6,12,6).rotation.z=-.5;for(let i of [-1,0,1])orb(p,white,i*10,1,9,3,3,2)}
   if(id===0){
    rod(p,wood,0,19,-1,.7,11);box(p,0x39ece1,6,22,0,12,5,2);
    for(const s of [-1,1]){
     box(p,honey,s*15,-2,16,2,36,2).rotation.z=s*.56;
     obj(p,gem,honey,s*12,-9,18,2,3,1);
    }
   }else if(id===4){
    for(let i=0;i<10;i++){
     const u=i/9;
     obj(p,gem,i%2?white:honey,19*cos(PI*u),-12+sin(PI*u)*30,3,1,2.3,1)
    }
   }else if(id===5){
    for(let k=-2;k<=2;k++)obj(p,gem,gold,k*5,-6,9,1.6,2,1);
    for(const s of [-1,1])box(p,honey,s*9,16,10,11,3,1).rotation.z=s*.54;
   }
  }
  const silk=[];
  function fabric(index){
   if(silk[index])return silk[index];
   const tx=texture(192,(g,n)=>{
    const base=['#085da8','#e22b47','#8b34a4','#f7d083','#2a2044','#ffbd49','#b42032'][index];
    g.fillStyle=base;g.fillRect(0,0,n,n);
    const grad=g.createLinearGradient(0,0,70,n);grad.addColorStop(0,'#fff9bc58');grad.addColorStop(.52,'#fff2c500');grad.addColorStop(1,'#19082a75');
    g.fillStyle=grad;g.fillRect(0,0,n,n);
    if(index===4){
     for(let i=4;i<192;i+=16){
      g.fillStyle='#ce865452';g.fillRect(i,0,6,n);g.fillStyle='#f4bf8364';g.fillRect(i+1,0,2,n);
     }
    }else{

     for(let i=0;i<n;i+=12)for(let j=0;j<n;j+=12){
      const horizontal=Math.floor((i+j)/12)%2===0;
      g.save();g.translate(i+6,j+6);if(horizontal)g.rotate(PI*.5);
      const spun=g.createLinearGradient(-5,-6,6,6);
      spun.addColorStop(0,'#170a2b72');spun.addColorStop(.34,'#fffaca16');
      spun.addColorStop(.55,'#ffffee45');spun.addColorStop(1,'#320b286d');
      g.fillStyle=spun;g.fillRect(-6,-6,12,12);g.strokeStyle='#fff6c938';g.lineWidth=1;
      for(let j=-5;j<=6;j+=3){g.beginPath();g.moveTo(j,-6);g.bezierCurveTo(j-1,-3,j+1,3,j,6);g.stroke()}
      g.restore();
     }
     if(index<4){
      g.strokeStyle='#ffe59b';g.fillStyle='#fff4ada6';g.lineWidth=2;
      g.save();g.translate(96,96);g.rotate(PI*.25);
      g.fillStyle='#13082a49';g.fillRect(-57,-57,114,114);g.strokeRect(-59,-59,118,118);
      g.strokeStyle='#fffbd381';g.strokeRect(-55,-55,110,110);
      g.fillStyle='#ffe4a0';
      for(let i=0;i<4;i++){
       g.rotate(PI*.5);
       g.beginPath();g.moveTo(0,68);g.lineTo(-11,91);g.lineTo(0,109);g.lineTo(11,91);g.closePath();g.fill();
       g.fillStyle=base;g.fillRect(-3,87,6,6);g.fillStyle='#ffe4a0';
       for(const a of [-1,1]){
        g.beginPath();g.moveTo(a*10,71);g.quadraticCurveTo(a*25,82,a*31,67);g.quadraticCurveTo(a*22,65,a*10,71);g.fill();
       }
      }
      g.restore();
     }

    }
    g.strokeStyle=index===5?'#ffffcd':'#ffe4b5af';g.lineWidth=index===5?12:2;g.setLineDash(index===5?[]:[5,4]);
    g.strokeRect(9,9,174,174);
     if(index<4){
      // Metallic running stitches and a ring of acanthus leaves around each central mark.
      g.save();g.translate(96,96);g.shadowBlur=2;g.shadowColor='#341b39';
      const stitch=g.createLinearGradient(-70,-68,70,68);
      for(const [at,hue] of [[0,'#ffedac'],[.26,'#c48029'],[.49,'#fff4b8'],[.69,'#f7ae41'],[1,'#ffefb1']])stitch.addColorStop(at,hue);
      g.fillStyle=stitch;g.strokeStyle=stitch;g.lineWidth=2.1;
      for(let j=0;j<4;j++){
       g.rotate(PI/2);
       for(const k of [-1,1]){
        g.beginPath();g.moveTo(0,54);g.quadraticCurveTo(k*16,66,k*42,39);g.stroke();
        for(let q=0;q<4;q++){
         const x=k*(10+q*9),y=53-q*q*1.49;
         g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+k*7,y+2,x+k*10,y-10);g.quadraticCurveTo(x-k*2,y-7,x,y);g.fill();
        }
       }
       g.beginPath();g.arc(0,62,4.4,0,TAU);g.fill()
      }
      g.restore()
     }
    g.setLineDash([]);
    g.textAlign='center';g.textBaseline='middle';g.shadowColor='#2b0e2999';g.shadowBlur=6;g.shadowOffsetY=4;
    g.fillStyle=[3,5].includes(index)?'#4c2431':index===4?'#fff1c590':'#fffcdc';g.font='900 87px Arial,sans-serif';
    g.fillText([...marks,'·','?','×'][index],96,99);
   });
   const material=new T.MeshPhongMaterial({map:tx,shininess:28,specular:0x453850});
   materials.set('silk'+index,material);silk[index]=material;return material;
  }
  function bounds(b){
   const a=b.getBoundingClientRect(),x=a.left-rootBox.left+a.width*.5-W*.5,y=H*.5-a.top+rootBox.top-a.height*.5;
   return {x,y,w:a.width,h:a.height};
  }
  let rootBox,tiles=[],threads=[],spools=[],carriage,shuttle,wires,pointer=null,barrier,track=-1,fringe,beater;
  function makeTablets(){
   const r=bounds($('.ecTiles')),shelf=group(board,r.x,r.y,-54);
   obj(shelf,slab,0x0b2d52,0,0,0,(r.w+20)/96,(r.h+15)/96,1);
   obj(shelf,slab,0xc8974c,0,0,6,(r.w+17)/96,(r.h+12)/96,1);
   obj(shelf,slab,0x193154,0,0,11,(r.w+10)/96,(r.h+7)/96,1);
   bake(shelf);
   tiles=[...$('.ecTiles').children].map((btn,i)=>{
    const {x,y,w,h}=bounds(btn),unit=min(w,h)/100,p=group(board,x,y),card=group(p),cap=group(card),rear=group(card);
    p.scale.set(w/100,h/100,unit);rear.rotation.y=PI;
    const tint=[0x5b3351,0x27426f,0x185269,0x68315b,0x783732,0x1f5260,0x372e63,0x753553,0x674037,0x224667][s.board[i]];
    obj(cap,slab,0x562c19,0,0,-6,.994,.994,1.7);
    obj(cap,slab,honey,0,0,1,.992,.994,.65);
    obj(cap,slab,tint,0,0,4,.931,.935,.42);
    enamel(cap,s.board[i]);
    for(let x of [-1,1])for(let y of [-1,1]){
     obj(cap,gem,cream,x*40,y*38,8,4,4,3);obj(cap,gem,honey,x*40,y*38,9,2,2,2);
    }
    for(let x of [-1,1]){
     box(cap,gold,x*34,-34,8,4,1,1);
     for(let k=-2;k<3;k++){
      obj(cap,gem,cream,x*42,k*11+7,9,1.35,3.78,1);
      obj(cap,gem,cream,k*11,x*32+7,11,3.24,1.19,1);
     }
    }
    obj(rear,slab,gold,0,0,5,.98,.978,.52);
    obj(rear,slab,0x1c305d,0,0,7,.91,.91,.52);
    for(const a of [0,PI*.25])box(rear,gold,0,0,10,46,46,1).rotation.z=a;
    for(let k=0;k<8;k++){const a=k*PI/4;obj(rear,gem,cream,37*cos(a),37*sin(a),10,3,5,3).rotation.z=a+PI*.5}
    obj(rear,star,indigo,0,0,11,30,30,9);obj(rear,star,cream,0,0,12,24,24,9);obj(rear,gem,0x10bfc3,0,0,14,9,12,6);
    bake(card);
    const icon=group(card,0,9,25);
    icon.scale.set(unit*100/w,unit*100/h,1);motif(icon,s.board[i]);bake(icon);
    const glow=light(p,0,0,-22,185,185,0xffc236,1);
    const shadow=light(card,0,5,13,72,40,0x32182c,.65,true);
    const neon=group(card);obj(neon,slab,0xffed81,0,0,-4,1.052,1.046,.32);
    for(const a of [-1,1]){
     for(const b of [-1,1])obj(neon,star,cream,a*42,b*40,13,6,6,14);
    }
    const border=bake(neon);
    const done=group(card,34,30,18);orb(done,0x08776b,0,0,0,11,11,3);
    box(done,cream,-4,-1,4,3,7,2).rotation.z=.7;box(done,cream,2,1,4,3,13,2).rotation.z=-.64;
    bake(done);
    btn.style.setProperty('transition','none');
    return {x,y,w,h,p,card,icon,glow,shadow,neon,border,done,btn,a:btn.classList.contains('ecBack')?PI:0,lift:0};
   });
  }
  function showTablets(dt){
   for(let i=0;i<tiles.length;i++){
    const a=tiles[i],cl=a.btn.classList,down=cl.contains('ecBack'),bad=cl.contains('ecWrong'),
     success=cl.contains('ecDone'),bright=cl.contains('ecLit')||success||bad,active=cl.contains('ecLit');
    const to=down?PI:0;
    a.a+=clamp(to-a.a,-dt*12,dt*12);
    a.lift+=((active?1:0)-a.lift)*(1-exp(-dt*15));if(reduced){a.a=to;a.lift=+active}
    const angle=a.a,up=a.lift,turn=sin(angle),pulse=reduced?0:sin(t*6);
    a.p.position.y=a.y+up*min(a.h*.04,5);
    a.p.position.x=a.x+(bad&&!reduced?sin(t*46)*3:0);
    a.p.position.z=up*23+turn*a.w*.54;
    a.card.rotation.x=-.16+.16*up;
    a.card.rotation.y=angle;
    a.card.rotation.z=!reduced&&active?.026*sin(t*5):0;
    a.card.scale.setScalar(.918+.105*up-.105*turn);
    a.icon.rotation.y=playing?.27*sin(t*1.45+i)+up*.14:0;
    a.icon.rotation.x=-.1+.06*cos(playing+i);
    a.icon.position.z=25+up*12;
    a.icon.position.y=9+(reduced?0:up*(1.5+pulse*1.4));
    a.icon.scale.x=min(a.w,a.h)/a.w*(1+up*.12);
    a.icon.scale.y=min(a.w,a.h)/a.h*(1+up*.12);
    a.shadow.visible=angle<1.3;
    a.neon.visible=active||bad;
    a.border.material=mat(bad?0xff5131:0xfff58c,true);
    a.done.visible=success;
    a.glow.visible=bright;
    a.glow.material.color.set(bad?0xef2513:success?0x1addb9:0xffc42d);
    a.glow.material.opacity=success?.77:1.5+.3*pulse;
    const caption=a.btn.lastElementChild;
    if(caption?.tagName==='SPAN'){
     const opacity=angle>.9?'0':'1',size=min(19,max(10,min(a.w*.168,a.h*.134)))+'px';
     if(caption.style.opacity!==opacity)caption.style.opacity=opacity;
     if(caption.style.fontSize!==size)caption.style.fontSize=size;
    }
   }
  }
  function makeLoom(){
   const r=bounds($('.ecWork')),u=clamp(min(r.w,r.h)*.044,7,15),frame=group(board,r.x,r.y,-20);
   box(frame,dark,0,0,-11,r.w+14,r.h+7,19);
   for(let i=3;i<r.w;i+=6)rod(frame,0x9b6331,i-r.w/2,0,3,.77,r.h+12);
   for(let side of [-1,1]){
    const x=side*(r.w/2+u*.55),y=side*(r.h/2+u*.7);
    rod(frame,bronze,x,0,11,u*.52,r.h+u*2);
    rod(frame,gold,x,0,12,u*.34,r.h+u*2);
    rod(frame,wood,x,0,14,u*.23,r.h+u*2);
    rod(frame,wood,0,y,14,u*.75,r.w+u*2.5).rotation.z=PI/2;
    rod(frame,gold,0,y,17,u*.54,r.w+u*2.7).rotation.z=PI/2;
    rod(frame,0x8b3919,0,y,19,u*.42,r.w+u*2.14).rotation.z=PI/2;
    for(let j=0;j<14;j++)rod(frame,0xeeb36b,(j-6.5)*r.w/14,y,15,u*.78,2).rotation.z=PI/2;
    for(let sign of [-1,1]){
     const j=sign*(r.w/2+u*.43);
     rod(frame,honey,j,y,15,u*.93,u*.93).rotation.z=PI/2;
     obj(frame,gem,0x28c3b5,j,y,24,u*.53,u*.74,u*.45);
    }
   }
   for(let i=0;i<19;i++){
    const x=(i-9)*r.w/19,y=r.h*.5+u*.71;
    for(let sign of [-1,1])obj(frame,gem,i%2?0xe2a84b:0x3fd4c3,x,y*sign,28,3.9,3.8,2.7);
   }
   bake(frame);
   fringe=group(board,r.x,r.y-r.h*.5,19);
   for(let i=0;i<33;i++){
    const a=(i/32-.5)*r.w*.96,h=u*(.87+.22*cos(i*PI/4));
    rod(fringe,i%2?cream:gold,a,-h*.5,0,u*.083,h);
    obj(fringe,gem,cream,a,-h,0,u*.15,u*.26,u*.15);
   }
   bake(fringe);
   beater=group(board,r.x,r.y,41);
   rod(beater,wood,0,0,0,u*.38,r.w+u).rotation.z=PI/2;
   rod(beater,honey,0,0,2,u*.24,r.w+u).rotation.z=PI/2;
   for(let i=0;i<2;i++){
    const x=(i-.5)*r.w;
    rod(beater,gold,x,0,0,u*.64,u*1.34).rotation.z=PI/2;
    obj(beater,gem,0x30daac,x,0,u*.56,u*.46,u*.49,u*.33);
   }
   bake(beater);
   // One subdivided patch per swatch, rolled into place from alternate directions.
   const swatch=new T.PlaneGeometry(1,1,12,12);scratch.push(swatch);
   const pos=swatch.attributes.position;
   for(let j=0;j<pos.count;j++)pos.setZ(j,.059*cos(pos.getX(j)*PI)*cos(pos.getY(j)*PI)+.004*sin(pos.getY(j)*PI*10));
   swatch.computeVertexNormals();
   threads=[...$('.ecWork').children].map((b,i)=>{
    const {x,y,w,h}=bounds(b),shade=obj(board,plane,fabric(4),x,y,-3,w*.98,h*.98,1);
    const sample=obj(board,swatch,fabric(s.pattern[i]),x,y,0,w*.99,h*.99,w);
    return {x,y,w,h,shade,sample,filled:s.filled[i],progress:1};
   });
   spools=[...$('.ecPalette').children].map((b,i)=>{
    const {x,y,w,h}=bounds(b);const flat=group(board,x,y,-37),p=group(board,x,y+8,0);
    const scale=min(w*.0086,(h-21)*.0089);
    obj(flat,slab,0xaa653b,0,0,-12,w*.00996,h*.0102,.8);
    obj(flat,slab,0x122c4c,0,0,-8,w*.0095,h*.0097,.8);bake(flat);
    const yarn=group(p),c=colors[i];
    rod(yarn,c,0,0,0,31,64);
    for(let y=-30;y<=30;y+=4){
     const ring=rod(yarn,y%3===0?c:new T.Color(c).multiplyScalar(.77).getHex(),0,y,0,32+sin(y)*.42,2.7);
     ring.rotation.z=.044*cos(y*.1);
    }
    for(let side of [-1,1]){
     rod(yarn,0x4d241c,0,side*33,0,37,7);
     rod(yarn,gold,0,side*36,0,39,4);
     rod(yarn,cream,0,side*39,0,35,2.3);
     rod(yarn,wood,0,side*42,0,21,5);
     rod(yarn,bronze,0,side*45,0,12,1);
    }
    bake(yarn);
    const seal=group(p,0,0,33);orb(seal,cream,0,0,0,17,17,3);orb(seal,0x422033,0,0,2,14,14,3);
    if(i===0)obj(seal,ring,cream,0,0,6,8,8,15);
    if(i===1)obj(seal,tent,cream,0,0,5,.39,.4,.1);
    if(i===2)obj(seal,gem,cream,0,0,5,9,10,4);
    if(i===3)for(const a of [0,PI/2])box(seal,cream,0,0,6,5,18,1).rotation.z=a;
    bake(seal);
    const rim=group(board,x,y,-43);obj(rim,slab,cream,0,0,-5,w*.0106,h*.0107,.5);
    const glow=light(board,x,y,-29,w*1.5,h*1.7,c,1);
    return {p,x,y,w,h,yarn,scale,rim,glow};
   });
   carriage=group(board,0,0,90);shuttle=group(carriage);
   obj(shuttle,gem,gold,0,0,0,29,9,8);orb(shuttle,wood,0,0,7,15,6,5);orb(shuttle,cream,0,0,10,9,4,3);bake(shuttle);
   carriage.visible=false;
   const g=new T.BufferGeometry().setFromPoints(range(25).map(()=>new T.Vector3()));
   scratch.push(g);
   const m=new T.LineBasicMaterial({color:cream,linewidth:2});scratch.push(m);wires=new T.Line(g,m);wires.frustumCulled=false;board.add(wires);
   for(const i of [0,1,2,3,4,5,6])fabric(i);
   barrier=r;track=-1;
  }
  function showLoom(dt){
   const pulse=reduced?0:sin(t*6);
   const waving=s.phase==='won'&&!reduced;
   const lift=waving?sin(clamp(1-s.delay/1.45)*PI):0;
   fringe.visible=waving;
   fringe.position.y=barrier.y-barrier.h*.5+lift*min(barrier.h*.083,17);
   beater.visible=waving;
   beater.position.y=barrier.y+barrier.h*(.5-clamp((1.45-s.delay)*2.24));
   for(let i=0;i<threads.length;i++){
    const a=threads[i],ok=s.filled[i],highlight=s.help===i,bad=s.bad===i;
    if(ok&&!a.filled){a.progress=reduced?1:0;track=i}
    a.filled=ok;
    a.shade.material=fabric(bad?6:highlight?5:4);
    a.shade.scale.set(a.w*.98,a.h*.98,1);
    a.shade.position.z=highlight?3+2*pulse:-3;
    a.sample.visible=ok;
    if(ok){
     a.progress=min(1,a.progress+dt*3.8);
     const dir=(Math.floor(i/(barrier.w/a.w+.001))%2)?-1:1;
     a.sample.scale.x=a.w*.99*a.progress;
     a.sample.position.x=a.x+dir*a.w*.5*(a.progress-1);
     const wave=playing*6+(a.x-barrier.x)/barrier.w*TAU+(a.y-barrier.y)*.007;
     a.sample.position.z=sin(a.progress*PI)*6+lift*(12+7*sin(wave));
     a.sample.position.y=a.y+lift*(min(barrier.h*.083,17)*(1-(a.y-barrier.y)/barrier.h-.5)+sin(wave)*1.1);
     a.sample.rotation.y=lift*cos(wave)*.163;
     a.sample.scale.y=a.h*(.99-lift*.058);
     if(track===i&&a.progress<1){
      carriage.position.set(a.x+dir*(a.progress-.5)*a.w,a.y,90);carriage.scale.setScalar(min(1,a.w/65));carriage.rotation.z=sin(a.progress*PI)*.13;
     }
    }
   }
   const moving=track>=0&&threads[track].progress<1;
   carriage.visible=moving;
   for(let i=0;i<spools.length;i++){
    const a=spools[i],on=s.picked===i;a.glow.visible=on;a.rim.visible=on;
    a.p.rotation.set(.29,on?.1*sin(playing*2):0,on?-.26:.18);a.p.scale.setScalar(a.scale*(on?1.04+.014*pulse:.92));
    a.yarn.rotation.y+=reduced?0:(on?(moving?dt*9:dt*.4):0);
    a.p.position.y=a.y+8+(on?pulse*1.2:0);
   }
   wires.visible=!!pointer||moving;
   if(wires.visible){
    const a=spools[s.picked],b=pointer||carriage.position,attr=wires.geometry.attributes.position;
    wires.material.color.set(colors[s.picked]).lerp(new T.Color(0xfff4d2),.53);
    for(let i=0;i<25;i++){const u=i/24;attr.setXYZ(i,a.x*(1-u)+b.x*u,a.y*(1-u)+b.y*u-sin(PI*u)*25,86)}
    attr.needsUpdate=true;
   }
  }
  // The upper stage is built in the same 3D scene as the tiles. The child and
  // the physical props share the puzzle's ten-minute clock and reward budget.
  const dais=document.createElement('div');dais.className='atPeak';
  dais.innerHTML='<span class="atPrize"></span><button type="button" class="atTrick"><span></span><i aria-hidden="true"></i></button>';
  (loom?$('.ecWeaveTop'):$('.ecPrompt')).after(dais);
  const trigger=dais.lastChild,sign=trigger.firstChild,prize=dais.firstChild;
  const crew=['choeon','hyu','onwoo'],hero=window.BO3D.models.trioKid(crew[s.kid]||crew[0],{lite:false});
  const body=hero.group,parts=hero.parts,bodyHeight=hero.size.height;
  for(const p of Object.values(parts.props))p.visible=false;
  const actor=group(scene,0,0,48);actor.add(body);
  const faces=body.getObjectByName('trio-face'),heroMats=new Set(),heroGeo=new Set();
  body.traverse(o=>{if(o.isMesh){heroGeo.add(o.geometry);[o.material].flat().forEach(m=>heroMats.add(m))}});
  const yarnM=new T.MeshPhongMaterial({color:cream,shininess:38});
  const flameM=new T.MeshBasicMaterial({color:0xffec8a});
  let stageView,charge=false,held=-1,started=0,gauge=.02,pulse=0,leap=0,catchTime=0,
      pinch=0,slip=0,locked=0,flight=0,lastMood='',used=false,latch=false,spin=0;
  const challengeKey=()=>loom?s.round:s.turn;
  function quest(){
   if(!s.peak||s.peak.round!==challengeKey()){
    s.peak={round:challengeKey(),won:false,extra:false};charge=false;held=-1;used=false;locked=0;catchTime=0;
   }
   return s.peak;
  }
  function canTry(){return !root.closest('[inert]')&&s.phase!=='won'&&!quest().won&&locked<=0}
  const inBand=()=>gauge>=.51&&gauge<=.85;
  function attempt(){
   if(!canTry())return;
   const q=quest();
   charge=false;held=-1;used=false;latch=false;
   if(!loom)leap=.72;
   if(inBand()){
    q.won=true;q.extra=true;catchTime=.93;pulse=1.02;sparkPower=.92;
    api.fx('good');api.hint(loom?'금실을 감았어! 다음 칸을 맞히면 10점 더!':'별을 잡았어! 다음 정답은 10점 더!');
   }else{
    locked=.64;slip=.45;
    api.hint(loom?'금빛 칸에서 손을 떼어 봐. 다시 할 수 있어!':'별이 반짝일 때 뛰어 봐. 다시 할 수 있어!');
   }
  }
  function prepare(){
   if(!canTry())return;
   charge=true;started=t;gauge=.015;
  }
  function control(){
   if(!loom||reduced){attempt();return}
   if(charge)attempt();else prepare();
  }
  dais.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||!canTry()||!loom||reduced)return;
   e.preventDefault();held=e.pointerId;dais.setPointerCapture(e.pointerId);used=true;
   if(charge)latch=true;else prepare()
  });
  dais.addEventListener('pointerup',e=>{
   if(held!==e.pointerId)return;
   held=-1;
   if(latch||t-started>=.21)attempt();
  });
  dais.addEventListener('pointercancel',()=>{charge=false;held=-1;used=latch=false});
  dais.addEventListener('click',e=>{
   if(e.detail>0&&loom&&!reduced)return;
   control()
  });
  // Direct control of the hero. Tap twice or hold, sweep and release.
  // A weave must still go through the board's validation, including colour.
  const fly=document.createElement('button');fly.className='atFly';fly.type='button';dais.append(fly);
  const jumpSpan=1.22;
  let stunt=null,grip=null,beacon=(!loom&&s.flyBeacon?.key===challengeKey()&&Number.isFinite(s.flyBeacon.left)&&s.flyBeacon.left>0)?s.flyBeacon:null,highlight=null,skipClick=false;
  const sweet=()=>stunt&&!stunt.hit&&stunt.u>=.20&&stunt.u<=.64;
  function beginFly(){
   if(root.closest('[inert]')||s.phase==='won'||grip)return;
   if(stunt){
    if(!sweet())return;
    stunt.hit=true;stunt.at=stunt.u;api.fx('good');sparkPower=.78;
    return
   }
   stunt={key:challengeKey(),u:0,at:0,hit:false,pull:0,colour:s.picked};
  }
  function finishFly(a){
   if(!a.hit){slip=.28;api.hint('금빛으로 바뀔 때 한 번 더 눌러 봐!');return}
   if(a.key!==challengeKey()||s.phase==='won')return;
   flourish=.86;sparkPower=.69;
   if(s.flyRound===a.key){api.hint('착지 성공! 다음 판에서 또 도전해 봐.');return}
   if(loom){
    if(s.phase!=='work'||shuttleTrip||s.picked!==a.colour)return;
    const i=s.pattern.findIndex((c,j)=>!s.filled[j]&&c===a.colour);
    if(i<0){api.hint('다른 색 실을 고르고 도전해 봐!');return}
    const b=target.querySelector('[data-cell="'+i+'"]');
    if(!b)return;
    b.click();if(!s.filled[i])return;
    announce('회전 매듭! 한 칸 완성',1.1)
   }else{
    s.flyBeacon=beacon={key:a.key,hits:s.hits,left:3.6};
    api.hint('별빛 착지! 빛나는 그림을 찾아봐.');
    announce('별빛 길잡이!',1.08)
   }
   s.flyRound=a.key;s.landings=(s.landings||0)+1;
  }
  fly.addEventListener('pointerdown',e=>{
   e.stopPropagation();if(!e.isPrimary||e.button!==0||grip)return;
   skipClick=true;const fresh=!stunt;beginFly();
   if(fresh&&stunt){grip={id:e.pointerId,x:e.clientX,y:e.clientY};fly.setPointerCapture(e.pointerId)}
  });
  fly.addEventListener('pointermove',e=>{
   if(grip?.id!==e.pointerId||!stunt)return;
   stunt.pull=clamp(Math.hypot(e.clientX-grip.x,e.clientY-grip.y)/max(52,dais.clientWidth*.33));
  });
  fly.addEventListener('pointerup',e=>{
   if(grip?.id!==e.pointerId)return;
   grip=null;if(sweet())beginFly()
  });
  for(const kind of ['lostpointercapture','pointercancel'])fly.addEventListener(kind,e=>{if(grip?.id===e.pointerId)grip=null});
  fly.addEventListener('click',e=>{e.stopPropagation();if(!e.detail||!skipClick)beginFly();skipClick=false});
  function directMotion(dt){
   if(stunt){
    stunt.u+=dt/jumpSpan;
    if(stunt.key!==challengeKey()||s.phase==='won'){stunt=null;grip=null}
    else if(stunt.u>=1){
     const a=stunt;stunt=null;grip=null;finishFly(a);
    }
   }
   const win=s.flyRound===challengeKey(),hot=sweet();
   fly.classList.toggle('atGold',!!hot);fly.classList.toggle('won',win&&!stunt);
   nameTag(fly,stunt?(stunt.hit?'회전!':hot?(grip?'지금 떼기':'한 번 더!'):stunt.u>.64?'착지':'준비…'):
    win?(loom?'매듭 ✓':'길잡이 ✓'):(loom?'회전 매듭':'별빛 도약'));
   let next=null;
   if(beacon){
    if(beacon.hits!==s.hits||beacon.key!==challengeKey()||beacon.left<=0){beacon=null;delete s.flyBeacon}
    else if(s.phase==='play'){
     beacon.left-=dt;
     const i=s.pairs?s.board.findIndex((v,j)=>!s.done.includes(j)&&!s.open.includes(j)&&(!s.open.length||s.board[s.open[0]]===v)):s.seq[s.hits];
     next=target.querySelector('[data-index="'+i+'"]')
    }
   }
   if(next!==highlight){
    highlight?.removeAttribute('data-beacon');highlight=next;
    next?.setAttribute('data-beacon','')
   }
  }
  // Drag the actual explorer from the cliff to a tablet. On the loom the
  // physical wheel has a crank. Only signed travel around its axle winds yarn.
  const haloGuide=document.createElement('div');
  haloGuide.className='atLanding';haloGuide.hidden=true;root.append(haloGuide);
  let direct=null,returning=null,dropCell=null,ignoreUntil=-1,workSpin=0,winding=0;
  function aimDrop(cell){
   if(dropCell===cell)return;
   dropCell?.removeAttribute('data-landing');dropCell=cell;
   dropCell?.setAttribute('data-landing','')
  }
  function endDirect(){
   direct=null;aimDrop(null);haloGuide.hidden=true
  }
  function releaseDirect(e){
   if(!direct||direct.id!==e.pointerId)return;
   const d=direct;
   const tile=dropCell;endDirect();
   ignoreUntil=t+.5;
   if(e.type!=='pointerup'||root.closest('[inert]')||d.key!==challengeKey())return;
   if(!d.drag){control();return}
   if(loom){
    if(!d.score)api.hint('물레 테두리를 따라 둥글게 한 바퀴 돌려 봐!');
    return
   }
   returning={x:d.x,y:d.y,left:.57};
   if(!tile||tile.disabled||s.phase!=='play')return;
   const before=s.hits;
   tile.click();
   if(s.hits>before){
    s.soaring=(s.soaring||0)+1;
    if(s.skyKey!==d.key){s.skyKey=d.key;s.skyMarks=[]}
    if(!Array.isArray(s.skyMarks))s.skyMarks=[];
    if(!s.skyMarks.includes(before)){
     s.skyMarks.push(before);api.add(3);
     announce('별빛 착지! +3',.74);sparkPower=.8
    }
   }
  }
  function takeDirect(e){
   if(!stageView||!e.isPrimary||e.button!==0||e.target.closest('button')||stunt||root.closest('[inert]'))return;
   if(loom?s.phase!=='work'||!!shuttleTrip:s.phase!=='play')return;
   const box=dais.getBoundingClientRect(),a=stageView;
   const cx=box.left+box.width*.5+(loom?a.wx:a.ax);
   const cy=box.top+box.height*.5-(loom?a.wy:a.level+a.unit*.345);
   const dx=e.clientX-cx,dy=e.clientY-cy;
   if(loom?Math.hypot(dx,dy)>a.radius*1.53:abs(dx)>max(36,a.unit*.26)||abs(dy)>a.unit*.46)return;
   e.preventDefault();e.stopImmediatePropagation();
   charge=false;held=-1;latch=false;returning=null;
   direct={key:challengeKey(),id:e.pointerId,drag:false,startX:e.clientX,startY:e.clientY,cx,cy,
    last:Math.atan2(dy,dx),radius:Math.hypot(dx,dy),turn:0,score:0,colour:s.picked};
   dais.setPointerCapture(e.pointerId)
  }
  dais.addEventListener('pointerdown',takeDirect,true);
  dais.addEventListener('click',e=>{
   if(!e.target.closest('button')&&e.detail&&t<ignoreUntil)e.stopImmediatePropagation()
  },true);
  dais.addEventListener('pointermove',e=>{
   const d=direct;
   if(!d||e.pointerId!==d.id||!stageView)return;
   if(root.closest('[inert]')||d.key!==challengeKey()){endDirect();return}
   if(!d.drag&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<6)return;
   d.drag=true;
   const a=stageView;
   if(loom){
    if(s.phase!=='work'||shuttleTrip||s.picked!==d.colour)return;
    const dx=e.clientX-d.cx,dy=e.clientY-d.cy,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
    const delta=Math.atan2(sin(angle-d.last),cos(angle-d.last));d.last=angle;
    const old=d.radius;d.radius=len;
    if(min(old,len)<a.radius*.26||len>a.radius*2.25||abs(delta)>1.7)return;
    d.turn+=delta;workSpin-=delta;winding=.43;
    haloGuide.hidden=false;
    haloGuide.style.left=(d.cx-rootBox.left)+'px';haloGuide.style.top=(d.cy-rootBox.top)+'px';
    const width=a.radius*2.32;haloGuide.style.width=width+'px';
    haloGuide.style.setProperty('--arc',min(360,abs(d.turn)*360/(TAU*.91))+'deg');
    if(abs(d.turn)>=TAU*.91){
     d.turn=0;haloGuide.style.setProperty('--arc','0deg');
     const i=s.pattern.findIndex((c,j)=>c===d.colour&&!s.filled[j]);
     if(i<0){api.hint('다 감았어! 다른 실을 골라 봐.');return}
     const cell=target.querySelector('[data-cell="'+i+'"]');
     cell?.click();if(!s.filled[i])return;
     d.score++;s.windWins=1+(s.windWins||0);
     api.add(2);sparkPower=.82;pinch=.65;
     announce((d.score>1?d.score+'바퀴 연속!':'물레 한 바퀴!')+' +2',1)
    }
   }else{
    d.x=clamp((e.clientX-rootBox.left)/W)*W-W*.5;
    d.y=H*(.5-clamp((e.clientY-rootBox.top)/H));
    let tile=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ecTile');
    aimDrop(tile&&!tile.disabled&&target.contains(tile)?tile:null)
   }
  });
  for(const q of ['pointerup','pointercancel','lostpointercapture'])dais.addEventListener(q,releaseDirect,true);
  function handleBody(dt,unit){
   winding=max(0,winding-dt);
   if(direct?.key!==undefined&&(direct.key!==challengeKey()||root.closest('[inert]')))endDirect();
   if(!loom&&returning){returning.left-=dt;if(returning.left<=0)returning=null}
   if(reduced)return;
   const {head,chest,legs,arms}=parts;
   if(loom){
    if(winding<=0)return;
    const strength=min(1,winding*6);
    actor.position.x+=strength*unit*.07;
    chest.rotation.y+=strength*.36*cos(workSpin);
    chest.rotation.z+=strength*.12*sin(workSpin);
    head.rotation.y+=.28*strength;
    for(const a of arms){
     const phase=workSpin+(a.side>0?0:PI);
     a.sh.rotation.x-=strength*(.44+.79*sin(phase));
     a.sh.rotation.z+=a.side*strength*(.55+.29*cos(phase));
     a.el.rotation.x-=strength*(.41+.36*cos(phase))
    }
   }else{
    const a=direct?.drag?direct:returning;
    if(!a)return;
    const q=a===direct?1:clamp(a.left/.57),amount=q*q*(3-2*q);
    const drift=(a.x-actor.position.x)/W;
    actor.position.x+=(a.x-actor.position.x)*amount;
    actor.position.y+=(a.y-actor.position.y)*amount+unit*(.23*sin(q*PI)+.044*amount);
    actor.position.z+=amount*495;
    actor.scale.multiplyScalar(1-.29*amount);
    actor.rotation.y=drift*1.46;actor.rotation.z=-drift*.5;
    chest.rotation.x+=amount*.23;head.rotation.x+=amount*.19;
    for(const arm of arms){
     arm.sh.rotation.z=arm.side*(1.35+.18*sin(t*4));arm.sh.rotation.x=-.32
    }
    for(const leg of legs){leg.hip.rotation.x=leg.hip.position.x>0?-.84:.13;leg.knee.rotation.x=1.03}
   }
  }
  function peakResult(tag){
   if(tag==='bad'){slip=.45;return}
   if(tag!=='win'&&tag!=='good')return;
   if(!loom){flight=.71;s.ledges=1+(s.ledges||0)}else pinch=.65;
   if(tag==='win'){pulse=1.32;flourish=.91}
   const q=quest();
   if(!q.extra)return;
   q.extra=false;api.add(10);s.shineCount=1+(s.shineCount||0);
   catchTime=.8;
  }
  function skill(dt){
   directMotion(dt);
   const q=quest();slip=max(0,slip-dt);locked=max(0,locked-dt);
   pulse=max(0,pulse-dt);catchTime=max(0,catchTime-dt);pinch=max(0,pinch-dt);
   flight=max(0,flight-dt);leap=max(0,leap-dt);
   if(q.won)gauge=.68;
   else if(reduced)gauge=.66;
   else if(loom){
    if(charge)gauge=.5-.5*cos((t-started)*2.52);
    else if(!locked)gauge=0;
   }else gauge=.5-.5*cos(t*2.11-.55);
   spin+=reduced||direct?.drag?0:dt*(charge?9.2:pinch?6.5:1.14);
   trigger.style.setProperty('--rod',(gauge*97+1.5)+'%');
   trigger.classList.toggle('gilt',!q.won&&!locked&&inBand());
   trigger.classList.toggle('lock',q.won);
   nameTag(sign,q.won?(q.extra?'다음 정답 +10':loom?'금실 성공! +10':'별 잡기 성공! +10'):
    locked?'한 번 더!':loom?(reduced?'금실 감기':charge?inBand?(held!==-1?'지금 떼기!':'지금 멈춰!'):'금빛에서 멈춰':'꾹 눌러 실 감기'):
    inBand()?'지금 점프!':'금빛에서 점프');
   nameTag(prize,(loom?'금실  ':'별  ')+(s.shineCount||0)+'개');
  }
  // Each route is anchored to a measured gap, so that it never covers a puzzle target.
  function buildPeak(){
   const r=bounds(dais),p=group(world,r.x,r.y,-109),w=r.w,h=r.h,unit=min(w*.52,h);
   const compact=w/h<1.46,wide=W>H;
   const level=-h*.37,ax=-w*(compact?.205:.212);
   const stat=group(p),cliffs=[],wings=[],tethers=[];
   const ledge=group(p),sunny=0xffce57,turquoise=0x19b6b7;
   const cap=(parent,color,x,y,z,rad,thick)=>{
    const rock=rod(parent,color,x,y,z,rad,thick);rock.rotation.x=.19;return rock
   };
   const jewel=(parent,x,y,z,r,c)=>{
    obj(parent,gem,c,x,y,z,r,r*1.42,r*.91);
    obj(parent,ring,sunny,x,y,z-.3*r,r*1.47,r*1.47,r*.75);
   };
   const scarf=(parent,x,y,z,scale,c)=>{
    const flag=new T.PlaneGeometry(1,1,10,3),m=new T.MeshPhongMaterial({color:c,side:T.DoubleSide,shininess:24});
    scratch.push(flag,m);
    const f=obj(parent,flag,m,x,y,z,scale,scale*.59,scale);f.frustumCulled=false;
    tethers.push(flag)
   };
   if(!loom){
    // A rope bridge crosses the basalt pinnacles. Amber crystals mark each landing.
    for(let i=0;i<5;i++){
     const plinth=group(ledge);
     const size=w*.144,k=Math.min(size,h*.29);
     for(let j=0;j<8;j++){
      const a=j*TAU/8;
      const m=obj(plinth,rock,[0x272642,0x765071,0x4a426c,0x835670][j%4],size*cos(a)*.72,-k*.68,k*.57*sin(a),size*(.34+random()*.18),k*(.81+random()*.47),k*.65);
      m.rotation.z=(random()-.5)*.37;
     }
     cap(plinth,0x512436,0,-k*.134,0,size,9);
     cap(plinth,0xd49745,0,-2,0,size,5);
     cap(plinth,0x177688,0,0,0,size*.95,5);
     cap(plinth,0x42455c,0,1,0,size*.84,4);
     for(let j=-2;j<=2;j++){
      const m=obj(plinth,gem,j%2?0xffa245:0x27f1ff,size*j*.39,-k*(.4+.1*cos(j)),k*.96,k*.089,k*(.19+.11*cos(j)),k*.13);
      m.rotation.z=j*.22
     }
     for(let dir of [-1,1]){
      rod(plinth,bronze,dir*size*.86,k*.19,-k*.22,k*.057,k*.51);
      obj(plinth,gem,0xffdf74,dir*size*.86,k*.49,-k*.22,k*.1,k*.19,k*.1)
     }
     bake(plinth);cliffs.push(plinth);
    }
    const mast=group(stat,w*.395,h*.12);
    rod(mast,bronze,0,0,0,unit*.008,unit*.61);
    jewel(mast,0,unit*.31,1,unit*.031,0xefa641);
    scarf(p,w*.395-unit*.142,h*.12+unit*.17,3,unit*.287,0x13869b);
    const bird=group(p,0,0,38);bird.scale.setScalar(unit*.135);
    orb(bird,0xefbb78,0,0,0,.55,.17,.22);orb(bird,cream,.43,.07,.13,.21,.19,.19);
    obj(bird,spire,0xffb32a,.65,.04,.14,.11,.29,.11).rotation.z=-1.76;
    orb(bird,0x20203a,.51,.1,.32,.037,.046,.046);
    for(let j=0;j<6;j++)obj(bird,rock,0x66402f,-.56,-.11+j*.04,0,.38,.053,.085).rotation.z=-.09+j*.038;
    bake(bird);
    for(const side of [-1,1]){
     const a=group(bird,0,.04,0);
     for(let i=0;i<9;i++){
      const f=obj(a,rock,i%2?0x392135:0x854932,-i*.089,.29+i*.053,0,.105,.62-i*.019,.115);
      f.rotation.z=.3+i*.076;
     }
     bake(a);wings.push(a)
    }
    const halo=group(p,w*.178,h*.08,64),pickup=group(p,0,0,72);
    obj(halo,ring,0xffde53,0,0,0,unit*.143,unit*.143,unit*.143);
    for(let i=0;i<12;i++)obj(halo,gem,cream,unit*.153*cos(TAU*i/12),unit*.153*sin(TAU*i/12),0,unit*.015,unit*.015,2);
    bake(halo);obj(pickup,star,flameM,0,0,0,unit*.107,unit*.107,unit*.107);
    obj(pickup,gem,0xff8a19,0,0,1,unit*.045,unit*.06,unit*.034);
    const gl=light(pickup,0,0,-2,unit*.6,unit*.6,0xffcf53,.74);
    stageView={bird,halo,pickup,gl}
   }else{
    // Working wheel, gold axle, spun fibre and a pair of court columns.
    const wx=w*.182,wy=level+h*.485,radius=unit*.288;
    box(stat,0x581a31,0,level,0,w,unit*.155,unit*.35);
    box(stat,0x177b83,0,level-.011*unit,unit*.181,w,unit*.082,2);
    for(let i=0;i<33;i++)obj(stat,gem,i%2?0xffdc72:0x67f3df,w*(i/34-.47),level-.008*unit,unit*.19,w*.012,h*.031,1);
    for(const side of [-1,1]){
     const x=side*w*.45;
     rod(stat,wood,x,0,-12,unit*.043,h*.92);
     for(let j=0;j<7;j++){
      const y=level+(j*.118+.119)*h;
      rod(stat,j%2?gold:cream,x,y,-12,unit*.047,h*.031);
      if(j===5||j===0)jewel(stat,x,y,2,h*.034,0x2bd5cb);
     }
     obj(stat,spire,gold,x,h*.448,-12,unit*.081,unit*.142,unit*.081);
     for(let i=0;i<6;i++){
      const p=group(stat,x,level+unit*.13,1);
      const a=obj(p,rock,[0x387c69,0x269e75,0x70b955][i%3],0,0,0,unit*.038,unit*(.108+.032*i),unit*.026);
      a.rotation.z=(i-3)*.38
     }
     for(let i=0;i<2;i++){
      const col=[0xbf2862,0x008faf,0x5d3799,0x8e1b46][i+(side<0?0:2)],x0=x-side*unit*(.074+.155*i);
      const bolt=group(stat,x0,level+unit*.167,10);
      bolt.rotation.z=side*.115;
      rod(bolt,col,0,0,0,unit*.058,unit*.185);
      for(let k of [-1,1])rod(bolt,sunny,0,k*unit*.091,0,unit*.065,unit*.029);
      for(let k=-3;k<=3;k++)rod(bolt,k%3?col:cream,0,k*unit*.021,0,unit*.061,unit*.008)
     }
    }
    for(let side of [-1,1]){
     const mast=box(stat,bronze,wx+side*radius*.46,wy-radius*.66,-22,unit*.052,radius*1.76,unit*.09);mast.rotation.z=side*.49;
    }
    const wheel=group(p,wx,wy,-8);wheel.scale.setScalar(radius);
    const hoops=group(wheel);
    for(let i=0;i<14;i++){
     const a=TAU*i/14,spoke=group(hoops);spoke.rotation.z=a;
     rod(spoke,i%2?0xe2ac52:0xfbda95,0,.54,0,.027,.85);
     obj(spoke,gem,i%2?0x46ead3:0x982546,0,.79,.056,.087,.156,.1);
     obj(spoke,gem,cream,0,.99,.066,.042,.06,.043)
    }
    for(const [radius,c] of [[1.034,wood],[.97,gold],[.894,0x893257],[.68,cream],[.22,gold]]){
      obj(hoops,ring,c,0,0,0,radius,radius,.85)
    }
    obj(hoops,disk,0xb43a64,0,0,0,.2,.31,.2).rotation.x=PI*.5;
    jewel(hoops,0,0,.16,.152,0x46ead3);
    bake(hoops);
    const yarn=range(21).map((_,i)=>orb(p,i%6?yarnM:0xffe386,0,0,12,1,1,1));
    stageView={wx,wy,radius,wheel,yarn}
   }
   bake(stat);
   const shade=light(p,ax,level+unit*.075,62,unit*.61,unit*.131,0x1f1217,.91,true);
   const aura=light(p,ax,level+unit*.45,9,unit*.98,unit*1.13,0xffc358,.27);
   const flakes=range(18).map((_,i)=>obj(p,gem,i%3?0xffe462:0x9afcf8,0,0,116));
   Object.assign(stageView,{r,ax,level,unit,cliffs,wings,tethers,shade,aura,flakes});
   actor.scale.setScalar(unit*(loom?.707:.693)/bodyHeight);
  }
  function perform(dt){
   if(!stageView)return;
   const {r,ax,level,unit,cliffs,wings,tethers,shade,aura,flakes}=stageView;
   const w=r.w,h=r.h,now=playing;
   const pop=reduced?0:sin(PI*clamp(leap/.72)),hop=reduced?0:sin(PI*clamp(flight/.71)),cheer=reduced?0:sin(PI*clamp(pulse/1.32));
   const threadReach=reduced?0:shuttleTrip?sin(PI*clamp(1-shuttleTrip.left/.92)):glide/.65;
   const jump=max(pop,hop),reach=loom?(charge?1:max(threadReach,pinch/.65)):max(threadReach,jump);
   const cycle=stunt?clamp(stunt.u):0,windup=sin(PI*clamp(cycle/.12));
   const v=clamp((cycle-.085)/.80),sail=sin(PI*v),lifted=reduced?0:sail;
   const ease=stunt?.hit?clamp((cycle-stunt.at)/(.94-stunt.at)):0;
   const flip=reduced?0:ease*ease*(3-2*ease),tuck=sin(PI*flip);
   const dip=sin(PI*clamp((cycle-.84)/.16)),pull=stunt?.pull||0;
   let x=ax+lifted*w*(loom?.195+.064*pull:.337+.04*pull),ground=level;
   if(!loom){
    const {bird,halo,pickup,gl}=stageView;
    const across=(s.ledges||0)%3;
    const shift=reduced?0:flight/.71;
    for(const [i,stone] of cliffs.entries()){
     const dist=i-1+shift;
     stone.position.set(ax+dist*w*.337,level+sin((dist+across)*1.27)*unit*.044,0);
     stone.visible=i>0||shift>.03;
    }
    ground+=sin(across*1.27)*unit*.044;
    x+=hop*w*.092+pop*w*.142;
    const a=sin(now*1.54);
    bird.position.set(w*.152+w*.17*a,h*.296+cos(now*1.83)*unit*.038,35);
    bird.rotation.y=a<0?.35:0;bird.rotation.z=.16*cos(now*1.54);
    for(const [i,wing] of wings.entries())wing.rotation.x=(i===0?1:-1)*(1+.59*sin(now*6.87));
    pickup.position.x=halo.position.x+(gauge-.68)*.51*w;pickup.position.y=halo.position.y+.043*unit*sin(now*3);
    halo.rotation.z=now*.51;pickup.rotation.z=-now*.85;gl.material.opacity=inBand()?1:.44;
    if(quest().won){
     const q=clamp(catchTime/.93);
     pickup.position.x=x+(halo.position.x-x)*q;
     pickup.position.y=ground+unit*(.763+pop*.14);
     pickup.scale.setScalar(.56+.53*q);pickup.visible=catchTime>0;
    }else {pickup.visible=true;pickup.scale.setScalar(1)}
    for(const geo of tethers){
     const p=geo.attributes.position,uv=geo.attributes.uv;
     for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i),a=sin(11*u+now*5.5);
      p.setXYZ(i,u-.5,v-.5+(1-u)*(.065*a-.149),(1-u)*.13*a)
     }
     p.needsUpdate=true;geo.computeVertexNormals()
    }
   }else{
    const {wx,wy,wheel,yarn,radius}=stageView;
    ground+=unit*.08;
    wheel.rotation.z=spin+workSpin+TAU*flip+lifted*(pull*4+1.68);
    yarnM.color.setHex(quest().won||stunt?.hit?0xffc84a:colors[s.picked]||cream);
    for(const [i,d] of yarn.entries()){
     const u=i/(yarn.length-1),sway=sin(u*PI),tx=x+.136*unit;
     d.position.set(tx+(wx-tx)*u,ground+unit*(.408+.095*reach+.21*lifted)*(1-u)+wy*u-sway*unit*(charge?.028:.105)+sway*.021*unit*sin(now*7+u*TAU),27);
     d.scale.set(.011*unit,.0095*unit,.0095*unit);
    }
   }
   aura.position.x=x;
   aura.material.opacity=.22+.4*cheer+.26*jump+.35*lifted;
   shade.position.set(x,ground+2,54);shade.material.opacity=.83-jump*.44-.41*lifted;
   const mood=slip>0?'wonder':pulse>0||stunt?.hit?'smile':reach>.1?'attentive':'base';
   if(lastMood!==mood){lastMood=mood;hero.express(mood);if(faces?.material)heroMats.add(faces.material)}
   const {head,chest,legs,arms}=parts;
   hero.update(reduced?0:dt,hop*2+lifted*2.4);
   actor.position.set(r.x+x,r.y+ground+unit*(.187*jump+.023*cheer),22);
   actor.rotation.y=loom?.57+.13*reach:.41+.42*jump+.12*sin(now*.89);
   actor.rotation.z=-.075*jump+.09*slip*sin(now*21);
   chest.rotation.x=(loom?.064:.02)+.103*reach-.047*cheer;
   head.rotation.y=-.21+.18*reach+.083*sin(now*1.65);head.rotation.x=-.07+.086*cos(now*2.9)+.21*pinch;
   head.rotation.z=.063*sin(now*1.8);
   for(const arm of arms){
    const k=arm.side;
    arm.sh.rotation.z=k*(.22+.82*jump+.61*cheer+.038*cos(now*3.1));
    arm.sh.rotation.x=-(loom?(k>0?.85+reach*.45:.45+.19*sin(spin*1.71)):.18+pop*.92+cheer*.66);
    arm.el.rotation.x=-(loom?(k>0?.44+.17*sin(spin*2):.72):.31+.27*jump);
   }
   if(threadReach>0){
    head.rotation.x+=.31*threadReach;chest.rotation.z=.18*threadReach;
    for(const arm of arms)if(arm.side>0){arm.sh.rotation.x-=threadReach*.63;arm.sh.rotation.z+=threadReach*.407}
   }else chest.rotation.z=0;
   if(!reduced&&cheer>.01)actor.rotation.y+=TAU*(1-pulse/1.32);
   if(leap>0)for(const leg of legs){
    leg.hip.rotation.x=-pop*(leg.hip.position.x>0?.99:.37);leg.knee.rotation.x=pop*1.21;
    leg.foot.rotation.x=-pop*.37;
   }
   const uniform=unit*(loom?.707:.693)/bodyHeight;
   actor.scale.set(uniform*(1+.08*dip),uniform*(1-.165*dip-.085*windup),uniform);
   if(stunt&&!reduced){
    actor.position.y+=unit*((loom?.107:.176)*lifted-.042*windup);
    actor.rotation.y+=TAU*flip+lifted*.78;
    actor.rotation.z+=.23*lifted*(v*2-1);
    chest.rotation.x+=.35*windup+.29*dip+.17*tuck;head.rotation.x-=.14*lifted;
    for(const leg of legs){
     leg.hip.rotation.x-=lifted*(leg.hip.position.x>0?.96:.24)+dip*.32;
     leg.knee.rotation.x+=.99*lifted+.53*dip;
     leg.foot.rotation.x-=lifted*.45
    }
    for(const arm of arms){
     arm.sh.rotation.z+=arm.side*lifted*(1.25-.85*tuck);
     arm.sh.rotation.x-=lifted*(arm.side>0?1.21:.21)+windup*.29;
     arm.el.rotation.x-=tuck*.72
    }
   }
   for(let i=0;i<flakes.length;i++){
    const f=flakes[i],a=i*2.4,q=(now*.42+i*.414)%1,power=max(cheer,jump,reach*.5,lifted);
    f.visible=!reduced&&power>0;
    if(!f.visible)continue;
    f.position.set(x+unit*(.2+.21*q)*cos(a),ground+unit*(q*.74+.07),86);
    const size=unit*.021*sin(PI*q)*power;
    f.rotation.z=a+now*3;f.scale.set(size,size*1.78,size)
   }
  }
  function closePeak(){
   dais.remove();scene.remove(actor);heroGeo.forEach(g=>g.dispose());heroMats.forEach(m=>m.dispose());
   flameM.dispose();yarnM.dispose()
  }

  function clear(){
   for(const p of [world,board,fx])p.clear();
   horizon.length=drapes.length=lightningBands.length=0;
   scratch.forEach(x=>x.dispose());scratch.length=0;lights.length=wisps.length=embers.length=0;
  }
  const target=loom?$('.ecWork'):$('.ecTiles');
  const observe=new ResizeObserver(()=>{rebuild=true});
  observe.observe(root);observe.observe(target);
  const bubble=document.createElement('div');
  bubble.style.cssText='position:absolute;pointer-events:none;background:linear-gradient(#fff7b1,#ffbd47);color:#431d19;font-weight:900;box-shadow:0 2px #ac5218,0 0 14px #ffba35;border:2px solid #fffddf;border-radius:50%;display:grid;place-items:center;transform:translate(-50%,-50%);z-index:2';
  bubble.hidden=true;root.append(bubble);
  function layout(){
   if(!root.clientWidth||!root.clientHeight)return;
   W=root.clientWidth;H=root.clientHeight;rootBox=root.getBoundingClientRect();
   camera.left=-W/2;camera.right=W/2;camera.top=H/2;camera.bottom=-H/2;camera.updateProjectionMatrix();
   renderer.setPixelRatio(min(window.devicePixelRatio||1,1.85,Math.sqrt(1460000/(W*H))));
   renderer.setSize(W,H,false);clear();
   landscape();buildPeak();
   if(loom)makeLoom();else makeTablets();
   ornaments();
   const trail=ribbon;makeRibbon();
   if(trail&&last===target.firstElementChild){
    ribbon.way=trail.way;ribbon.end=trail.end;
   }else{stroke=null;lastTrace=0}
   last=target.firstElementChild;
   rebuild=false;pointer=null;wave=0;
  }
  function award(tag){
   if(!live)return;
   result(tag);peakResult(tag);
   if(tag==='bad'){s.atRun=0;boost=0;label.hidden=true;return}
   if(tag!=='good'&&tag!=='win')return;
   const win=tag==='win';
   const run=s.atRun=1+(Number.isSafeInteger(s.atRun)?s.atRun:0);
   const clean=loom?(!s.errors&&!s.helps):(!s.strikes&&!s.replays);
   if(!call.hidden){boost=0;label.hidden=true}
   const bonus=(run%3===0?min(6,2+Math.floor(run/3)):0)+(win&&clean?4:0);
   if(bonus)api.add(bonus);
   if(bonus&&call.hidden){
    label.textContent=(win&&clean?'빈틈없이 성공!':run+'연속 성공!')+'  +'+bonus+'점';
    label.hidden=false;boost=1.12;
    label.style.top=(loom?54:(H<320?78:24))+'%';
   }
   const at=loom?threads.find((a,i)=>!a.filled&&s.filled[i]):tiles[s.pairs?s.done.at(-1):s.show];
   const origin=at||{x:0,y:0};wave=.8;
   embers.forEach((q,i)=>{
    const a=TAU*i/embers.length,r=(win?.34:.15)*min(W,H)*(.45+random());
    q.visible=!reduced&&(win||i%2===0);q.userData={x:origin.x,y:origin.y,dx:cos(a)*r,dy:sin(a)*r,sz:(win?6:3)*(random()+.55)};
   });
  }
  const stop=new AbortController();
  const listen=(q,f)=>root.addEventListener(q,e=>{if(!root.closest('[inert]'))f(e)},{signal:stop.signal});
  listen('click',e=>{if(e.target.closest('.ecReplay,.ecGuide'))s.atRun=0});
  if(loom){
   // Pull a thread straight off the spindle. Taps, keyboard and the original swipe path remain available.
   const pick=(e)=>{const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ecWork [data-cell]');
    if(cell&&root.contains(cell)&&!s.filled[+cell.dataset.cell])cell.click()};
   listen('pointerdown',e=>{
    const b=e.target.closest('.ecSpool');if(!b||!e.isPrimary||e.button!==0||s.phase!=='work')return;
    if(+b.dataset.color!==s.picked)b.click();
    const a=spools[s.picked];
    if(!a)return;
    pointer={id:e.pointerId,x:a.x,y:a.y,startX:e.clientX,startY:e.clientY};
    b.setPointerCapture(e.pointerId);
   });
   listen('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    pointer.x=e.clientX-rootBox.left-W*.5;pointer.y=H*.5-e.clientY+rootBox.top;
    const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ecWork [data-cell]');
    if(cell&&root.contains(cell)&&s.pattern[+cell.dataset.cell]===s.picked&&!s.filled[+cell.dataset.cell])cell.click();
   });
   listen('pointerup',e=>{
    if(pointer?.id!==e.pointerId)return;
    if(abs(e.clientX-pointer.startX)+abs(e.clientY-pointer.startY)>6)pick(e);
    pointer=null;
   });
   for(const q of ['pointercancel','lostpointercapture'])listen(q,()=>{pointer=null});
  }
  // The path and the flying shuttle use the real tile centres, including in landscape.
  let ribbon=null,stroke=null,lastTrace=0,shuttleTrip=null,flourish=0,glide=0;
  const wingKey=()=>loom?s.round:s.turn;
  const aimOf=i=>loom?threads[i]:tiles[i];
  const needle=document.createElement('button');
  if(loom){
   needle.type='button';needle.className='atNeedle';needle.textContent='나비 바늘';
   needle.setAttribute('aria-label','나비 바늘 · 선택한 색 한 칸을 대신 짜기');
   needle.addEventListener('pointerdown',e=>e.stopPropagation());
   needle.addEventListener('click',e=>{
    e.stopPropagation();
    if(root.closest('[inert]')||s.phase!=='work'||shuttleTrip||s.needleBoard===s.round)return;
    const to=s.pattern.findIndex((c,i)=>!s.filled[i]&&c===s.picked);
    if(to<0){api.hint('이 실은 다 썼어요. 다른 색 실을 고르고 나비를 불러 봐요.');return}
    shuttleTrip={to,round:s.round,color:s.picked,left:reduced?.01:.92};
    needle.disabled=true;api.hint('나비가 같은 색을 찾아 한 칸을 도와줘요!');
   });
   dais.append(needle);
  }
  function traceStart(e){
   const btn=e.target.closest('.ecTile');
   if(!btn||s.phase!=='play'||e.button!==0||!e.isPrimary||btn.disabled||!ribbon)return;
   stroke={id:e.pointerId,board:s.turn,previous:+btn.dataset.index,x:e.clientX,y:e.clientY,drag:false,count:0};
  }
  function traceMove(e){
   const a=stroke;
   if(!a||a.id!==e.pointerId||!ribbon||root.closest('[inert]')||s.phase!=='play'||s.turn!==a.board)return;
   const point={x:e.clientX-rootBox.left-W/2,y:H/2-e.clientY+rootBox.top};
   const picked=tiles.findIndex(q=>abs(q.x-point.x)<q.w*.455&&abs(q.y-point.y)<q.h*.455);
   if(!a.drag&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>12){
    a.drag=true;target.setPointerCapture(e.pointerId);tiles[a.previous].btn.click();
    a.count=1;ribbon.way=[a.previous];glide=.41
   }
   if(!a.drag)return;
   ribbon.end=point;lastTrace=.78;
   if(picked<0||picked===a.previous||s.phase!=='play'||tiles[picked].btn.disabled)return;
   const prev=s.hits;
   a.previous=picked;tiles[picked].btn.click();
   if(s.phase==='miss'){lastTrace=0;return}
   a.count++;ribbon.way.push(picked);glide=.65;
   if(s.hits>prev&&a.count>=2&&s.pathBoard!==a.board){
    s.pathBoard=a.board;s.traceWins=(s.traceWins||0)+1;api.add(6);
    announce('한붓 잇기 성공!  +6',.9);sparkPower=.69
   }
  }
  function finishTrace(e){
   if(e.type==='lostpointercapture'&&e.target!==target)return;
   if(stroke?.id===e.pointerId){if(ribbon)ribbon.end=null;stroke=null}
  }
  if(!loom){
   target.style.touchAction='none';
   target.addEventListener('pointerdown',traceStart,{signal:stop.signal});
   for(const [kind,handler] of [['pointermove',traceMove],['pointerup',finishTrace],['pointercancel',finishTrace],['lostpointercapture',finishTrace]]){
    target.addEventListener(kind,handler,{signal:stop.signal})
   }
  }
  function makeRibbon(){
   const rig=group(fx),swallow=group(rig),fans=[];
   const trunk=group(swallow);
   orb(trunk,0x4a1e1c,0,0,0,1.4,6,1.4);orb(trunk,honey,0,5,.1,2,2,2);
   for(const s of [-1,1])rod(trunk,cream,s*2.4,7,0,.31,6).rotation.z=-s*.51;
   bake(trunk);
   for(const s of [-1,1]){
    const wing=group(swallow);fans.push(wing);
    for(const i of [0,1]){
     const x=i?7:10,y=i?-4:5,w=i?5.5:9,h=i?5:6,a=s*(i?-.52:.62);
     for(const [k,c] of [[1,0x451e3e],[.91,honey],[.79,loom?0x15bfc1:0x2eabff],[.56,loom?0x126481:0x2144a2]]){
      orb(wing,c,s*x,y,1-k,w*k,h*k,.65).rotation.z=a;
     }
     orb(wing,cream,s*x,y,1.2,1.4,1.7,.65);
     for(let j=-1;j<=1;j++)orb(wing,cream,s*(x+w*.62),y+j*1.85,1,.55,.55,.51)
    }
    obj(wing,gem,0x20e1e0,s*9,-9,0,1.6,6,.84).rotation.z=s*.55;
    bake(wing)
   }
   const gleam=light(swallow,0,0,-3,85,66,0xffcb52,.71);
   const stream=range(15).map(()=>{const p=group(rig);for(let j=0;j<2;j++)box(p,j?cream:0xbc6519,.5,0,j*2,1,j?2.9:5.2,1);bake(p);return p});
   const motes=range(17).map((_,i)=>obj(rig,i%2?gem:star,i%3?cream:0x3ff7ed,0,0,320));
   ribbon={rig,swallow,fans,gleam,stream,motes,way:[],end:null}
  }
  function weaveFlight(dt){
   const {swallow,fans,gleam,stream,motes,way}=ribbon;
   const {r,unit,ax,level}=stageView,now=playing;
   const from={x:r.x+ax+.15*unit,y:r.y+level+.52*unit};
   let pos={x:r.x+.038*r.w+.069*r.w*sin(now*1.82),y:r.y+.126*r.h+.107*r.h*cos(now*2.8)};
   glide=max(0,glide-dt);flourish=max(0,flourish-dt);lastTrace=max(0,lastTrace-dt);
   let points=[],travelling=false;
   if(loom){
    const a=shuttleTrip;
    if(a&&(s.round!==a.round||s.phase!=='work'||s.picked!==a.color||s.filled[a.to]))shuttleTrip=null;
    if(shuttleTrip){
     a.left-=dt;const to=threads[a.to],u=clamp(1-a.left/.92),q=u*u*(3-2*u);
     pos={x:from.x+(to.x-from.x)*q+sin(q*PI)*.21*r.w,y:from.y+(to.y-from.y)*q+sin(q*PI)*44};
     travelling=true;
     for(let j=0;j<=10;j++){
      const v=q*j/10;
      points.push({x:from.x+(to.x-from.x)*v+sin(v*PI)*.21*r.w,y:from.y+(to.y-from.y)*v+sin(v*PI)*44})
     }
     if(a.left<=0){
      shuttleTrip=null;
      const cell=target.querySelector('[data-cell="'+a.to+'"]');
      if(cell&&s.picked===a.color&&!s.filled[a.to]){
       cell.click();
       if(s.filled[a.to]){
        s.needleBoard=s.round;s.helpers=(s.helpers||0)+1;
        flourish=.91;announce('나비와 한 칸 완성!',1.13)
       }
      }
     }
    }
    needle.disabled=!!shuttleTrip||s.needleBoard===s.round||s.phase!=='work';
    nameTag(needle,shuttleTrip?'날아가는 중':s.needleBoard===s.round?'도움 완료':'나비 바늘')
   }else if((stroke?.drag||lastTrace>0)&&way.length){
    points=way.slice(-13).map(aimOf).filter(Boolean);
    if(ribbon.end)points.push(ribbon.end);
    if(points.length){pos=points.at(-1);travelling=true}
   }else if(!s.pairs&&s.phase==='preview'){
    const dest=tiles[s.seq[s.flash]];
    if(dest){
     const u=clamp(1-s.delay/.84);
     pos={x:dest.x-dest.w*.29,y:dest.y-dest.h*.19+sin(u*PI)*5}
    }
   }
   if(flourish>0&&!reduced){
    const u=flourish/.91;pos.x+=sin(u*TAU)*unit*.19;pos.y+=.13*unit*sin(u*PI)
   }
   const size=clamp(unit/155,.58,1.46);
   swallow.position.set(pos.x,pos.y,355);
   swallow.scale.setScalar(size*(travelling?1.12:1));swallow.rotation.z=.28*sin(now*4.7);
   swallow.visible=loom||travelling||s.phase==='preview'||flourish>0;
   gleam.material.opacity=.57+.12*cos(now*6);
   fans[0].rotation.y=.53+.54*sin(now*15);fans[1].rotation.y=-fans[0].rotation.y;
   for(let i=0;i<stream.length;i++){
    const bar=stream[i],a=points[i],b=points[i+1];bar.visible=!!a&&!!b;
    if(!bar.visible)continue;
    bar.position.set(a.x,a.y,311);bar.scale.x=Math.hypot(b.y-a.y,b.x-a.x);bar.rotation.z=Math.atan2(b.y-a.y,b.x-a.x);
   }
   for(const [i,m] of motes.entries()){
    const q=(now*1.44+i*.137)%1,a=2.4*i;
    m.visible=!reduced&&swallow.visible&&(travelling||flourish>0||i<5);
    if(!m.visible)continue;
    m.position.set(pos.x+cos(a)*q*size*37,pos.y+(sin(a)*27-25)*q*size,361);
    m.rotation.z=now*3+a;m.scale.setScalar(size*3.6*(1-q))
   }
  }
  function tick(dt){
   if(!live)return;
   t+=dt;playing=reduced?0:t;
   bonusTick(dt);skill(dt);
   if(last!==target.firstElementChild||rebuild)layout();
   if(rebuild)return;
   draw+=dt;
   if(draw<.029&&t>0&&stamp)return;
   dt=draw;draw=0;stamp++;
   if(boost>0){boost-=dt;if(boost<=0)label.hidden=true}
   if(loom)showLoom(dt);
   else{
    showTablets(dt);
    const a=s.phase==='preview'&&!s.pairs?tiles[s.seq[s.flash]]:null;
    bubble.hidden=!a;
    if(a){
     const dim=clamp(min(a.w,a.h)*.258,22,42);
     if(bubble.textContent!==String(s.flash+1))bubble.textContent=s.flash+1;
     bubble.style.left=W*.5+a.x-a.w*.375+'px';bubble.style.top=H*.5-a.y-a.h*.377+'px';
     bubble.style.width=bubble.style.height=dim+'px';bubble.style.fontSize=Math.floor(dim*.64)+'px';
    }
   }
   if(wave>0){
    wave=max(0,wave-dt);const p=1-wave/.8;
    for(const q of embers){if(!q.visible)continue;
     const d=q.userData;
     q.position.set(d.x+p*d.dx,d.y+p*d.dy+sin(p*PI)*16,150);q.scale.setScalar((1-p)*d.sz);q.rotation.z=p*3;
    }
   }
   for(let i=0;i<wisps.length;i++){
    const q=wisps[i],d=q.userData;
    q.scale.setScalar(d.r*(1+.31*sin(d.sp*playing+i)));
    q.position.x=d.base+sin(playing*.52+i)*6;
    if(!reduced){q.position.y+=d.sp*dt;if(q.position.y>H*.5)q.position.y=-H*.5}
   }
   world.position.x=sin(playing*.56)*min(W*.01,7);
   for(let i=0;i<lights.length;i++)lights[i].material.opacity=.87+.11*sin(playing*4+i);
   sun.position.x=-3.9+sin(playing*.8)*1.14;
   scenic();lightPath(dt);present();weaveFlight(dt);perform(dt);
   handleBody(dt,stageView.unit);
   burnish.value=playing;noon?.update(playing);
   renderer.render(scene,camera);
  }
  tick(0);
  return {award,tick,destroy(){
   haloGuide.remove();endDirect();badge.removeEventListener('click',activate);call.remove();badge.remove();
   live=false;closePeak();noon?.dispose();stop.abort();observe.disconnect();clear();geom.forEach(g=>g.dispose());textures.forEach(g=>g.dispose());
   materials.forEach(m=>m.dispose());porcelain.dispose();scene.clear();style.remove();label.remove();bubble.remove();
  }};
 }
})();

