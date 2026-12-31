/* 광야의 단봉낙타. 앞은 -Z, 네 발의 접지는 frame의 바닥을 따른다. */
(() => {
 'use strict';
 window.BOExpCamel=function(frame,friend,{T,shadow,reduce,companion=false}){
  const pi=Math.PI,tau=pi*2,S=Math.sin,C=Math.cos,clamp=x=>Math.max(0,Math.min(1,x));
  const tan=companion?0xdaaa71:0xc68752,warm=companion?0xeec787:0xd59858,sand=companion?0xffdfa1:0xf6c487,cream=0xf9dda3,dark=0x60301e,
        hair=0x98572c,hoof=0x41261a,ink=0x110f10,red=companion?0x107899:0xa42323,coral=companion?0x0fb1af:0xc94c32,
        blue=companion?0x2a215c:0x103442,teal=companion?0xb13351:0x0f7b7b,gold=0xe9a542,light=0xffe095;
  const group=(par,x=0,y=0,z=0)=>{const g=new T.Group();par.add(g);g.position.set(x,y,z);return g};
  const main=group(frame),body=group(main),neck=group(body,0,1.53,-.7),head=group(neck,0,1.19,-.67);
  // Keep the nap attached to each moving piece rather than to screen coordinates.
  // Mipmaps suppress the speckle and warp threads as the chase camera backs away.
  let seed=1179;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const fibers=new Uint8Array(128*128*4);
  for(let i=0;i<fibers.length;i+=4){
   const x=i/4%128,y=i>>9;
   fibers[i]=rand()*255;fibers[i+1]=rand()*255;
   fibers[i+2]=((x&1)===(y&1)?211:43)+rand()*22;fibers[i+3]=255;
  }
  const sheen={value:0};
  const grain=new T.DataTexture(fibers,128,128,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
  const skin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0xb59264,shininess:23});
  const bronze=new Set([gold,light]),dyed=new Set([coral,blue,red,teal]),slick=new Set([ink,0xffffff,0x572a12]);
  const finish=t=>bronze.has(t)?2:slick.has(t)?3:dyed.has(t)?1:t===dark||t===hoof?4:0;
  skin.onBeforeCompile=shader=>{
   shader.uniforms.otherSaddle={value:companion?1:0};shader.uniforms.nap={value:grain};shader.uniforms.sheen=sheen;
   shader.vertexShader='attribute vec3 camelSurface; varying vec3 vCamel, vNap;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vCamel=camelSurface;vNap=position;');
   shader.fragmentShader='uniform sampler2D nap;uniform float otherSaddle;uniform float sheen; varying vec3 vCamel, vNap;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 st=vec2(vNap.x*1.27+vNap.z*.81, vNap.y+.34*vNap.z-.14*vNap.x);
      vec3 coat=texture2D(nap,st*vec2(.78,.26)).rgb-.5;
      float spec=.025;
      if(vCamel.x<.5){
       vec2 m=texture2D(nap,st*vec2(.071,.047)).rg-.5;
       diffuseColor.rgb*=1.+.34*coat.r+.16*coat.g+.23*m.x+.12*m.y;
      }else if(vCamel.x<1.5){
       diffuseColor.rgb*=.97+.26*coat.b+.12*coat.g;
      }else if(vCamel.x<3.5){
       spec=vCamel.x<2.5?.61:1.05;
      }else if(vCamel.x<4.5){
       spec=.115;diffuseColor.rgb*=.97+.14*coat.r;
      }else{
       // Alternating lapis and garnet with a gold beaded piping and stepped inlay.
       vec2 uv=vCamel.yz;
       float hem=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
       float side=abs(uv.y-.5);
       vec2 tile=abs(vec2(fract(uv.x*6.)-.5,uv.y-.5));
       float lozenge=tile.x+tile.y*1.61;
       vec3 lapis=vec3(.012,.11,.184),ruby=vec3(.76,.024,.045);
       vec3 sun=vec3(1.,.707,.201),aqua=vec3(.014,.53,.54);
       if(otherSaddle>.5){ruby=vec3(.012,.416,.50);aqua=vec3(.739,.034,.163);lapis=vec3(.098,.025,.326);}
       vec3 weave=mix(lapis,aqua,.19+.15*sin(tile.x*32.));
       if(side<.29){
        if(lozenge<.469)weave=sun;
        if(lozenge<.398)weave=lapis;
        if(lozenge<.32)weave=mix(ruby,aqua,mod(floor(uv.x*6.),2.));
        if(lozenge<.146)weave=sun;
       }else{
        weave=ruby;
        float zig=abs(fract(uv.x*16.)-.5);
        if(abs(side-.354-.15*(zig-.25))<.019)weave=sun;
       }
       if(hem<.098)weave=hem<.02?sun:hem<.038?lapis:hem<.074?aqua:sun;
       if(abs(side-.292)<.016)weave=sun;
       float floss=texture2D(nap,uv*vec2(.61,.32)).b;
       diffuseColor.rgb=weave*(.953+.21*floss+.14*coat.g);
       if(weave.r>.92)spec=.38;

      }
    `)
    .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength=spec;')
    .replace('#include <envmap_fragment>',`#include <envmap_fragment>
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      if(vCamel.x>1.5 && vCamel.x<2.5){
       outgoingLight+=vec3(.41,.22,.05)*(.38+edge*edge);
       float stripe=pow(max(0.,dot(normal,normalize(vec3(.64,.46,.62)))),18.);
       outgoingLight+=stripe*vec3(.97,.84,.57);
       float gleam=max(0.,cos(vNap.x*12.3+vNap.z*5.7-vNap.y*8.4+sheen));
       outgoingLight+=pow(gleam,48.)*vec3(.86,.61,.31)*(1.-edge);

      }
      if(vCamel.x<.5) outgoingLight+=vec3(1.,.79,.52)*edge*edge*(.085+.23*length(outgoingLight));
    `);
  };
  const hinges=[],geos=[],sides=[-1,1],legs=[],reins=[],rider=friend.group;
  const shade=shadow(frame,0,-.12,1.35,3.16);
  main.scale.set(.935,1,.924);main.position.z=.188;
  body.add(rider);
  neck.scale.y=1.033;
  const color=new T.Color(),v=new T.Vector3(),rot=new T.Euler();
  // 관절이나 천 한 묶음마다 색을 정점에 넣어 한 번에 그린다.
  function part(parent,draw){
   const p=[],c=[],index=[],surface=[],points=[];
   let joint='';
   function mark(value){joint=value}
   function point(x,y,z,tint,k=1,cloth=finish(tint),u=0,w=0){
    if(joint==='ears'||joint==='mane'||joint==='gems'&&y<.48)points.push({x,y,z,name:joint,index:p.length/3});
    p.push(x,y,z);color.set(tint);
    c.push(color.r*k,color.g*k,color.b*k);surface.push(cloth,u,w);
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
    const radius=Math.max(w,h,d);
    if(radius<.054){n=Math.min(n,6);m=Math.min(m,4)}
    else if(radius<.125){n=Math.min(n,9);m=Math.min(m,5)}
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

   // Tapered locks along the silhouette. Their bases sink inside the neck and crown.
   function tuft(t,x,y,z,dx,dy,dz,r){
    const a=p.length/3;
    for(let i=0;i<4;i++)point(x+r*C(i*pi*.5),y,z+r*S(i*pi*.5),t,.75+.17*i);
    point(x+dx,y+dy,z+dz,t,1.12);
    for(let j=0;j<4;j++)index.push(a+j,a+4,a+(j+1)%4);
   }
   function rug(map){
    strip(29,13,(i,j)=>{
     const u=i/28,t=j/12;
     point(...map(2*u-1,t),red,1,5,u,t);
    },false);
   }
   draw(oval,loft,cord,tuft,rug,mark,strip,point);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
   g.setAttribute('camelSurface',new T.Float32BufferAttribute(surface,3));
   if(points.length&&!(reduce===true||reduce?.matches)){
    const attr=g.getAttribute('position');attr.setUsage(T.DynamicDrawUsage);
    hinges.push({attr,points});
   }
   g.setIndex(index);g.computeVertexNormals();geos.push(g);
   const m=new T.Mesh(g,skin);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  part(body,(o,l,r,tuft,rug)=>{
   l(tan,[[1.13,1.47,.01,.04],[1.09,1.48,.21,.26],[.96,1.49,.36,.4],[.72,1.54,.46,.51],
    [.47,1.57,.49,.59],[.24,1.57,.51,.61],[0,1.52,.51,.57],[-.38,1.47,.48,.53],[-.68,1.46,.44,.48],
    [-.9,1.48,.34,.39],[-1.01,1.51,.14,.23],[-1.04,1.51,.01,.03]],false,24);
   o(warm,0,2.07,.552,.39,.457,.361,-.22,0,0,17,12);
   o(0xbb7439,0,2.392,.517,.219,.146,.197,-.21);
   for(let k=0;k<82;k++){const x=(rand()-.5)*.359,z=(rand()-.5)*.314;
    tuft(k%2?hair:0xba713b,x,2.511-2.5*x*x-2*z*z,.503+z,.072*x,.046+.041*rand(),.078,.038);
   }

   o(sand,0,1.13,-.1,.39,.141,.68);
   // 뒷안장 아래를 덮는 직물과 좌우 베틀 무늬
   o(dark,0,1.87,.04,.475,.266,.712);
   o(blue,0,2,.07,.467,.174,.56);
   o(dark,0,2.13,-.09,.42,.106,.47);
   o(hair,0,2.24,.31,.355,.095,.114);
   o(gold,0,2.257,.34,.351,.05,.095);
   o(dark,0,2.221,-.47,.36,.095,.083);
   o(hair,0,2.194,-.41,.313,.099,.15);
   o(gold,0,2.262,-.466,.289,.059,.056);
   o(blue,0,1.336,-.733,.344,.214,.264);
   for(let j=0;j<6;j++){
    const i=j-2.5;
    o(j%2?teal:coral,i*.093,1.153+.014*i*i,-.892+.009*i*i,.05,.091,.041,.11,0,-.062*i,8,5);
    o(gold,i*.093,1.201+.014*i*i,-.923+.009*i*i,.039,.039,.039,0,0,0,8,5);
   }
   // Match the rear panel to each saddle skirt along their shared bent seam.
   function sidePanel(u,t,s){
    const x=.565-.101*(1-t)**3+.017*S(t*pi)+.009*S(15*u+.8*t);
    return [s*x,2.079-.754*t+.088*u*u*t-.05*u*u*(1-t),.098+u*(.63+.034*t)];
   }
   function backPanel(u,t){
    const [x,y,z]=sidePanel(1,t,1);
    const b=u*u,lip=.904+.315*S(t*1.46)+.007*C(16*u+2.4*t);
    return [u*x,y+.095*(1-b),lip+(z-lip)*(.43*b+.57*b*b)];
   }
   for(const s of sides){
    o(tan,s*.266,1.404,.646,.212,.339,.326,.18);
    o(warm,s*.265,1.424,-.61,.197,.357,.274,-.16);
    rug((u,t)=>sidePanel(u,t,s));
    for(const t of [0,.966]){
     const pts=[];
     for(let k=-8;k<=8;k++)pts.push(sidePanel(k/8,t,s));
     r(t?gold:dark,t?.011:.027,pts,6);
    }
    r(dark,.029,[[s*.349,2.13,.472],[s*.49,1.943,.541],[s*.563,1.762,.58],[s*.605,1.54,.632],[s*.58,1.397,.688]]);
    r(dark,.034,[[s*.341,2.119,-.421],[s*.503,1.939,-.431],[s*.587,1.601,-.493],[s*.498,1.344,-.521],[s*.322,1.199,-.5]]);
    for(const z of [-.47,.603])o(gold,s*.593,1.647,z,.026,.04,.041,0,0,0,8,4);
    const seam=[];
    for(let i=0;i<=9;i++)seam.push(sidePanel(1,i/9,s));
    r(dark,.019,seam,6);
    for(let i=0;i<6;i++){
     const [x,y,z]=backPanel(s*(i+.5)/6,1);
     o(gold,x,y,z,.021,.022,.018,0,0,0,7,5);
    }
   }
   rug(backPanel);
   for(const t of [.055,.979]){
    const pts=[];
    for(let k=-9;k<=9;k++)pts.push(backPanel(k/9,t));
    r(t>.5?gold:dark,.017,pts,6);
   }
   // Three layers of a gilded sun disk and cloisonné fan, keyed to the blanket curve.
   const disk=(x,y,z,size)=>{
    for(const [k,t,dep] of [[1,blue,.016],[.935,gold,.024],[.817,red,.029],[.703,light,.033],[.57,teal,.043],[.336,gold,.051],[.204,coral,.059]]){
     o(t,x,y,z+dep,size*k,size*k,dep*.45,0,0,0,18,6);
    }
    for(let n=0;n<12;n++){
     const a=n*pi/6;
     o(n%2?gold:light,x+C(a)*size*.735,y+S(a)*size*.735,z+.056,.013,.013,.012,0,0,0,6,4);
    }
   };
   for(const side of sides){
    for(let j=0;j<6;j++){
     const x=side*(.117+.062*j),y=1.827+.017*j,z=1.18-.016*j-.004*j*j;
     const angle=side*(.51+.036*j);
     o(gold,x,y,z,.056,.151,.042,0,side*.26,angle,9,6);
     o(j%3===0?red:j%3===1?teal:blue,x,y,z+.027,.036,.122,.031,0,side*.26,angle,8,5);
     o(light,x-side*.062,y+.12,z+.033,.018,.017,.018,0,0,0,6,4);
    }
    // Raised sunbursts on the saddle skirts.
    for(const [y,z,size] of [[1.76,.312,.157],[1.77,-.307,.117]]){
     for(const [k,t,x] of [[1,blue,.604],[.91,gold,.621],[.734,red,.638],[.55,light,.655],[.402,teal,.67]]){
      o(t,side*x,y,z,.025,size*k,size*k,0,0,0,13,8);
     }
     for(let i=0;i<8;i++){
      const a=i*pi/4;
      o(light,side*.654,y+C(a)*size*.802,z+S(a)*size*.802,.014,.016,.015,0,0,0,6,4);
     }
    }
    for(let j=-3;j<=3;j++){
     const [x,y,z]=sidePanel(j/3,.98,side);
     o(gold,x,y,z,.018,.023,.024,0,0,0,7,5);
    }
    const chain=[];
    for(let k=0;k<=16;k++){
     const u=k/16,x=side*(.092+.397*u),z=1.276-.076*u-.24*u**3,y=1.746-.113*S(pi*u);
     chain.push([x,y,z]);
     if(k%4===1)o(k%8===1?gold:teal,x,y-.04,z,.026,.054,.026,0,0,0,7,5);
    }
    r(gold,.012,chain,6);
   }
   disk(0,1.876,1.199,.191);
   // Blankets rolled tightly behind the rider, caught by two broad leather keepers.
   const roll=[];
   for(let k=-6;k<=6;k++)roll.push([.064*k,2.167-.0028*k*k,.946-.0041*k*k,.074]);
   r(blue,.07,roll,14);
   for(const s of sides){
    const end=roll[s===1?12:0];
    o(teal,...end.slice(0,3),.02,.073,.074,0,0,0,10,6);
    const pts=[];
    for(let j=0;j<=20;j++){
     const a=.63*j,radius=.057-.0023*j;pts.push([s*.405,end[1]+C(a)*radius,end[2]+S(a)*radius]);
    }
    r(sand,.004,pts,4);
    const x=s*.252;
    r(dark,.026,[[x,2.156,.747],[x,2.212,.865],[x,2.157,.953],[x,2.105,.943],[x,2.004,1.017],[x,1.938,1.055]]);
    o(gold,x,2.093,.956,.032,.029,.019,0,0,0,8,5);
   }
  });
  part(neck,(o,l,r,tuft,rug,mark)=>{
   l(warm,[[0,-.269,.292,.276,tan],[-.183,-.169,.331,.393,tan],[-.358,-.043,.302,.391],
    [-.536,.126,.268,.375],[-.675,.272,.224,.323],[-.76,.46,.2,.259],
    [-.797,.601,.179,.222],[-.806,.779,.163,.181],[-.78,.938,.147,.161],
    [-.722,1.052,.143,.158],[-.668,1.152,.143,.157],[-.653,1.254,.06,.11]],true,22);
   const mane=[[.191,-.192],[.321,-.376],[.48,-.516],[.652,-.596],[.787,-.623],[.957,-.612],[1.146,-.519]];
   r(hair,.039,mane.map(([y,z])=>[0,y,z]));
   mark('mane');
   for(let j=0;j<mane.length-1;j++){
    const [y,z]=mane[j],[b,c]=mane[j+1];
    for(let k=0;k<15;k++){
     const f=rand();
     tuft([hair,0x995327,0xb97535,0xda944e][k%4],(rand()-.5)*.126,y+(b-y)*f,z+(c-z)*f-.027,
      .054*(rand()-.5),.073+rand()*.036,.081+rand()*.033,.028+rand()*.022);
    }
   }
   mark('');
   for(let j=0;j<70;j++){
    const f=rand();
    tuft(j%2?0x8c4e2c:0xb06d35,(rand()-.5)*.136,-.133+f*.36,-.521-.402*f,
     (rand()-.5)*.038,-.09-rand()*.139,.037+rand()*.087,.028);
   }
   function necklace(y,w,h,t,width){
    const pts=[];
    for(let i=0;i<=24;i++){
     const b=i*pi/12;
     pts.push([C(b)*w,y+.036*S(b),-.77+S(b)*h]);
    }
    r(t,width,pts);
   }
   necklace(.51,.2,.25,blue,.033);
   necklace(.476,.205,.258,gold,.012);
   necklace(.54,.205,.246,teal,.014);
   mark('gems');
   // Three separate strands, standing collar and sun pendants.
   for(const [y,w,h,col] of [[.717,.182,.203,gold],[.669,.191,.211,blue],[.622,.201,.223,teal],[.58,.207,.235,gold]]){
    const cord=[];
    for(let j=0;j<=24;j++){const a=j*pi/12;cord.push([w*C(a),y+.051*S(a),-.794+h*S(a)])}
    r(col,.027,cord,7);
   }
   for(let j=-6;j<=6;j++){
    const a=j*.242,x=.258*S(a),z=-.776-.296*C(a),y=.415-.092*C(a);
    const k=Math.abs(j)%3;
    r(gold,.01,[[.214*S(a),.51-.061*C(a),-.782-.264*C(a)],[x,y+.042,z],[x,y,z]],5);
    o(gold,x,y,z,.046,.075,.042,0,0,0,8,6);
    o(k===0?teal:k===1?red:blue,x+.021*S(a),y,z-.024*C(a),.036,.061,.038,0,0,0,8,6);
    o(light,x,y-.078,z,.016,.021,.018,0,0,0,6,4);
   }
   for(const s of sides){
    for(const [n,col,x] of [[1,gold,.223],[.83,red,.242],[.71,light,.249],[.55,teal,.266],[.29,gold,.283]]){
     o(col,s*x,.555,-.815,.023,.108*n,.108*n,0,0,0,10,7);
    }
   }
   mark('');
  });
  part(head,(o,l,r,tuft,rug,mark)=>{
   // A single tapered profile from the rear of the skull to the split upper lip.
   l(warm,[[.195,.013,.033,.043],[.155,.031,.119,.141],[.079,.044,.159,.188],
    [-.022,.051,.184,.192],[-.099,.051,.189,.181],[-.149,.044,.18,.168],
    [-.226,.02,.152,.141],[-.303,.002,.133,.123],[-.381,-.016,.133,.122],
    [-.433,-.036,.145,.124,sand],[-.514,-.057,.155,.121,sand],
    [-.562,-.079,.131,.091,sand],[-.597,-.105,.077,.055,sand],[-.609,-.118,.016,.009,sand]],false,22);
   l(cream,[[.065,-.032,.069,.065],[-.008,-.072,.135,.103],
    [-.111,-.092,.156,.099],[-.228,-.102,.138,.076],[-.362,-.134,.112,.056],
    [-.467,-.162,.132,.059],[-.533,-.167,.1,.047],[-.575,-.167,.058,.031],
    [-.583,-.165,.012,.014]],false,18);
   for(const s of sides){
    mark('ears');
    o(tan,s*.119,.184,.088,.053,.118,.05,.474,0,-s*.383,12,9);
    o(0x8c5640,s*.128,.208,.063,.037,.083,.032,.474,0,-s*.383,10,6);
    for(let j=0;j<7;j++)tuft(j%2?cream:sand,s*(.122+.029*rand()),.239,.076+.046*rand(),
     s*.03,.055+.028*rand(),.04,.012);
    mark('');
    // Almond eyelids, amber iris, moist cornea, individual guard hairs.
    o(0xa46439,s*.171,.086,-.107,.033,.064,.079,-.173,-s*.26);
    o(0x572a12,s*.189,.079,-.115,.023,.037,.054,-.134,-s*.28);
    o(ink,s*.198,.079,-.123,.019,.028,.039,-.096,-s*.34);
    o(0xffffff,s*.213,.09,-.138,.0045,.006,.009,0,0,0,8,5);
    r(hoof,.008,[[s*.194,.088,-.051,.004],[s*.208,.11,-.099],[s*.2,.11,-.126],[s*.187,.091,-.157],[s*.175,.063,-.181,.003]],6);
    r(sand,.009,[[s*.189,.076,-.063,.005],[s*.199,.049,-.102],[s*.191,.048,-.129],[s*.176,.061,-.169,.005]],6);
    for(let j=0;j<8;j++){
     const f=j/7,x=s*(.203-.021*f*f),y=.113-.029*(f-.31)**2,z=-.077-.075*f;
     r(ink,.0038,[[x,y,z],[x+s*.02,y+.008,z+.005],[x+s*.036,y+.019+rand()*.015,z+.019,.0008]],4);
    }
    o(warm,s*.16,.149,-.094,.039,.036,.086,-.21,-s*.31,s*.12);
    // The nostril is a long closed crescent set into the lip pad.
    o(sand,s*.066,-.115,-.548,.088,.058,.074,-.236,s*.168);
    o(hoof,s*.123,-.048,-.551,.022,.016,.057,.191,-s*.875,s*.3);
    r(cream,.009,[[s*.09,-.041,-.591],[s*.129,-.029,-.556],[s*.153,-.049,-.51,.007]],6);
    r(hoof,.0065,[[0,-.158,-.586],[s*.062,-.17,-.585],[s*.106,-.17,-.552],[s*.143,-.155,-.507],[s*.146,-.122,-.454],[s*.129,-.101,-.394,.002]]);
    for(let j=0;j<10;j++){
     const z=-.512-rand()*.05,x=s*(.144+.52*(z+.529)),y=-.086-rand()*.046;
     r(j%2?hoof:cream,.0021,[[x,y,z],[x+s*.038,y-.018-rand()*.038,z-.029,.0007]],4);
    }
    // Double cheek straps connect a brass bit ring to the near hand.
    for(const [w,t] of [[.017,dark],[.011,red]])r(t,w,[
     [s*.098,.168,.121],[s*.177,.095,.054],[s*.184,-.022,-.058],
     [s*.158,-.092,-.165],[s*.157,-.118,-.273],[s*.143,-.079,-.341]]);
    const ring=[];
    for(let k=0;k<=14;k++)ring.push([s*.166,-.106+.037*S(k*pi/7),-.287+.037*C(k*pi/7)]);
    r(gold,.008,ring,6);
    for(let j=0;j<3;j++)o(gold,s*.178,.061-.069*j,.026-.096*j,.013,.013,.011,0,0,0,7,5);
   }
   for(const s of sides){
    r(gold,.014,[[s*.172,.133,.028],[s*.131,.192,-.126],[s*.074,.168,-.218],[0,.13,-.253]]);
    for(let i=0;i<6;i++){
     o(i%2?gold:teal,s*(.156-i*.026),.156+.031*S(i*.77),-.08-.032*i,.018,.025,.021,0,0,0,7,4);
    }
    for(let i=0;i<3;i++)o(i%2?red:gold,s*(.202-i*.016),.036-.056*i,-.017-.055*i,.027,.031,.026,0,0,0,7,5);
   }
   o(gold,0,.138,-.254,.066,.072,.024,.38,0,0,12,8);
   o(teal,0,.142,-.274,.043,.053,.017,.38,0,0,12,8);
   r(hoof,.005,[[0,-.073,-.593],[0,-.115,-.61],[0,-.153,-.595]]);
   for(const [t,z,w] of [[dark,-.349,.022],[red,-.35,.017],[gold,-.374,.005],[gold,-.324,.005]]){
    const pts=[];
    for(let k=0;k<=24;k++){
     const a=k*pi/12;
     pts.push([.14*C(a),-.041+.163*S(a),z-.019*S(a)]);
    }
    r(t,w,pts);
   }
   for(let i=0;i<61;i++){
    const x=(rand()-.5)*.184,z=.054-rand()*.202;
    tuft(i%3===0?hair:0xb57238,x,.198-.9*x*x-.63*(z+.051)**2,z,
     -.021+rand()*.038,.039+rand()*.057,.042+rand()*.05,.026);
   }
  });
  const tail=group(body,0,1.438,1.062),tassels=group(body,0,1.34,.09);
  part(tail,(o,l,r)=>{
   r(hair,.041,[[0,0,0,.068],[0,-.12,.107,.051],[0,-.32,.156,.038],[0,-.50,.182,.032],[0,-.61,.209,.037]]);
   o(hoof,0,-.645,.215,.054,.126,.059,-.18);
   for(let i=0;i<27;i++){const x=(rand()-.5)*.102;
    r(i%3?dark:hair,.008,[[x,-.595,.216+.037*C(i)],[x*1.15,-.746,.254+.028*C(i)],[x*1.46,-.75-.13*rand(),.298+.028*C(i),.001]],4);
   }
   for(const s of sides)o(dark,s*.037,-.697,.219,.034,.114,.041,-.2,0,s*.32,8,5);
  });
  part(tassels,(o,l,r)=>{
   for(const s of sides)for(let j=-2;j<=2;j++){
    const x=s*.573,z=.24*j;
    const high=.011*j*j;
    r(j%2?teal:coral,.031,[[x,.033+high,z,.017],[x,-.039+high,z,.03],[x,-.152+high,z,.056],[x,-.16+high,z,.001]]);
    o(gold,x,-.03+high,z,.038,.039,.039,0,0,0,8,5);
    const u=(j+2.5)*.2,b=u*u,l=1.217-.455*(.43*b+.57*b*b)-.09;
    const xx=s*u*.566,h=.134-.095*b;
    r(j%2?teal:red,.018,[[xx,h,l,.016],[xx,h-.083,l+.02,.041],[xx+.014,h-.147,l+.056,.006]],6);
    o(gold,xx,h-.045,l+.022,.022,.026,.024,0,0,0,6,4);
   }
  });
  for(const s of sides)for(const fore of [true,false]){
   const upper=group(main),lower=group(main),pad=group(main);
   const leg={s,fore,upper,lower,pad};
   legs.push(leg);
   part(upper,(o,l)=>{
    l(tan,[[0,-1,.073,.074],[0,-.79,.08,.098],[fore ? 0.02:-.038,-.59,.117,.151],
     [fore ? 0.016:-.03,-.36,.161,.213,warm],[0,-.11,.168,.215,warm],[0,.101,.124,.157],[0,.18,.02,.03]],true,12);
    o(0xaf713f,0,-.979,0,.088,.12,.096);
   });
   part(lower,(o,l)=>{
    l(tan,[[0,-1,.07,.081,dark],[0,-.83,.067,.076],[0,-.42,.061,.071,warm],[0,-.19,.078,.09],[0,0,.081,.086]],true,10);
    o(0x925331,0,-.948,0,.072,.1,.079);
    o(0xb87743,0,-.79,0,.069,.069,.078);
   });
   part(pad,(o,l)=>{
    o(hoof,0,-.039,-.035,.106,.066,.169);
    o(hair,0,.013,-.02,.106,.094,.124);
    for(const k of sides)o(0xbf8054,k*.052,-.026,-.131,.054,.051,.076,.14,-k*.075,0,8,5);
   });
  }
  const rope=new T.CylinderGeometry(.011,.011,1,6),leather=new T.MeshLambertMaterial({color:0x763422});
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
  function mount(dt,sway,pulse,air,turn,fast,glance,pose,brace,bank){
   friend.update(dt,0);
   parts.rig.position.y=0;
   rider.position.set(.015*sway-.09*pose,2.287-parts.legs[0].hip.position.y*scale-.012*pulse+.04*air+.232*pose-.037*brace,-.079-.066*pose);
   parts.chest.rotation.set(.218+fast*.158+.042*pulse+.113*air-.39*pose+.31*brace,.04*turn+.91*pose,-.09*turn-.023*sway+.19*pose);
   parts.head.rotation.set(-.157-.099*fast-.077*air+.095*glance-.12*pose-.16*brace,.63*glance*(1-pose)-.176*turn+.96*pose,-.064*turn+.028*sway+.068*glance-.16*pose);
   parts.chest.rotation.z+=bank*.31;parts.chest.rotation.y-=bank*.32;parts.head.rotation.y-=bank*.26;
   for(const {hip,knee,foot,side} of parts.legs){
    hip.visible=true;
    hip.rotation.set(-.56-.043*air+.25*pose,0,side*(1.226-.31*pose),'ZXY');
    knee.quaternion.copy(hip.quaternion).invert().multiply(rotQ.setFromEuler(rot.set(.143+.052*pulse+.16*air,0,side*.148)));
    foot.rotation.set(-.075,-side*.077,0);
   }
   for(const {arm} of reins){
    const reach=arm.side>0?pose:0;
    arm.sh.rotation.set(-.581-.044*fast+.043*pulse+.93*reach,0,arm.side*(.184+1.96*reach));
    arm.el.rotation.set(-1.264-.083*pulse+.985*reach,0,-arm.side*.32);
    const tug=Math.max(0,-bank*arm.side);
    arm.sh.rotation.x+=tug*.61;arm.el.rotation.x-=tug*.47;
    arm.sh.rotation.z+=tug*.42*arm.side;
    arm.wr.rotation.set(.11,0,0);arm.wr.scale.setScalar(1);
   }
   body.updateWorldMatrix(true,false);inv.copy(body.matrixWorld).invert();
   head.updateWorldMatrix(false,false);
   // Transfer the slack rein into the planted hand before raising the other arm.
   const planted=reins.find(({arm})=>arm.side<0);
   if(pose>0){
    planted.arm.wr.updateWorldMatrix(true,false);
    planted.start.set(0,-.051,0).applyMatrix4(planted.arm.wr.matrixWorld).applyMatrix4(inv)
   }
   for(const {arm,bits,start,mid,low,end} of reins){
    arm.wr.updateWorldMatrix(true,false);
    start.set(0,-.051,0).applyMatrix4(arm.wr.matrixWorld).applyMatrix4(inv);
    if(pose>0&&arm.side>0)start.lerp(planted.start,Math.min(1,pose*2.5));
    end.set(-arm.side*.17,-.104,-.267).applyMatrix4(head.matrixWorld).applyMatrix4(inv);
    mid.copy(start).lerp(end,.38);mid.y-=.111+.025*pulse;mid.x-=arm.side*.058;
    low.copy(start).lerp(end,.74);low.y-=.086+.02*pulse;low.x-=arm.side*.041;
    tie(bits[0],start,mid);tie(bits[1],mid,low);tie(bits[2],low,end);
   }
  }
  // The long scarf, a second silk tail, and split coat hem share one draw call.
  const palette=friend.id==='hyu'?[teal,0xf2b82f,0x164a44]:friend.id==='onwoo'?[0x174282,red,0x13295e]:[0xdb1a31,teal,0xa62322];
  const neckRoot=new T.Vector3(),beltRoot=new T.Vector3(),pack=parts.chest.getObjectByName('trio-pack');
  const hairMesh=parts.core.head.frame.children[2];
  const strips=18,across=9,cloth=[],collar=[];
  const silk=part(body,(o,l,r,tuft,rug,mark,strip,point)=>{
   for(let k=0;k<4;k++){
    strip(across,strips+1,(i,j)=>{
     const u=i/4-1,t=j/strips,edge=Math.abs(u);
     const thread=edge===1||j===strips-2?gold:edge>.5?palette[Math.min(k,2)]:j===strips-4?light:palette[Math.min(k,2)];
     point(u*.14,2.89,k*.1+t,thread,1,bronze.has(thread)?2:1);
     if(!i)cloth.push({t,k});
    },false);
   }
   // Anchor the scarf in a folded knot encircling the shoulders.
   strip(21,5,(i,j)=>{
    const a=i*tau/21,k=j*.25,w=.184-.078*k+.008*S(4*a);
    const x=w*C(a),y=-.122+.105*k+.023*S(a*2),z=.013+w*S(a)*.87;
    collar.push([x,y,z]);
    point(x,y,z,j===0?gold:palette[0],1,j===0?2:1);
   });
  });
  silk.frustumCulled=false;
  const silkVertices=silk.geometry.getAttribute('position');
  silkVertices.setUsage(T.DynamicDrawUsage);
  const silkNormals=silk.geometry.getAttribute('normal');
  silkNormals.setUsage(T.DynamicDrawUsage);
  const prevLean={x:0,v:0},lift={x:0,v:0},flutter={x:0,v:0};
  function spring(state,target,dt,strength){
   const steps=Math.ceil(dt/.016);
   for(let i=0;i<steps;i++){
    const h=dt/steps;
    state.v+=((target-state.x)*strength-1.43*Math.sqrt(strength)*state.v)*h;
    state.x+=state.v*h;
   }
   return state.x;
  }
  function silkMotion(dt,t,air,turn,fast,pulse,soft){
   const moving=soft===1;
   const wind=moving?t:0;
   const hitch=spring(lift,air,dt,84),bend=spring(prevLean,turn,dt,67);
   const lash=spring(flutter,pressure,dt,49),kick=moving?(air-hitch)*.53:0;
   const yaw=moving?(.43*bend+.106*turn):0;
   const drag=moving?lash:0;
   sheen.value=wind*3.4+(moving?1.35*drag:0);
   if(pack){
    pack.rotation.x+=moving?-.062*pulse-.14*kick:0;
    pack.rotation.z+=moving?.108*(bend-turn)+.037*C(wind*8):0;
    pack.position.y+=moving?friend.size.height*(.006*pulse-.029*kick):0;
   }
   if(hairMesh){
    hairMesh.rotation.x=moving?.047*S(wind*9)+.15*kick+.077*drag:0;
    hairMesh.rotation.z=moving?.101*(bend-turn)+.028*S(13*wind):0;
   }
   parts.chest.updateWorldMatrix(true,false);
   neckRoot.copy(parts.head.position).applyMatrix4(parts.chest.matrixWorld).applyMatrix4(inv);
   beltRoot.set(0,0,0).applyMatrix4(parts.chest.matrixWorld).applyMatrix4(inv);
   let index=0;
   for(const {k,t:q} of cloth){
    const sign=k%2?1:-1,top=k<2;
    const root=top?neckRoot:beltRoot,span=k===0?1.74:k===1?1.29:.65;
    const a=wind*(10.1+drag*1.6)-q*7.35+sign*1.9;
    const wave=S(a),width=top?(k===0?.117:.084):.091;
    const sweep=sign*(top?.113+.38*S(q*2.42):.178+.278*q);
    const rise=top?-.051+.052*S(4*q)-(k===0?.392:.301)*q:-.051-.167*q;
    const amp=top?.159:.069;
    const drift=moving?.163*wave:0;
    const x=root.x+sweep+q*(top?yaw+drift+(k===0?-.258:.035)*q:.57*yaw+drift*.34);
    const y=root.y+rise+q*((moving?amp*C(a):0)+.226*drag-kick*.62);
    const z=root.z+(top?.05:.073)+q*span;
    const curl=q**8;
    for(let j=0;j<across;j++){
     const u=j*.25-1;
     silkVertices.setXYZ(index++,
      x+.058*q*u+.047*wave*u,
      y+width*u*(.995+.19*wave)-.021*S(pi*u),
      z-.091*(1-Math.abs(u))*curl+.023*u*wave);
    }
   }
   for(const [x,y,z] of collar)silkVertices.setXYZ(index++,neckRoot.x+x,neckRoot.y+y,neckRoot.z+z);
   silkVertices.needsUpdate=true;
   silk.geometry.computeVertexNormals();
   // Lightweight secondary motion is limited to marked wisps, ears and pendants.
   for(const {attr,points} of hinges){
    for(const v of points){
     let x=v.x,y=v.y,z=v.z;
     if(v.name==='ears'){
      const side=x>0?1:-1,w=clamp((y-.144)*6);
      const flick=clamp((S(wind*3.64+side*.49)-.66)*3);
      z+=w*(.077*flick+.042*drag-.062*kick);
      x+=side*w*(.041*flick+.017*drag);
      y-=w*.024*flick;
     }else if(v.name==='mane'){
      const w=clamp((z+.89-.5*(y-.69)**2)*3.1);
      x+=w*(.059*S(19*wind-9*y)+.109*(turn-bend));
      z+=w*(.046*S(11*wind-y*8)+.074*drag);
     }else{
      const w=clamp((.472-y)*4.7);
      x+=w*(.027*S(14*wind+6*x)+.081*(turn-bend));
      z+=w*(.044*S(11*wind+5*x)+.056*drag);
      y+=w*(.019*pulse+.058*kick);
     }
     attr.setXYZ(v.index,x,y,z);
    }
    attr.needsUpdate=true;
   }
  }

  const rotQ=new T.Quaternion();
  let phase=.17,drive=0,pressure=0;
  function update(dt,speed,jump,lean,boost,t,motion,bank=0){
   const fast=clamp((speed-8)/24),air=clamp(jump/.79),soft=(reduce===true||reduce?.matches) ? 0.29:1;
   drive+=(Math.min(1,Math.max(-1,lean/22))-drive)*(1-Math.exp(-dt*9));
   pressure+=((boost?1:0)-pressure)*(1-Math.exp(-dt*7));
   const run=clamp((speed-9)/5+.42*pressure);
   const pose=(motion?.coil||0)*soft,brace=(motion?.shock||0)*soft,reach=(motion?.wave||0)*soft;
   phase=(phase+dt*(1.55+.71*fast+.22*pressure)*(1-air*.78))%1;
   const a=phase*tau,sway=S(a)*soft,pulse=(S(a*2-.81)+.34*run*C(a-.21))*soft*(1-air),bob=.048*pulse-.179*brace;
   body.position.set(.018*sway,bob,0);
   body.rotation.set((.033*C(a*2)+run*.046*S(a))*soft-.064*air+.48*reach-.128*brace,0,.017*sway+.082*pose-.055*drive*soft);
   neck.rotation.set(-.107-.17*fast+.037*sway-.096*pressure+.094*air-.242*reach+.194*brace,.318-.153*drive+.048*sway,.104+.031*drive);
   head.rotation.set(-.024+.019*pulse-.055*fast+.025*pressure,-.144-.124*drive+.086*soft*S(2.71*t),-.084+.021*sway);
   bank*=soft;neck.rotation.y-=.25*bank;head.rotation.y-=.16*bank;
   tail.rotation.set(-.247-.198*fast+.123*pulse-.232*air,0,.33*sway+.228*S(t*2.7)*soft+.35*prevLean.x*soft);
   tassels.rotation.x=-.029-.037*fast+.042*soft*S(2*a-.44);
   if(shade)shade.visible=jump<.04;
   for(const {s,fore,upper,lower,pad} of legs){
    // At speed the two rear legs drive, the forelegs catch and a suspension phase follows.
    const pace=(s<0 ? .5:0)+(fore ? .113:0),gallop=(s<0 ? .149:0)+(fore ? .11:.604);
    const f=(phase+pace+(gallop-pace)*run)%1,contact=.423-.19*run-.04*fast;
    const travel=clamp((f-contact)/(1-contact)),swing=S(pi*travel);
    const reach=(.435+.166*fast+.088*run)*(f<contact?2*f/contact-1:C(pi*travel));
    const z=fore?-.657:.699,x=s*(fore ? .259:.272)+body.position.x*.8;
    const hip=1.435+bob-z*body.rotation.x;
    const footY=.107+swing*(.272+.124*fast+run*(fore?.074:.032))*(1-air)+air*(fore ? 0.58:.32)+pose*(fore?.13:.21);
    const delta=(1-air)*reach+air*(fore ? 0.186:.43)-.53*reach+(fore?-.114:.121)*pose;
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
   const glance=soft===1?clamp(1-(t-.57)/1.06):0;
   mount(dt,sway,pulse,air,drive,fast,glance*glance*(3-2*glance),pose,brace,bank);
   silkMotion(dt,t,air,drive,fast,pulse,soft);
  }
  update(0,8,0,0,false,0);
  return {update,destroy(){
   if(hairMesh)hairMesh.rotation.set(0,0,0);
   for(const iron of irons)iron.parent.remove(iron);
   for(const p of Object.values(parts.props))p.visible=true;
   frame.add(rider);frame.remove(main);if(shade)frame.remove(shade);
   for(const g of geos)g.dispose();skin.dispose();grain.dispose();leather.dispose();
  }};
 };
})();
