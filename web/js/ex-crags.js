/* Weathered Nubian sandstone. Bake into the race's existing mesh and stone atlas. */
(function(){
 'use strict';
 window.BOExpCrags=function(){
  function bind(xyz,rgb,areas){
   return function crag(kind,color,x,y,z,width,height,depth,turn=0){
    const hazard=kind==='hazard',far=kind==='far';
    let seed=(Math.imul(Math.round(x*739+depth*103),156391)+
      Math.imul(Math.round(z*217+height*499),72431)+Math.round(width*1841))>>>0;
    function rand(){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     return seed/4294967296;
    }
    const sym=()=>rand()*2-1;
    const cs=Math.cos(turn),sn=Math.sin(turn);
    const r=(color>>16&255)/255,g=(color>>8&255)/255,b=(color&255)/255;
    // Work in the footprint of the requested stone. Inclined beds run across adjacent blocks.
    const dip=.11*sym(),strike=.09*sym(),joint=.23*sym(),drift=.054*sym();
    function point(u,v,w,light,warm){
     const a=(u+w*joint+v*drift)*width,c=w*depth;
     return [x+a*cs+c*sn,y+v*height,z-a*sn+c*cs,
      r*light,g*light*(1+.16*warm),b*light*(1+.24*warm)];
    }
    function vertex(v,k){
     xyz.push(v[0],v[1],v[2]);areas.push(3);
     rgb.push(v[3]*k,v[4]*k,v[5]*k);
    }
    function tri(a,b,c,k=1){
     vertex(a,k);vertex(b,k);vertex(c,k);
    }
    // Perimeter in x,z order. The split on the front runs through all beds,
    // avoiding a smooth oval silhouette even at small screen sizes.
    function block(cx,cz,w,d,h,tone,lod){
     const e=()=>.18+rand()*.46;
     const rim=[[-1,-e()],[-e(),-1],[e(),-.94],[1,-e()],[.91,e()],[e(),1],[-e(),.9],[-1,e()]];
     if(lod>1){
      const q=sym()*.16;
      rim.splice(6,0,[q+.12,1],[q,.53,-1],[q-.07,.97]);
      rim.splice(1,0,[-.9,-.87]);
     }
     if(lod===0)rim.splice(2,1);
     const n=rim.length,slope=sym()*(far?.22:.19),bump=rand()*.17;
     const crest=rim.map(([a,c])=>slope*a+sym()*.061+.084*c);
     const wear=rim.map(([a,c,notch])=>notch?.54:.88+rand()*.16);
     const edge=rim.map(()=>.91+rand()*.14);
     const crack=.26+rand()*.25;
     // height, width, cavity occlusion and exposed cap tint.
     const beds=lod===0?[[-.09,1,.55],[.53,.87,.91],[.93,.64,1.14]]:
      lod===1?[[-.07,1,.48],[crack-.04,.92,.95],[crack,.81,.67],[crack+.04,.93,1.03],[.82,.83,.96],[.96,.66,1.17]]:
      [[-.07,1,.43],[.13,.97,.89],[crack-.07,.91,1.02],[crack-.038,.85,.73],
       [crack,.875,.67],[crack+.016,.985,1.04],[.68,.92,.92],[.731,.865,.86],
       [.75,.903,1.22],[.865,.887,1.03],[.967,.75,1.21]];
     const rake=sym()*.15,twist=sym()*.091;
     let prev;
     for(let j=0;j<beds.length;j++){
      const [f,range,shade]=beds[j],band=[],amber=sym()*.71+(j===beds.length-1?.58:0);
      for(let i=0;i<n;i++){
       const [a,c]=rim[i];
       const radius=range*edge[i]+.04*sym()-f*f*(.061+.054*a);
       const u=cx+w*.5*(radius*a+f*(rake*c+bump));
       const v=cz+d*.5*(radius*c+f*(twist-.184));
       const yy=f<0?-.06:h*(f+crest[i]*f+sym()*.009)+(u*dip+v*strike)*f;
       band.push(point(u,yy,v,tone*shade*wear[i],amber));
      }
      if(prev)for(let i=0;i<n;i++){
       const a=(i+1)%n;
       // Keep the upper undercut dark and cast a pale mineral edge on the fresh break.
       const gain=(j===1?.925:1)*(.981+.038*rand());
       tri(prev[i],band[i],prev[a],gain);
       tri(prev[a],band[i],band[a],gain);
      }
      prev=band;
     }
     const cap=point(cx+w*bump*.25,h*(1.016+sym()*.038)+cx*dip+cz*strike,cz-.044*d,1.12*tone,.48);
     for(let i=0;i<n;i++)tri(cap,prev[(i+1)%n],prev[i]);
    }
    // Talus piles break up the outline at ground level. No underside is visible.
    function flake(u,v,scale){
     const p=.32+rand()*.57,hh=.32*scale*(.55+rand()*.68),col=.71+rand()*.45;
     const a=point(u-scale*.5,-.02,v,.53*col,.09);
     const b=point(u-scale*.17,-.02,v-scale*.47,.67*col,.3);
     const c=point(u+scale*.52,-.02,v+scale*.1,.61*col,.5);
     const d=point(u+scale*.02,-.02,v+scale*.48,.58*col,.1);
     const e=point(u-scale*.26,hh,v-scale*.08,1.21*col,.55);
     const f=point(u+scale*.27,hh*p,v+scale*.14,1.09*col,.62);
     tri(a,e,b);tri(b,e,f);tri(b,f,c);tri(c,f,d);tri(d,f,e);tri(d,e,a);
    }
    if(hazard){
     // Broken slab and leaning shoulder, sized for the jump and centred on the lane.
     block(-.17,-.047,.555,.727,.905,1.16,2);
     block(.213,-.03,.438,.62,.61,.96,2);
     block(.036,.205,.373,.395,.378,1.37,1);
     block(-.308,.206,.29,.32,.189,1.04,1);
     block(.32,.208,.23,.3,.19,1.21,0);
     for(let i=0;i<12;i++)flake(-.39+.071*i,.362+.085*sym(),.104+.097*rand());
    }else if(far){
     // Staggered buttresses at either side of the river. Face the road and leave
     // a recessed saddle between successive outcrops along the skyline.
     const side=x<0?1:-1;
     block(-side*.133,-.175,.48+.2*rand(),.55,.52+.44*rand(),.92,1);
     block(-side*.038,.195,.636,.538,.49+.48*rand(),1.01,1);
     block(side*.212,.044,.47,.59,.22+.47*rand(),1.07,1);
     block(side*.286,.24,.39,.42,.12+.21*rand(),1.14,0);
     block(side*.24,-.26,.45,.37,.16+.24*rand(),1.03,0);
    }else{
     const flip=rand()<.5?-1:1;
     block(-.079*flip,-.039,.77,.828,.56+rand()*.39,1.04,1);
     block(.238*flip,.12,.478,.554,.12+.39*rand(),.94,0);
     for(let i=0;i<3;i++)flake(.31*sym(),.35+.07*sym(),.08+.14*rand());
    }
   };
  }
  return {bind};
 };
})();

