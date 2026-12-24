"""색 보정: 선형 EXR → AgX 톤 곡선 + 금빛 하이라이트·푸른 그늘 + 은은한 빛 번짐 + 옅은 회화 결.  python scripts/grade.py in.exr out.png [...쌍]"""
import sys,numpy as np,cv2
IN=np.array([[.842479062253094,.0784335999999992,.0792237451477643],[.0423282422610123,.878468636469772,.0791661274605434],[.0423756549057051,.0784336,.879142973793104]]); OUT=np.linalg.inv(IN)
def agx(x):
    x=np.clip(x@IN.T,1e-10,None); x=np.clip((np.log2(x)+12.47393)/16.5,0,1); x2=x*x; x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232
P=dict(exp=.48,slope=1.07,power=1.33,sat=1.33,bloom=.10,paint=.45,vig=.16)
def kuwahara(im,r):
    """부드러운 붓 결: 여덟 부채꼴 중 가장 고른 쪽의 평균(약하게 섞는다)"""
    h,w=im.shape[:2]; k=2*r+1; y,x=np.mgrid[-r:r+1,-r:r+1]; a=np.arctan2(y,x); d=np.hypot(x,y); num=0;den=0; I2=im*im
    for i in range(8):
        da=np.abs((a-i*np.pi/4+np.pi)%(2*np.pi)-np.pi); m=(((da<=np.pi/4.2)&(d<=r+.5))|(d==0)).astype('f')*np.exp(-d*d/(r*r*1.1)); m/=m.sum(); mu=cv2.filter2D(im,-1,m); v=(cv2.filter2D(I2,-1,m)-mu*mu).clip(0).sum(2); g=1/(1+(255*v**.5/3.)**6)[...,None]+1e-6; num=num+mu*g; den=den+g
    return num/den
def grade(im,p=P):
    im=np.nan_to_num(im[:,:,:3].astype('f'),nan=0,posinf=50).clip(0,60); h,w=im.shape[:2]; im=im*2**p['exp']; s=w/1920; b=np.minimum(np.maximum(im-1.1,0),6); g=sum(cv2.GaussianBlur(b,(0,0),q*s)*c for q,c in ((6,.5),(22,.3),(70,.2))); im=im+g*p['bloom']*3
    y,x=np.mgrid[0:h,0:w]; r=np.hypot((x/w-.5)*1.0,(y/h-.5)*.8); im=im*(1-p['vig']*np.clip((r-.28)/.36,0,1)**1.6)[...,None]
    v=agx(im).clip(0,1); v=(v*p['slope'])**p['power']; L=(v@[.2126,.7152,.0722])[...,None]; v=L+(v-L)*p['sat']; v=v+np.array([.020,.004,-.030])*np.clip((L-.35)/.5,0,1)+np.array([-.010,.002,.018])*np.clip((.35-L)/.35,0,1); v=v@OUT.T; v=v.clip(0,1).astype('f')
    if p['paint']>0: k=kuwahara(v,max(1,int(round(2.4*s)))); v=v*(1-p['paint'])+k*p['paint']
    return v.clip(0,1)**(1/1.0)
def read(a):
    import OpenEXR
    with OpenEXR.File(a) as f: c=f.channels(); k=[q for q in c if q.endswith('RGB') or q.endswith('RGBA')]; return np.array(c[k[0]].pixels)[:,:,:3].astype('f') if k else np.stack([c[q].pixels for q in 'RGB'],2).astype('f')
def run(a,b,p=P): v=grade(read(a),p); cv2.imwrite(b,(v[:,:,::-1]*255+np.random.default_rng(1).uniform(-.5,.5,v.shape)+.5).clip(0,255).astype('u1'))
if __name__=='__main__':
    a=sys.argv[1:]; [run(a[i],a[i+1]) for i in range(0,len(a),2)]
