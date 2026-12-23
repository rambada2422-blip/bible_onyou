// 전용 렌더러: 바다/물벽/하늘/모래 + 스프라이트 + 연기입자 + 불기둥
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
#include <omp.h>
using namespace std; typedef float F;
struct V{F x,y,z;}; 
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V operator*(V a,F s){return{a.x*s,a.y*s,a.z*s};} static inline V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V norm(V a){return a*(1.f/sqrtf(dot(a,a)+1e-20f));}
static inline F cl(F x,F a=0,F b=1){return x<a?a:(x>b?b:x);} static inline F ss(F a,F b,F x){x=cl((x-a)/(b-a));return x*x*(3-2*x);} static inline F mix(F a,F b,F t){return a+(b-a)*t;}
static inline V mix(V a,V b,F t){return a*(1-t)+b*t;}
const int N2=1024; static F* n2; const int N3=96; static F* n3;
static inline F tex2(F u,F v){ // 주기 1 = 32칸 잡음
  u=(u-floorf(u))*N2;v=(v-floorf(v))*N2;int i=(int)u,j=(int)v;F a=u-i,b=v-j;i&=N2-1;j&=N2-1;int i1=(i+1)&(N2-1),j1=(j+1)&(N2-1);
  return (n2[j*N2+i]*(1-a)+n2[j*N2+i1]*a)*(1-b)+(n2[j1*N2+i]*(1-a)+n2[j1*N2+i1]*a)*b;}
static inline F tex3(F u,F v,F w){u=(u-floorf(u))*N3;v=(v-floorf(v))*N3;w=(w-floorf(w))*N3;int i=(int)u,j=(int)v,k=(int)w;F a=u-i,b=v-j,c=w-k;
  if(i>=N3)i=0;if(j>=N3)j=0;if(k>=N3)k=0;int i1=i+1==N3?0:i+1,j1=j+1==N3?0:j+1,k1=k+1==N3?0:k+1;
  #define G(x,y,z) n3[((z)*N3+(y))*N3+(x)]
  F x0=mix(mix(G(i,j,k),G(i1,j,k),a),mix(G(i,j1,k),G(i1,j1,k),a),b),x1=mix(mix(G(i,j,k1),G(i1,j,k1),a),mix(G(i,j1,k1),G(i1,j1,k1),a),b);return mix(x0,x1,c);}
