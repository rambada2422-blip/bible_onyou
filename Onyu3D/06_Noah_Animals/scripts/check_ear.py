"""코끼리 귀가 몸속으로 들어가는 정점 비율을 걸음 주기 전체에서 잰다"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,rig as R,weights; from preview import load; from sculpt import vnormals; from scipy.spatial import cKDTree
for nm in ('elephant','elephant_f'):
    d=load(nm); wi,ww=weights.get(nm); r=R.Rig(d['J'],nm); t=np.linspace(0,6,16); R.walk(r,nm,t,R.Line(),0.,seed=1.); X=R.skin_np(r,d['V'],wi,ww); a,b=d['tags']['body']; F=d['F'][(d['F']<b).all(1)]; res=[]
    for k in range(len(t)):
        N=vnormals(X[k][a:b],F); T=cKDTree(X[k][a:b])
        for e in 'LR': i0,i1=d['tags']['ear'+e]; u=d['A'][i0:i1]; q=X[k][i0:i1]; j=T.query(q)[1]; g=((q-X[k][a:b][j])*N[j]).sum(1); m=u>.22; res.append(((g[m]<0).mean()*100,g[m].min()))
    res=np.array(res); print(nm,'귀 관통 정점 최대 %.1f%% 평균 %.1f%%, 최대 깊이 %.3f m'%(res[:,0].max(),res[:,0].mean(),-res[:,1].min()))
