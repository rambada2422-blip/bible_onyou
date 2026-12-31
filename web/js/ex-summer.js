/* Clear summer skies. The live scene and its planar water share one UV mapping. */
(function(){
'use strict';
function asset(name) {
 const ref=getComputedStyle(document.documentElement).getPropertyValue('--bo-'+name).trim();
 return ref.replace(/^url\(\s*['"]?|['"]?\s*\)$/g,'').replace('../assets/','assets/');
}
const skies=new Map();
function warm(n){
 const name=[2,6,7].includes(n)?'summer-peaks':[4,8,9,10].includes(n)?'summer-storm':'summer-sky';
 const url=asset(name);
 if(!skies.has(name)){
  const img=new Image();img.src=url;
  skies.set(name,img);
  img.addEventListener('error',()=>{skies.delete(name)},{once:true});
 }
 return skies.get(name);
}
function sky(scene,camera,n){
 const T=window.THREE, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const node=new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
  depthWrite:false,depthTest:false,transparent:false,fog:false,toneMapped:false,
  uniforms:{skyRect:{value:new T.Vector4(0,0,1,1)},air:{value:null},summerLight:{value:1},clock:{value:0},heat:{value:n===3?.24:n===4?.27:n===8?.14:n===9?.5:0}},
  vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.9998,1.);}`,
  fragmentShader:`varying vec2 v;
    uniform sampler2D air;
    uniform vec4 skyRect;
    uniform float summerLight,heat,clock;
    void main(){
     vec2 st=skyRect.xy+v*skyRect.zw;
     vec3 rgb=texture2D(air,clamp(st,0.,1.)).rgb;
     float clouds=smoothstep(.5,.95,rgb.r);
     float light=1.+.016*sin(.45*clock+st.s*5.);
     rgb=rgb*light+vec3(.012,.013,.022)*clouds;
     rgb=mix(rgb,rgb*vec3(1.08,.89,.78)+vec3(.28,.064,.012)*max(0.,1.-st.t),heat);
     rgb=mix(vec3(.81,.938,.987),rgb,smoothstep(-.06,.085,st.t));
     gl_FragColor=vec4(rgb,summerLight);
    }`
 }));
 const U=node.material.uniforms;
 node.material.blending=T.CustomBlending;
 node.material.blendSrc=T.SrcAlphaFactor;
 node.material.blendDst=T.OneMinusSrcAlphaFactor;
 node.material.blendEquation=T.AddEquation;
 node.name='Onyou • Summer';node.frustumCulled=false;node.renderOrder=-411;node.visible=false;
 let active=true,loaded=false,t=0,fraction=({3:.30,6:.26,7:.30,8:.26,9:.36,10:.36})[n]||.45;
 const img=warm(n),tex=new T.Texture();
 function painted(){if(!active||!img.naturalWidth)return;tex.image=img;tex.needsUpdate=true;loaded=true;update(t)}
 if(!img.complete)img.addEventListener('load',painted,{once:true});
 tex.encoding=T.sRGBEncoding;tex.minFilter=T.LinearMipmapLinearFilter;
 U.air.value=tex;scene.add(node);if(img.complete)painted();
 function update(time){
  if(!active)return;
  node.visible=loaded&&U.summerLight.value>.001;
  if(!node.visible)return;
  t=Number.isFinite(time)?time:performance.now()/1000;
  const aspect=camera.aspect||Math.abs((camera.right-camera.left)/(camera.top-camera.bottom))||innerWidth/innerHeight;
  const w=tex.image.width/tex.image.height;
  const z=Math.min(.986,Math.max(.45,aspect/fraction/w*.95));
  const h=Math.min(.975,Math.max(.57,z*w*fraction/aspect));
  const flow=reduced?0:Math.sin(t*.042+n*1.39);
  const x=Math.min(1-z,Math.max(0,(1-z)*(.51+.065*flow)));
  const y=1-(1-h)*.32;
  U.skyRect.value.set(x,y-h/fraction,z,h/fraction);U.clock.value=reduced?0:t;
 }
 return {texture:tex,uniforms:U,get opacity(){return U.summerLight.value},set opacity(a){U.summerLight.value=Math.max(0,Math.min(1,a));node.visible=loaded&&a>.001},
  get fraction(){return fraction},set fraction(v){fraction=Math.max(.1,Math.min(1,v));update(t)},
  update,dispose(){if(!active)return;active=false;img.removeEventListener('load',painted);scene.remove(node);tex.dispose();node.geometry.dispose();node.material.dispose()}};
}
window.BOSummer={sky,warm};
})();