static F fbm(F x,F y,int o){F s=0,a=.5,n=0;for(int i=0;i<o;i++){s+=a*tex2(x,y);n+=a;a*=.5f;F t=x*1.6f+y*1.2f+.37f;y=-x*1.2f+y*1.6f+.71f;x=t;}return s/n;}
static F fbm3(F x,F y,F z,int o){F s=0,a=.5,n=0;for(int i=0;i<o;i++){s+=a*tex3(x,y,z);n+=a;a*=.5f;x=x*2.03f+.11f;y=y*2.01f+.23f;z=z*2.02f+.37f;}return s/n;}
extern "C"{
void init(F*a,F*b){n2=(F*)malloc(4*N2*N2);memcpy(n2,a,4*N2*N2);n3=(F*)malloc(4*N3*N3*N3);memcpy(n3,b,4*N3*N3*N3);}
struct P{ int W,H,mode,spp; F t; V ro,fw,rt,up; F tx,ty;
  V sun,sunC; F sunDisc; V zen,hor,glow; F cloudCov; V cloudD,cloudL; F cloudScale;
  V fogC; F fogD,fogH; V fogSun; 
  V deep,scat,foamC; V sand; F amb; V ambC;
  F halfW,depthZ; F openY0,openY1; V pillar; V pillarC; F pillarR; 
  F lmx0,lmy0,lmx1,lmy1; int lmW,lmH; F shoreY; F landRise; F waveAmp; F rim; F wallGlow; F starAmt; F wet;};
static P p; static F*oA,*oB; static F LA=260,LB=41; static int ON=512; static F* lm;
struct O{F h,sx,sy,f;};
static inline O osamp(F*T,F u,F v){u=(u-floorf(u))*ON;v=(v-floorf(v))*ON;int i=(int)u,j=(int)v;F a=u-i,b=v-j;i&=ON-1;j&=ON-1;int i1=(i+1)&(ON-1),j1=(j+1)&(ON-1);
  F*q00=T+4*(j*ON+i),*q10=T+4*(j*ON+i1),*q01=T+4*(j1*ON+i),*q11=T+4*(j1*ON+i1);O r;F*o=&r.h;F w0=(1-a)*(1-b),w1=a*(1-b),w2=(1-a)*b,w3=a*b;for(int k=0;k<4;k++)o[k]=q00[k]*w0+q10[k]*w1+q01[k]*w2+q11[k]*w3;return r;}
static inline O sea(F x,F y,F foot,F&lost){O a=osamp(oA,x/LA,y/LA);F c=.8f,s=.6f;F xr=x*c+y*s,yr=-x*s+y*c;O b=osamp(oB,xr/LB,yr/LB);
  F ka=1/(1+foot*foot/9.f),kb=1/(1+foot*foot/.12f);lost=(1-ka)*.012f+(1-kb)*.018f;
  O r;r.h=a.h+b.h;r.sx=a.sx*ka+(b.sx*c-b.sy*s)*kb;r.sy=a.sy*ka+(b.sx*s+b.sy*c)*kb;r.f=(ss(.5f,1.2f,a.f))*(.35f+b.f*kb+.5f*(1-kb)*.6f);return r;}
static V lmap(F x,F y){if(!lm)return{0,0,0};F u=(x-p.lmx0)/(p.lmx1-p.lmx0)*(p.lmW-1),v=(y-p.lmy0)/(p.lmy1-p.lmy0)*(p.lmH-1);if(u<0||v<0||u>=p.lmW-1||v>=p.lmH-1)return{0,0,0};int i=(int)u,j=(int)v;F a=u-i,b=v-j;F*q=lm+3*(j*p.lmW+i);int W=3*p.lmW;V r;F*o=&r.x;for(int k=0;k<3;k++)o[k]=(q[k]*(1-a)+q[k+3]*a)*(1-b)+(q[k+W]*(1-a)+q[k+W+3]*a)*b;return r;}
static V sky(V d,int q){F z=max(d.z,0.f);V c=mix(p.hor,p.zen,powf(z,.42f));F m=max(dot(d,p.sun),0.f);
  c=c+p.glow*(powf(m,5.f)*.35f+powf(m,28.f)*.6f)*(1-.5f*z);
  if(p.starAmt>0&&q>1&&z>.03f){F u=d.x/(z+.2f)*9,v=d.y/(z+.2f)*9;F s=tex2(u,v);F s2=tex2(u*3.1f+.3f,v*3.1f);F st=ss(.90f,.97f,s*.5f+s2*.5f);c=c+V{1,1,1.1f}*(st*p.starAmt);}
  F disc=0; if(p.sunDisc>0){disc=ss(cosf(p.sunDisc*1.25f),cosf(p.sunDisc),dot(d,p.sun));}
  F dens=0; if(p.cloudCov<1.5f){F k=p.cloudScale/(z+.10f);F u=d.x*k+p.t*.0016f,v=d.y*k+p.t*.0008f;
    dens=fbm(u,v,q>0?6:3);dens=ss(p.cloudCov,p.cloudCov+.30f,dens)*ss(-.01f,.10f,d.z);
    F d2=fbm(u+p.sun.x*.035f,v+p.sun.y*.035f,q>0?4:3);F lit=cl(.5f+(ss(p.cloudCov,p.cloudCov+.3f,d2)-dens)*-1.0f+ (1-dens)*.5f);
    V cc=mix(p.cloudD,p.cloudL,lit*lit*(.35f+.65f*powf(m,2.f))); cc=cc+p.glow*(powf(m,10.f)*.9f*(1-dens*.7f));
    c=mix(c,cc,dens*.93f);}
  c=c+p.sunC*(disc*(1-dens*.85f)); c=c+p.sunC*(powf(m,900.f)*.10f*(1-dens));
  return c;}
static inline F fogA(F dist,F z0,F z1){F hz=min(z0,z1);F avg=.5f*(expf(-max(z0-(p.mode==1?-p.depthZ:0),0.f)/p.fogH)+expf(-max(z1-(p.mode==1?-p.depthZ:0),0.f)/p.fogH));return 1-expf(-dist*p.fogD*avg);}
static V fogCol(V d){F m=max(dot(d,p.sun),0.f);return p.fogC+p.fogSun*(powf(m,4.f)*.5f+powf(m,16.f)*.8f);}
void fogpt(F*pos,F*out){V q{pos[0],pos[1],pos[2]};V d=q-p.ro;F l=sqrtf(dot(d,d));d=d*(1/l);F a=fogA(l,p.ro.z,q.z);V c=fogCol(d);out[0]=c.x;out[1]=c.y;out[2]=c.z;out[3]=a;}
static V seaShade(V pos,V d,F dist,O o,F lost,V&n){n=norm(V{-o.sx*p.waveAmp,-o.sy*p.waveAmp,1});F c=cl(-dot(n,d),.02f,1);F fr=.02f+.98f*powf(1-c,5.f);fr=min(fr,.72f);
  V r=d-n*(2*dot(n,d));if(r.z<.01f)r.z=.02f;r=norm(r);V refl=sky(r,0);
  V col=p.deep*(p.amb)+p.scat*(cl(.35f+o.h*.22f*p.waveAmp)*p.amb);
  col=mix(col,refl,fr);
  V h=norm(p.sun-d);F hz=max(h.z,.05f);F s2=(.0016f+lost*p.waveAmp*p.waveAmp);F ex=h.x/hz+o.sx*p.waveAmp,ey=h.y/hz+o.sy*p.waveAmp;
  F sp=expf(-(ex*ex+ey*ey)/(2*s2))/(s2*40.f); if(p.sun.z>-.02f)col=col+p.sunC*(min(sp,6.f)*.055f*(.25f+fr));
  // 불기둥 반사
  if(p.pillarC.x>0){V L=p.pillar-pos;L.z=60;L=norm(L);V h2=norm(L-d);F hz2=max(h2.z,.05f);F e1=h2.x/hz2+o.sx*p.waveAmp,e2=h2.y/hz2+o.sy*p.waveAmp;F q=s2+.006f;col=col+p.pillarC*(expf(-(e1*e1+e2*e2)/(2*q))/(q*40)*.02f);}
  F fo=ss(.45f,1.0f,o.f)*.8f;col=mix(col,p.foamC*p.amb*1.6f,fo);return col;}
static V sandShade(V pos,V d,F dist,F foot){F k=1/(1+foot*3);F a=fbm(pos.x*.004f,pos.y*.004f,5),b=fbm(pos.x*.05f,pos.y*.05f,4),r=tex2(pos.x*.02f+fbm(pos.x*.01f,pos.y*.01f,3)*.6f,pos.y*.11f);
  F e=.35f;F h0=fbm(pos.x*.03f,pos.y*.03f,5),hx=fbm((pos.x+e)*.03f,pos.y*.03f,5),hy=fbm(pos.x*.03f,(pos.y+e)*.03f,5);
  F rp=tex2(pos.x*.02f+.02f*e,pos.y*.11f+.11f*e)-tex2(pos.x*.02f,pos.y*.11f);
  F rs=p.mode==2?.30f:(p.mode==0?.45f:.7f);V n=norm(V{-(hx-h0)*2.8f*k-rp*.6f*k*rs,-(hy-h0)*2.8f*k-rp*1.0f*k*rs,1});
  V al=p.sand*(.62f+.5f*a+.35f*(b-.5f)+.22f*rs*(r-.5f)*k);
  F st=ss(.80f,.88f,fbm(pos.x*.16f,pos.y*.16f,3));al=al*(1-.45f*st*k);
  F nl=max(dot(n,p.sun),0.f);V c=al*(p.ambC*(.75f+.25f*n.z))+al*p.sunC*(nl*.5f);
  V l=lmap(pos.x,pos.y);c=c+al*l;
  if(p.pillarC.x>0){V L=p.pillar-pos;F q=dot(L,L);L=L*(1/sqrtf(q));L.z+=.25f;c=c+al*p.pillarC*(max(dot(n,norm(L)),0.f)*9000.f/(q+9000.f));}
  return c;}
static F shore(F x){return p.shoreY+26*(fbm(x*.0016f,.3f,4)-.5f)*2+3*(tex2(x*.006f,p.t*.004f)-.5f)*2;}
static F strk(F y,F z,int o,F st,F q=0){F s=0,a=.5,n=0,f=1;F w=(tex2(y*.10f,z*.35f)-.5f)*.016f;y+=w;for(int i=0;i<o;i++){F g=q*f;g=1/(1+g*g*2.5f);s+=a*(.5f+(tex2(y*f+.17f*i,z*f*st+.31f*i)-.5f)*g);n+=a;a*=.58f;f*=2.03f;}return s/n;}
// 물벽 표면 변위와 기울기
static inline F wallBig(F y,F z,F sd){return (fbm(y*.0009f+sd*.37f,z*.0015f+p.t*.0005f,3)-.5f)*22.f+(tex2(y*.004f+sd*.21f,z*.0035f+p.t*.006f)-.5f)*4.5f;}
static V wallShade(V pos,F sd,V d,F dist,F foot,V&nrm){F y=pos.y,z=pos.z;foot*=1/sqrtf(max(fabsf(d.x),.05f));F lost;O o=sea(y+sd*300,z*.75f+p.t*3.2f,foot,lost);
  F e=7.f;F b0=wallBig(y,z,sd),by=wallBig(y+e,z,sd),bz=wallBig(y,z+e,sd);F k=1/(1+foot*2.5f);
  // 떨어지는 물결: 굵은 결, 가는 결 (아래로 흐름)
  F v1=z*.030f+p.t*.055f,v2=z*.030f+p.t*.095f;
  F s1=strk(y*.018f+sd*.3f,v1,4,.30f,foot*.58f),s1b=strk((y+.7f)*.018f+sd*.3f,v1,4,.30f,foot*.58f),s2=strk(y*.055f+sd*.7f,v2,4,.34f,foot*1.76f),s3=strk(y*.17f+sd*.2f,v2*1.6f,3,.30f,foot*5.4f);
  F sy=o.sx*.22f+(by-b0)/e*.8f+(s1b-s1)*2.2f*k,sz=o.sy*.30f+(bz-b0)/e*.8f;
  V n=norm(V{-sd,sy*.9f,sz*.9f});nrm=n;F c=cl(-dot(n,d),.05f,1);F fr=.02f+.98f*powf(1-c,5.f);fr=min(fr,.34f);V r=norm(d-n*(2*dot(n,d)));
  F top=-z;F tr=expf(-top/30.f);F thick=cl(.5f+(s1-.5f)*2.2f);
  V col=p.deep*(p.amb*(.30f+.55f*tr))+p.scat*(p.amb*p.wallGlow*(tr*(.35f+1.0f*thick)+.10f+.10f*thick)*(.80f+.5f*cl(.5f+o.h*.5f)));
  V up=mix(p.hor,p.zen,powf(cl(r.z),.42f)); V dn=p.deep*p.amb*.6f+lmap(cl(pos.x+r.x*30,-p.halfW,p.halfW),pos.y+r.y*40)*.07f; V refl=mix(dn,up*(.35f+.65f*tr),ss(-.25f,.45f,r.z)); col=mix(col,refl,fr);
  V l=lmap(pos.x-sd*8,pos.y);F low=expf(-(z+p.depthZ)/20.f);col=col+(p.scat*.7f+V{.10f,.09f,.08f})*l*(low*(.35f+.9f*s1));
  if(p.pillarC.x>0){V L=p.pillar-pos;L.z+=20;F q=dot(L,L);L=L*(1/sqrtf(q));V h=norm(L-d);F s=max(dot(n,h),0.f);F att=60000.f/(q+60000.f);col=col+p.pillarC*((powf(s,60.f)*.55f+powf(s,12.f)*.10f)*att);}
  if(p.sun.z>0){V h=norm(p.sun-d);F s=max(dot(n,h),0.f);col=col+p.sunC*(powf(s,70.f)*.20f*(.3f+tr)*(.4f+s2));}
  // 거품: 꼭대기에서 부서져 흰 줄기로 흘러내림
  F f1=fbm(y*.022f+sd,z*.012f+p.t*.035f,5);f1=.5f+(f1-.5f)/(1+foot*foot*.6f);F fo=ss(p.rim,0.f,top+(f1-.5f)*p.rim*1.2f-(s2-.5f)*p.rim*2.4f)*.95f;
  F veil=ss(.50f,.74f,s2*.65f+s1*.35f)*(.10f+.85f*expf(-top/24.f));F fine=ss(.42f,.72f,s3);veil*=(.35f+.65f*fine*k+.3f*(1-k));fo=max(fo,veil*.85f);
  F bt=ss(9.f,0.f,(z+p.depthZ)+(s2-.5f)*14.f);fo=max(fo,bt*.6f*(.5f+.5f*fine));
  V fc=p.foamC*(p.amb*(.30f+1.25f*tr))+p.foamC*l*(low*.45f);fc=fc*(.55f+.75f*(.5f*f1+.5f*s2));col=col*(.80f+.40f*s3*k+.20f*(1-k));
  return mix(col,fc,cl(fo));}
void render(P*pp,F*a,F*b,F*lm_,F*out,F*dep){p=*pp;oA=a;oB=b;lm=lm_;
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<p.H;j++)for(int i=0;i<p.W;i++){V acc{0,0,0};F zd=1e9;for(int s=0;s<p.spp;s++){
   F jx=p.spp==1?.5f:(s==0?.25f:.75f),jy=p.spp==1?.5f:(s==0?.3f:.7f);if(p.spp>2){jx=(s&1)?.75f:.25f;jy=(s&2)?.75f:.25f;}
   F u=((i+jx)/p.W*2-1)*p.tx,v=(1-(j+jy)/p.H*2)*p.ty;V d=norm(p.fw+p.rt*u+p.up*v);F pix=2*p.tx/p.W;V c;F T=1e9;V pos;
   if(p.mode==0||p.mode==2){ // 해안/사막
     if(d.z<-1e-4f){F t=-p.ro.z/d.z;pos=p.ro+d*t;F ys=p.mode==2?1e9f:shore(pos.x);F ysd=(pos.y-ys);
       if(ysd>0){F foot=t*pix/sqrtf(max(-d.z,.02f));F lost;O o=sea(pos.x,pos.y,foot,lost);for(int k=0;k<2;k++){F t2=(o.h*p.waveAmp*.8f-p.ro.z)/d.z;if(t2>0){t=t2;pos=p.ro+d*t;o=sea(pos.x,pos.y,foot,lost);}}
         V n;c=seaShade(pos,d,t,o,lost,n);
         // 물가 거품
         F ph=ysd*.09f-p.t*.35f+3*fbm(pos.x*.004f,pos.y*.004f,3);F w=powf(.5f+.5f*sinf(ph*2),6.f)*expf(-ysd/38.f);F ff=ss(.35f,.75f,w*1.2f+(fbm(pos.x*.03f,pos.y*.03f,4)-.5f)*.9f*(w>.03f));
         c=mix(c,(p.foamC*p.amb*1.7f+p.foamC*lmap(pos.x,pos.y)),ff*.85f);c=mix(c,sandShade(pos,d,t,foot)*.45f,ss(9.f,0.f,ysd)*.6f);T=t;}
       else {F foot=t*pix/sqrtf(max(-d.z,.02f));c=sandShade(pos,d,t,foot);F wet=ss(-22.f,-2.f,ysd);if(p.mode==0){V r{d.x,d.y,-d.z};c=mix(c,c*.42f+sky(r,0)*.22f,wet*.85f);
           F ed=ss(3.5f,0.f,fabsf(ysd+3+2.5f*sinf(p.t*.5f+pos.x*.02f)+4*(fbm(pos.x*.012f,pos.y*.012f,3)-.5f)));c=mix(c,p.foamC*p.amb*1.5f,ed*.6f);}
         T=t;}
     } else c=sky(d,2);
     // 먼 산 능선
     if(T>9000&&p.landRise>0){F az=atan2f(d.x,d.y);F el=d.z/sqrtf(d.x*d.x+d.y*d.y);F rg=p.landRise*(.35f+1.0f*fbm(az*.55f+.2f,.13f,6));F rg2=p.landRise*.62f*(.3f+1.1f*fbm(az*.9f+.7f,.53f,6));
       V hc=fogCol(d); if(el<rg&&el>-1e-3f){c=mix(hc,mix(hc*.78f,c,.12f),ss(0.f,rg*.7f,el));T=9000;} if(el<rg2&&el>-1e-3f){c=mix(hc,hc*.55f,ss(-.001f,rg2*.8f,el));T=8000;}
       if(T>7000&&T<9500){zd=min(zd,T);acc=acc+c;continue;} }
   } else { // 물벽 통로
     F best=1e9;int kind=0;F sd=0;V bp; F D=p.depthZ;
     auto openAt=[&](F y){return ss(p.openY0-1,p.openY0,y)*ss(p.openY1+1,p.openY1,y);};
     // 바닥
     if(d.z<-1e-4f){F t=(-D-p.ro.z)/d.z;V q=p.ro+d*t;if(t>0&&fabsf(q.x)<p.halfW+18){best=t;kind=1;bp=q;}}
     // 벽
     for(int q=0;q<2;q++){F s2=q?1.f:-1.f;if(fabsf(d.x)<1e-5f)continue;F xw=s2*p.halfW;F t=(xw-p.ro.x)/d.x;if(fabsf(p.ro.x)<p.halfW&&(d.x*s2<0))continue; if(t<=0)continue;V w=p.ro+d*t;
       for(int k=0;k<4;k++){F b=wallBig(w.y,w.z,s2);F slope=s2*(.06f*(w.z+D*.5f));F x2=s2*(p.halfW+b+ (w.z>-10? (w.z+10)*(w.z+10)*.05f:0))+0*slope;t=(x2-p.ro.x)/d.x;w=p.ro+d*t;}
       bool facing=d.x*s2>0; if(t>0&&facing&&w.z<.5f&&w.z>-D&&t<best){best=t;kind=2;sd=s2;bp=w;}}
     // 윗면 바다
     if(d.z<-1e-4f&&p.ro.z>0){F t=-p.ro.z/d.z;V q=p.ro+d*t;F sg=q.x>0?1:-1;F ed=p.halfW+wallBig(q.y,0,sg)+3.2f;if(fabsf(q.x)>ed&&t<best){best=t;kind=3;bp=q;}}
     if(kind==0&&d.z<-.01f&&p.ro.z>0){T=-p.ro.z/d.z;c=p.foamC*(p.amb*1.5f);} else if(kind==0){c=sky(d,2);}
     else{F foot=best*pix;T=best;V n;
       if(kind==1){F f2=foot/sqrtf(max(-d.z,.03f));c=sandShade(bp,d,best,f2);F wd=p.halfW-fabsf(bp.x);F wet=ss(16.f,2.f,wd+6*(fbm(bp.x*.02f,bp.y*.02f,3)-.5f));V r{d.x,d.y,-d.z};c=mix(c,c*.5f+p.scat*p.amb*.10f,wet*.8f);}
       if(kind==2)c=wallShade(bp,sd,d,best,foot,n);
       if(kind==3){F f2=foot/sqrtf(max(-d.z,.02f));F lost;O o=sea(bp.x,bp.y,f2,lost);c=seaShade(bp,d,best,o,lost,n);F sg=bp.x>0?1:-1;F ed=fabsf(bp.x)-(p.halfW+wallBig(bp.y,0,sg)+3.2f);
         F f1=fbm(bp.x*.018f,bp.y*.018f,5),f3=fbm(bp.x*.05f-sg*p.t*.05f,bp.y*.02f,4);F fo=ss(p.rim*3.2f,0.f,ed+(f1-.5f)*p.rim*5.f)*ss(.30f,.62f,f3+.25f*ss(p.rim,0.f,ed));c=mix(c,p.foamC*p.amb*(1.1f+.9f*f1),fo*.92f);
         V l=lmap(sg*p.halfW*.6f,bp.y);c=c+l*.03f*expf(-ed/20.f);}
     }}
   if(T<1e8f){F fa=fogA(T,p.ro.z,p.ro.z+d.z*T);V fc=fogCol(d);if(p.mode==1){V l=lmap(0,p.ro.y+d.y*T*.7f);fc=fc+l*.10f;}c=mix(c,fc,fa);} 
   else if(p.fogD>0&&p.mode!=1){F a=expf(-max(d.z,0.f)*9.f)*cl(p.fogD*900.f);c=mix(c,fogCol(d),a*.8f);}
   acc=acc+c;zd=min(zd,T);}
   F*o=out+3*(j*p.W+i);acc=acc*(1.f/p.spp);o[0]=acc.x;o[1]=acc.y;o[2]=acc.z;dep[j*p.W+i]=zd;}
}
// 구름·불기둥 (원통 부피)
void pillar(P*pp,F*out,F*dep,F H,F R,F dens,F fire,F*cc,F*fc,F lean){p=*pp;V C=p.pillar;
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<p.H;j++)for(int i=0;i<p.W;i++){F u=((i+.5f)/p.W*2-1)*p.tx,v=(1-(j+.5f)/p.H*2)*p.ty;V d=norm(p.fw+p.rt*u+p.up*v);
  F RR=R*2.6f;V o=p.ro-C;F a=d.x*d.x+d.y*d.y,b=o.x*d.x+o.y*d.y,c=o.x*o.x+o.y*o.y-RR*RR,q=b*b-a*c;if(q<=0)continue;q=sqrtf(q);F t0=max((-b-q)/a,0.f),t1=(-b+q)/a;if(t1<=0)continue;t1=min(t1,dep[j*p.W+i]);if(t1<=t0)continue;
  const int NS=54;F dt=(t1-t0)/NS;F jit=tex2(i*.37f/1.f+.11f*j,j*.29f+i*.17f);jit=fmodf(fabsf(sinf(i*12.9898f+j*78.233f+p.t*3.1f)*43758.5453f),1.f);F Tr=1;V col{0,0,0};
  for(int s=0;s<NS;s++){F t=t0+dt*(s+jit);V x=p.ro+d*t-C;if(x.z<-1||x.z>H)continue;F h=x.z/H;F sw=lean*sinf(h*3.1f+p.t*.12f);x.x-=sw*R;F r=sqrtf(x.x*x.x+x.y*x.y);F ang=.9f*h*3+p.t*.05f;F cx=x.x*cosf(ang)-x.y*sinf(ang),cy=x.x*sinf(ang)+x.y*cosf(ang);
   F rad=R*(.62f+.55f*h+.9f*powf(max(0.f,1-h*9.f),2.f));F n=fbm3(cx/(R*5.5f),cy/(R*5.5f),(x.z-p.t*7.f)/(R*5.5f),5);F nn=fbm3(cx/(R*2.2f)+.3f,cy/(R*2.2f),(x.z-p.t*12.f)/(R*3.0f),4);
   F D=cl((1-r/rad)*1.7f+(n-.5f)*4.2f-.15f)*ss(1.f,.80f,h);D*=ss(-.5f,3.f,x.z);if(D<=.003f)continue;
   F core=expf(-r*r/(rad*rad*.16f));F hot=cl(core*1.5f*(.35f+1.5f*nn)-.15f);F A=1-expf(-D*dens*dt);
   F lit=.25f+.75f*cl(.5f+(n-.5f)*2.5f+.25f*(x.x*p.sun.x+x.y*p.sun.y)/rad);
   V cl_{cc[0]*lit,cc[1]*lit,cc[2]*lit};F g=expf(-r/(rad*.55f))*(.35f+.9f*nn);V em{fc[0]*(hot*2.2f+g*.55f)*fire,fc[1]*(hot*hot*2.0f+g*.40f)*fire,fc[2]*(hot*hot*hot*1.7f+g*.25f)*fire};if(p.wet>0){F sd=ss(-1.0f,.9f,x.y/rad);em=em*mix(.12f,1.f,sd);cl_=cl_*mix(.45f,1.2f,sd);}
   col=col+(cl_+em)*(A*Tr);Tr*=1-A;if(Tr<.01f)break;}
  F al=1-Tr;if(al<=0)continue;F*ot=out+3*(j*p.W+i);V x=p.ro+d*((t0+t1)*.5f);F fa=fogA((t0+t1)*.5f,p.ro.z,max(x.z,0.f))*.6f;V f=fogCol(d);col=mix(col,f*al,fa);
  ot[0]=ot[0]*Tr+col.x;ot[1]=ot[1]*Tr+col.y;ot[2]=ot[2]*Tr+col.z;if(al>.7f)dep[j*p.W+i]=min(dep[j*p.W+i],(t0+t1)*.5f);}
}
// 스프라이트/입자. rec: 16 float
struct A{int w,h;F ortho,feet;int off;}; // 밉맵 0..: 연속 저장(6채널+알파=7)
struct R{F type,sx,sy,dist,size,flip,frame,alpha; F c1[3],c2[3],c3[3],c4[3]; F kb[3],ks[3],ka[3]; F fog[4]; F ang,hz;};
void sprites(int W,int H,F*out,F*dep,R*r,int n,A*at,F*data,F*puff,int PN){
 #pragma omp parallel
 {int id=omp_get_thread_num(),nt=omp_get_num_threads();int bands=nt*4;
 #pragma omp for schedule(dynamic,1)
 for(int bd=0;bd<bands;bd++){int Y0=H*bd/bands,Y1=H*(bd+1)/bands;
  for(int k=0;k<n;k++){R&q=r[k];
   if(q.type==0){A&a=at[(int)q.frame];F ph=q.size*a.ortho*1.f;/*px 높이*/F pw=ph*a.w/a.h;F x0=q.sx-pw*.5f,y0=q.sy-ph*a.feet;int j0=max(Y0,(int)floorf(y0)),j1=min(Y1,(int)ceilf(y0+ph)+1),i0=max(0,(int)floorf(x0)),i1=min(W,(int)ceilf(x0+pw)+1);if(j0>=j1||i0>=i1)continue;
     int lv=0,w=a.w,h=a.h;F*D=data+a.off;F rs=a.h/ph;while(rs>1.42f&&w>4&&h>4){D+=w*h*7;w/=2;h/=2;rs*=.5f;lv++;}
     F gx=w/pw,gy=h/ph;
     for(int j=j0;j<j1;j++)for(int i=i0;i<i1;i++){if(dep[j*W+i]<q.dist-1.0f)continue;F u=(i+.5f-x0)*gx-.5f,v=(j+.5f-y0)*gy-.5f;if(q.flip>0)u=w-1-u;int ui=(int)floorf(u),vi=(int)floorf(v);F fu=u-ui,fv=v-vi;F s[7]={0,0,0,0,0,0,0};
       for(int b=0;b<2;b++)for(int c=0;c<2;c++){int x=ui+c,y=vi+b;if(x<0||y<0||x>=w||y>=h)continue;F wt=(c?fu:1-fu)*(b?fv:1-fv);F*px=D+7*(y*w+x);for(int m=0;m<7;m++)s[m]+=wt*px[m];}
       F al=s[6];if(al<.004f)continue;F ia=1/al;F pr=min(s[3],s[4])*ia,sk=s[3]*ia-pr,rb=s[4]*ia-pr,hd=s[5]*ia;F*o=out+3*(j*W+i);al*=q.alpha;
       for(int m=0;m<3;m++){F ab=sk*q.c1[m]+rb*q.c2[m]+hd*q.c3[m]+pr*q.c4[m];F L=(s[0]*q.kb[m]+s[1]*q.ks[m]+s[2]*q.ka[m])*ia;F c=ab*L*1.25f;c=c*(1-q.fog[3])+q.fog[m]*q.fog[3];o[m]=o[m]*(1-al)+c*al;}
     }}
   else if(q.type==1||q.type==3){ // 연기 입자 (3=더하기 빛)
     F rad=q.size;int j0=max(Y0,(int)(q.sy-rad)),j1=min(Y1,(int)(q.sy+rad)+2),i0=max(0,(int)(q.sx-rad)),i1=min(W,(int)(q.sx+rad)+2);if(j0>=j1||i0>=i1)continue;F ca=cosf(q.ang),sa=sinf(q.ang);F*T=puff+(int)q.frame*PN*PN;
     for(int j=j0;j<j1;j++)for(int i=i0;i<i1;i++){F x=(i+.5f-q.sx)/rad,y=(j+.5f-q.sy)/rad;F r2=x*x+y*y;if(r2>=1)continue;F al;
       F dz=dep[j*W+i]-q.dist;F sf=cl(dz/q.hz*.5f+.5f);if(sf<=0)continue;
       if(q.type==1){F u=(x*ca-y*sa)*.5f+.5f,v=(x*sa+y*ca)*.5f+.5f;u*=PN-1.01f;v*=PN-1.01f;int a=(int)u,b=(int)v;F fa=u-a,fb=v-b;F*t=T+b*PN+a;al=((t[0]*(1-fa)+t[1]*fa)*(1-fb)+(t[PN]*(1-fa)+t[PN+1]*fa)*fb)*q.alpha*sf;if(al<.002f)continue;
         F sh=.72f+.38f*cl(.5f-.5f*(x*q.c2[0]+y*q.c2[1]));F*o=out+3*(j*W+i);for(int m=0;m<3;m++){F c=q.c1[m]*sh;c=c*(1-q.fog[3])+q.fog[m]*q.fog[3];o[m]=o[m]*(1-al)+c*al;}}
       else{F f=1-r2;f=f*f*f;al=f*q.alpha*sf;F*o=out+3*(j*W+i);for(int m=0;m<3;m++)o[m]+=q.c1[m]*al;}}}
   else { // 그림자 캡슐: (sx,sy)->(c1[0],c1[1]), 두께 size
     F ax=q.sx,ay=q.sy,bx=q.c1[0]-ax,by=q.c1[1]-ay;F R_=q.size,asp=max(.12f,q.hz);int j0=max(Y0,(int)(min(ay,ay+by)-R_)),j1=min(Y1,(int)(max(ay,ay+by)+R_)+2),i0=max(0,(int)(min(ax,ax+bx)-R_)),i1=min(W,(int)(max(ax,ax+bx)+R_)+2);F L2=bx*bx+by*by+1e-3f;
     for(int j=j0;j<j1;j++)for(int i=i0;i<i1;i++){F x=i+.5f-ax,y=j+.5f-ay;F t=cl((x*bx+y*by)/L2);F dx=x-bx*t,dy=(y-by*t)/asp;F dd=(dx*dx+dy*dy)/(R_*R_);if(dd>=1)continue;if(dep[j*W+i]<q.dist-3)continue;F al=(1-dd)*(1-dd*.3f)*q.alpha*(1-.6f*t);F*o=out+3*(j*W+i);for(int m=0;m<3;m++)o[m]*=1-al;}}
  }}
 }}
}
