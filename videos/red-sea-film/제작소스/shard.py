import sys; sys.path.insert(0,'/tmp/claude-0/s/617389588676/scratchpad/src'); from scenes import *
n,k,K=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); sc=ALL[n](); N=int(sc.dur*24); a,b=N*k//K,N*(k+1)//K; o=Out(S+f'clips/{n}_{k}.mp4')
for i in range(a,b): o.w(sc.draw(i/24))
o.end(); print('DONE',n,k,b-a,flush=True)
