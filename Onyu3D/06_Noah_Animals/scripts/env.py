import bpy,numpy as np,math
import world as Wd; from world import *; from mats import N,_mat,finish,haze_group,objrand; from species import rgb,sstep,fbm,vnoise,worley,mix; from sculpt import horn,simplify,vnormals,catmull
def coll(name,parent=None,hide=False):
    c=bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(c)
    if hide: c.hide_render=True; c.hide_viewport=False
    return c
def mk(name,V,F,mat=None,col=None,attrs={},smooth=False,c=None,uv=None,link=True):
    V=np.asarray(V,float); F=np.asarray(F); me=bpy.data.meshes.new(name); k=F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel().astype('f')); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel().astype('i')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype='i')); me.update(calc_edges=True)
    me.shade_smooth() if smooth else me.shade_flat()
    if col is not None: a=me.attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.broadcast_to(col,(len(V),3)),np.ones(len(V))].ravel().astype('f'))
    for n,v in attrs.items():
        v=np.asarray(v); a=me.attributes.new(n,'FLOAT_VECTOR' if v.ndim==2 else 'FLOAT','POINT'); a.data.foreach_set('vector' if v.ndim==2 else 'value',v.ravel().astype('f'))
    if mat: me.materials.append(mat)
    if not link: return me
    o=bpy.data.objects.new(name,me); (c or bpy.context.scene.collection).objects.link(o); return o
def grid(xs,ys):
    X,Y=np.meshgrid(xs,ys,indexing='ij'); n,m=X.shape; i=np.arange(n*m).reshape(n,m); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4); return X,Y,F
def boxes(C,S,R=None):
    """여러 상자 한 메시. C 중심, S 크기, R 회전행렬"""
    q=np.array([(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)])/2.; f=np.array([(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); C=np.asarray(C,float); S=np.asarray(S,float); L=q[None]*S[:,None]; 
    if R is not None: L=np.einsum('nij,nkj->nki',R,L)
    V=(L+C[:,None]).reshape(-1,3); F=(f[None]+np.arange(len(C))[:,None,None]*8).reshape(-1,4); return V,F
# ───────── 재질
def ground_mat():
    q=N(_mat('Ground')); g=q.add('ShaderNodeNewGeometry').outputs['Position']; pm=q.attr('path','Fac'); sm=q.attr('stream','Fac'); big=q.noise(g,.055,4); mid=q.noise(g,.6,4); fine=q.noise(g,7,5,.65); peb=q.voro(g,16,'F1')
    c=q.mix(q.ss(big,.35,.65),(.105,.120,.026),(.300,.225,.066)); c=q.mix(q.ss(mid,.42,.68,0,.65),c,(.085,.115,.024)); c=q.mix(q.ss(fine,.3,.75,0,.55),c,(.33,.245,.10))
    e=q.math('ADD',pm,q.math('MULTIPLY',q.math('SUBTRACT',mid,.5),.55)); e=q.math('ADD',e,q.math('MULTIPLY',q.math('SUBTRACT',fine,.5),.35)); k=q.ss(e,.40,.62); d=q.mix(q.ss(fine,.25,.75),(.30,.180,.092),(.52,.355,.205)); d=q.mix(q.ss(mid,.35,.7,0,.4),d,(.225,.130,.066)); d=q.mix(q.ss(peb,.05,.22,.45,0),d,(.60,.47,.33)); c=q.mix(k,c,d); c=q.mix(sm,c,(.16,.115,.07))
    h=q.math('ADD',q.math('MULTIPLY',fine,.6),q.math('MULTIPLY',q.ss(peb,.0,.3,1,0),.4)); q.set(Base_Color=c,Roughness=.95,Specular_IOR_Level=.12,Normal=q.bump(h,.05,.9)); return finish(q)
def mountain_mat():
    q=N(_mat('Mountain')); g=q.add('ShaderNodeNewGeometry'); p=g.outputs['Position']; s=q.add('ShaderNodeSeparateXYZ'); q.l(g.outputs['Normal'],s.inputs[0]); n=q.noise(p,.012,6,.62); f=q.noise(p,.06,5,.65); c=q.mix(q.ss(q.math('ADD',s.outputs[2],q.math('MULTIPLY',q.math('SUBTRACT',f,.5),.45)),.62,.86),(.26,.185,.125),(.155,.165,.055)); c=q.mix(q.ss(n,.42,.66,0,.7),c,(.34,.245,.14)); c=q.mix(q.ss(f,.50,.68,0,.75),c,(.075,.100,.034)); sp=q.noise(p,.42,3,.7); c=q.mix(q.math('MULTIPLY',q.ss(sp,.52,.62),q.ss(f,.42,.60,0,.85)),c,(.036,.056,.018)); st=q.noise(q.vmap(p,(.02,.02,.16)),1.,4,.6); c=q.mix(q.ss(st,.45,.62,0,.45),c,(.40,.30,.19)); q.set(Base_Color=c,Roughness=1.,Specular_IOR_Level=.05,Normal=q.bump(q.noise(p,.05,9,.74),17,.75)); return finish(q)
def wood_mat(name='Wood',dark=(.120,.052,.018),mid=(.350,.168,.056),light=(.560,.310,.115),axis=0):
    """길이 방향 나뭇결 + 옹이 + 판재별 색 차이"""
    q=N(_mat(name)); p=q.attr('gr','Vector'); r=q.attr('rnd','Fac'); w=q.vadd(p,q.noise(q.vmap(p,(.5,1.6,1.6)),1.,3,out=1),.22); g=q.noise(q.vmap(w,(.55,14,14)),1.,6,.62); ring=q.math('SINE',q.math('MULTIPLY',q.noise(q.vmap(w,(.16,3.2,3.2)),1.,2),46.)); kn=q.voro(q.vmap(p,(.55,2.4,2.4)),1.,'F1'); c=q.mix(q.ss(g,.32,.68),dark,mid); c=q.mix(q.ss(ring,-.2,1.,0,.45),c,light); c=q.mix(q.ss(kn,.03,.13,.85,0),c,(.055,.022,.009)); c=q.hsv(c,h=.5,v=q.ss(r,0,1,.62,1.38)); big=q.noise(q.add('ShaderNodeNewGeometry').outputs['Position'],.22,4); c=q.mix(q.ss(big,.5,.75,0,.35),c,(.13,.075,.045)); h=q.math('ADD',q.math('MULTIPLY',g,.7),q.math('MULTIPLY',ring,.18)); q.set(Base_Color=c,Roughness=.72,Specular_IOR_Level=.28,Normal=q.bump(h,.03,.85)); return finish(q)
def rock_mat(name='Rock',k=1.):
    q=N(_mat(name)); p=q.attr('rest','Vector'); r=objrand(q); n=q.noise(p,2.2,7,.68); f=q.noise(p,9,5,.7); c=q.mix(q.ss(n,.35,.68),(.155,.115,.085),(.42,.335,.25)); c=q.mix(q.ss(f,.52,.72,0,.5),c,(.55,.46,.36)); s=q.add('ShaderNodeSeparateXYZ'); q.l(q.add('ShaderNodeNewGeometry').outputs['Normal'],s.inputs[0]); c=q.mix(q.math('MULTIPLY',q.ss(s.outputs[2],.5,.95),q.ss(n,.48,.62,0,.65)),c,(.115,.135,.035)); c=q.hsv(c,v=q.ss(r,0,1,.8*k,1.2*k)); q.set(Base_Color=c,Roughness=.9,Specular_IOR_Level=.2,Normal=q.bump(q.math('ADD',n,q.math('MULTIPLY',f,.4)),.12,.8)); return finish(q)
def leaf_mat(name,trans=.45,vlo=.75,vhi=1.25,hv=.02,rough=.55):
    """풀·잎: 뒤에서 드는 햇빛이 비쳐 노랗게 빛난다"""
    q=N(_mat(name)); c=q.attr('Col'); r=q.attr('rnd_i','Fac'); r2=objrand(q); c=q.hsv(c,h=q.ss(r2,0,1,.5-hv,.5+hv),v=q.ss(r2,0,1,vlo,vhi)); q.set(Base_Color=c,Roughness=rough,Specular_IOR_Level=.25); t=q.add('ShaderNodeBsdfTranslucent'); q.l(q.hsv(c,.492,1.08,1.35),t.inputs[0]); m=q.add('ShaderNodeMixShader'); m.inputs[0].default_value=trans; q.l(q.b.outputs[0],m.inputs[1]); q.l(t.outputs[0],m.inputs[2]); return finish(q,m.outputs[0])
def water_mat():
    q=N(_mat('Water')); p=q.attr('flow','Vector'); mp=q.add('ShaderNodeMapping'); q.l(p,mp.inputs['Vector']); mp.inputs['Scale'].default_value=(.45,1.3,1); d=mp.inputs['Location'].driver_add('default_value',0); d.driver.expression='-frame*0.030'; n=q.noise(mp.outputs[0],2.6,5,.6,.6); fo=q.attr('foam','Fac'); fm=q.ss(q.math('ADD',n,q.math('MULTIPLY',fo,.35)),.60,.74); c=q.mix(fm,(.050,.115,.120),(.80,.86,.86)); q.set(Base_Color=c,Roughness=q.ss(fm,0,1,.06,.6),Specular_IOR_Level=.6,Normal=q.bump(n,.12,.7)); return finish(q)
# ───────── 지형
def terrain(c):
    gm=ground_mat()
    def patch(name,xs,ys,dz=0.,f=None):
        X,Y,F=grid(xs,ys); Z=ground(X,Y)+dz
        if f: Z=f(X,Y,Z)
        d=pathdist(X,Y); edge=n2(X,Y,.35,8,3)*.9; w=2.35+.7*n2(X,Y,.08,9,2); return mk(name,np.stack([X.ravel(),Y.ravel(),Z.ravel()],1),F,gm,attrs=dict(path=sstep(w+1.0,w-.7,d+edge*.6).ravel(),stream=sstep(4.2,2.6,streamdist(X,Y)).ravel()),smooth=True,c=c)
    # 촘촘한 앞마당 + 성긴 들판 + 먼 언덕
    a=np.linspace(-22,14,226); b=np.linspace(-100,-84,101); patch('Ground_hero',a,b)
    xs=np.linspace(-130,130,326); ys=np.linspace(-170,60,289); X,Y,F=grid(xs,ys); cx,cy=X.ravel()[F].mean(1),Y.ravel()[F].mean(1); hole=(cx>-20)&(cx<12)&(cy>-98)&(cy<-86); o=patch('Ground_mid',xs,ys,f=lambda X,Y,Z:Z-.10*((X>-21.9)&(X<13.9)&(Y>-99.9)&(Y<-84.1))); m=o.data
    import bmesh; bm=bmesh.new(); bm.from_mesh(m); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.where(hole)[0]],context='FACES'); bm.to_mesh(m); bm.free()
    def hills(X,Y,Z): r=np.maximum(np.maximum(np.abs(X)-124,0),np.maximum(np.maximum(-164-Y,Y-54),0)); return Z*sstep(-20,60,r+1)+sstep(20,300,r)*(9*n2(X,Y,.006,21,3)+6)*1.-.25*sstep(8,0,r)*(r>0)
    g=np.sign(np.linspace(-1,1,221))*np.abs(np.linspace(-1,1,221))**2.0*1700; xs=np.unique(np.r_[g,-124,124]); ys=np.unique(np.r_[g[g>0]+54,-164,54,g[g<0]-164,np.r_[-164:54:12]]); X,Y,F=grid(xs,ys); inside=((np.abs(X.ravel()[F].mean(1))<124)&(Y.ravel()[F].mean(1)>-164)&(Y.ravel()[F].mean(1)<54)); Z=hills(X,Y,ground(X,Y)); mk('Ground_far',np.stack([X.ravel(),Y.ravel(),Z.ravel()],1),F[~inside],gm,attrs=dict(path=np.zeros(X.size),stream=np.zeros(X.size)),smooth=True,c=c)
    # 산: 능선 있는 다중 프랙털, 원경 두 겹
    mm=mountain_mat()
    for nm,r0,r1,h,sd,na in (('Mountain_near',430,980,120,31,1.0),('Mountain_far',900,1750,250,57,1.0)):
        th=np.radians(np.linspace(-15,195,620)); rr=np.linspace(0,1,120); T,R=np.meshgrid(th,rr,indexing='ij'); D=r0+(r1-r0)*R; X=D*np.cos(T); Y=D*np.sin(T)-60; P=np.stack([X.ravel(),Y.ravel()],1); rid=np.zeros(len(P)); amp=1.; fr=1/330.; w=1.
        for o in range(7): nn=1-np.abs(vnoise(np.c_[P*fr,np.full(len(P),sd+o*7.7)],sd+o)); nn=nn**2.1; rid+=nn*amp*w; w=np.clip(nn*1.5,0,1); amp*=.5; fr*=2.07
        lo=.55+.45*vnoise(np.c_[np.cos(T.ravel())*2.6,np.sin(T.ravel())*2.6,np.full(len(P),sd)],sd+3); env=np.sin(np.pi*np.clip(R.ravel()*1.05,0,1))**.8; Z=h*env*(.18+.82*rid*lo)-8; i=np.arange(X.size).reshape(X.shape); F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4); mk(nm,np.c_[P,Z],F,mm,smooth=True,c=c)
def stream(c):
    n=np.linspace(0,len(SX)-1,420).astype(int); P=SX[n]; d=np.gradient(P,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; nr=np.c_[-d[:,1],d[:,0]]; w=np.linspace(-1,1,15); V=[];fl=[];fo=[]
    for i in range(len(P)):
        W=2.7+.8*math.sin(i*.09)+.4*math.sin(i*.23)
        for v in w: q=P[i]+nr[i]*v*W; V.append((*q,float(ground(P[i,0],P[i,1]))+.62)); fl.append((SS[n[i]],v*W,0)); fo.append(abs(v)**4+.6*max(0,math.sin(i*.31)))
    k=len(w); i=np.arange(len(V)).reshape(-1,k); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4); V=np.array(V); z=V[:,2].reshape(-1,k); z[:]=np.convolve(np.pad(z[:,0],12,'edge'),np.ones(25)/25,'valid')[:,None]; V[:,2]=z.ravel(); mk('Stream',V,F,water_mat(),attrs=dict(flow=np.array(fl),foam=np.array(fo)),smooth=True,c=c)
# ───────── 방주: 300×50×30규빗(1규빗=0.45m로 시각화), 가로 판재·세로 버팀목·얕은 지붕·긴 변 중앙의 문
def ark(c):
    rng=np.random.default_rng(11); L,Wd_,H=135.,22.5,13.5; nb=22; bw=L/nb; rows=19; rh=(H-.9)/rows; wall=wood_mat('Ark_plank'); post=wood_mat('Ark_post',(.090,.040,.014),(.265,.125,.044),(.42,.225,.085)); roof=wood_mat('Ark_roof',(.105,.060,.030),(.27,.165,.082),(.42,.285,.155)); DW,DH=8.4,7.4; sill=RAMP[2]; inn=wood_mat('Ark_inner',(.020,.009,.004),(.062,.028,.011),(.105,.052,.020))
    def put(name,C,S,mat,ax,R=None,jit=1.):
        C=np.array(C,float); S=np.array(S,float); V,F=boxes(C,S,R); k=len(C); off=np.repeat(rng.random((k,3))*40,8,0); lc=(V-np.repeat(C,8,0)) if R is None else np.einsum('nji,nj->ni',np.repeat(R,8,0),V-np.repeat(C,8,0)); g=np.stack([lc[:,ax],lc[:,(ax+1)%3],lc[:,(ax+2)%3]],1)+off; o=mk(name,V,F,mat,attrs=dict(gr=g,rnd=np.repeat(rng.random(k),8)),c=c); b=o.modifiers.new('모서리','BEVEL'); b.width=min(.035,S.min()*.2); b.segments=1; b.limit_method='ANGLE'; o['설명']=name; return o
    C=[];S=[]
    for i in range(nb):
        x=-L/2+bw*(i+.5)
        for r in range(rows):
            z=.35+rh*(r+.5); parts=[(x,bw)]
            if abs(x)<DW/2+bw and z<sill+DH and z>sill-.2:
                l,rr=x-bw/2,x+bw/2; parts=[]
                if l<-DW/2: e=min(rr,-DW/2); parts.append(((l+e)/2,e-l))
                if rr>DW/2: e=max(l,DW/2); parts.append(((e+rr)/2,rr-e))
            for (cx,w) in parts: C.append((cx,.12+rng.normal(0,.018),z+rng.normal(0,.01))); S.append((w-.03,.26,rh-.045))
    put('Ark_front',C,S,wall,0); C=[];S=[]
    for i in range(nb):
        for r in range(0,rows,1): C.append((-L/2+bw*(i+.5),Wd_-.12,.35+rh*(r+.5))); S.append((bw-.03,.26,rh-.04))
    put('Ark_back',C,S,inn,0); C=[];S=[]
    for sx in (-1,1):
        for j in range(4):
            for r in range(rows+5):
                z=.35+rh*(r+.5); top=H-.2+(1-abs((Wd_/4*(j+.5))/Wd_*2-1))*2.6
                if z<top: C.append((sx*(L/2-.12)+rng.normal(0,.015),Wd_/4*(j+.5),z)); S.append((.26,Wd_/4-.03,rh-.045))
    put('Ark_side',C,S,wall,1); C=[];S=[]
    for i in range(nb+1):
        x=-L/2+bw*i
        if abs(x)<DW/2+.2: continue
        C+= [(x,-.16,H/2+.05),(x,Wd_+.16,H/2+.05)]; S+=[(.52,.50,H-.1)]*2
    for sx in (-1,1):
        for j in range(5): C.append((sx*(L/2+.16),Wd_/4*j,H/2+.2)); S.append((.5,.52,H+.2))
    for sx in (-1,1): C.append((sx*(DW/2+.35),-.36,(sill+DH)/2+.2)); S.append((.85,.80,sill+DH+.4))
    put('Ark_posts',C,S,post,2); C=[(0,-.40,sill+DH+.45)];S=[(DW+2.6,.86,.95)]
    for y in (-.20,Wd_+.20): C+=[(-L/4,y,.32),(L/4+0,y,.32)] if y>0 else [(-L/4-DW/4-.2,y,.32),(L/4+DW/4+.2,y,.32)]; S+=[(L/2,.62,.62)]*2 if y>0 else [(L/2-DW/2-.4,.62,.62)]*2
    for y in (-.12,Wd_+.12):
        for k in range(5): C.append((-L/2+L/5*(k+.5),y,H-.22)); S.append((L/5-.02,.56,.42))
    put('Ark_beams',C,S,post,0)
    # 지붕: 겹쳐 얹은 나무 널. 처마 아래로 빛이 드는 가는 틈
    C=[];S=[];R=[]; ov=1.5; half=Wd_/2+ov; pitch=math.atan2(2.75,half); sl=half/math.cos(pitch); nr=13; ncol=150
    for sd in (-1,1):
        for r in range(nr):
            for k in range(ncol):
                w=(L+2.4)/ncol; d=(r+.5)/nr*sl; y=Wd_/2+sd*(sl-d)*math.cos(pitch); z=H+.62+d*math.sin(pitch)-.0; a=(-pitch if sd>0 else pitch)-(.055*sd); a+=rng.normal(0,.012); C.append((-(L+2.4)/2+w*(k+.5)+rng.normal(0,.03),y,z+rng.normal(0,.02)+.05)); S.append((w*rng.uniform(.88,1.0),sl/nr*1.32+rng.uniform(0,.10),.10)); ca,sa=math.cos(a),math.sin(a); R.append([[1,0,0],[0,ca,-sa],[0,sa,ca]])
    o=put('Ark_roof',C,S,roof,1,np.array(R)); o.modifiers.clear(); put('Ark_ridge',[(-L/2-1.2+(L+2.4)/12*(i+.5),Wd_/2,H+.62+2.80) for i in range(12)],[((L+2.4)/12-.02,.8,.34)]*12,post,0)
    put('Ark_rafter',[(-L/2+bw*i*.5,-.75,H+.42) for i in range(nb*2+1)],[(.24,1.9,.30)]*(nb*2+1),post,1)
    # 문: 좌우로 활짝 연 두짝문 + 안쪽 바닥·칸막이·기둥
    C=[];S=[]
    for sx in (-1,1):
        for k in range(7): C.append((sx*(DW/2+.75+k*.58),-.62-.02*(k%2),sill+DH/2)); S.append((.55,.16,DH-.25))
    put('Ark_door',C,S,wall,2); put('Ark_doorbar',[(sx*(DW/2+2.5),-.76,z) for sx in (-1,1) for z in (sill+1.1,sill+DH/2,sill+DH-1.1)],[(4.1,.16,.34)]*6,post,0)
    C=[(0,k*.62+.3,sill-.1) for k in range(35)]; S=[(26,.60,.2)]*35; put('Ark_floor',C,S,post,0); C=[];S=[]
    for x in (-9.5,-5.2,5.2,9.5):
        for y in (4.5,10,16): C.append((x,y,sill+3.9)); S.append((.5,.5,7.8))
    put('Ark_inposts',C,S,inn,2); C=[(0,y,sill+7.7) for y in (4.5,10,16)]; S=[(26,.5,.55)]*3; put('Ark_inbeams',C,S,inn,0)
    C=[];S=[]
    for sx in (-1,1):
        for y in np.arange(5,20,1.4): 
            for z in (.7,1.5,2.3): C.append((sx*6.4,y,sill+z)); S.append((.12,1.35,.42))
    put('Ark_stalls',C,S,inn,1); put('Ark_ceiling',[(0,11,sill+8.2)],[(28,21,.2)],inn,0)
    # 경사로
    y0,y1,h=RAMP; Lr=math.hypot(y1-y0,h); a=math.atan2(h,y1-y0); n=26; Rm=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]); C=[];S=[]
    for i in range(n): u=(i+.5)/n; C.append((rng.normal(0,.03),y0+(y1-y0)*u,h*u-.07)); S.append((7.6+rng.uniform(-.12,.12),Lr/n-.025,.13))
    put('Ramp_deck',C,S,wall,0,np.tile(Rm,(n,1,1))); C=[];S=[];R=[]
    for sx in (-1,1):
        for z,s in ((.62,.13),(1.22,.17)): C.append((sx*3.75,(y0+y1)/2,h/2+z)); S.append((.13,Lr,s)); R.append(Rm)
        C.append((sx*3.6,(y0+y1)/2,h/2-.28)); S.append((.3,Lr,.34)); R.append(Rm)
    put('Ramp_rail',C,S,post,1,np.array(R)); put('Ramp_post',[(sx*3.75,y0+.15+(y1-y0-.3)*k/6,h*(k/6)+.62) for sx in (-1,1) for k in range(7)],[(.2,.2,1.5)]*14,post,2)
    q=N(_mat('Lamp_glow')); e=q.add('ShaderNodeEmission'); e.inputs[0].default_value=(1,.52,.17,1); e.inputs[1].default_value=9.; gl=finish(q,e.outputs[0]); from sculpt import sphere
    for k,(x,y,z) in enumerate(((-5.2,4.2,sill+4.2),(5.2,4.2,sill+4.2),(-5.2,9.7,sill+4.2),(5.2,9.7,sill+4.2),(0,15.7,sill+5.))): v,f=sphere((0,0,0),1.,10,8)[:2]; mk(f'등불{k}',v*[.15,.15,.22]+[x,y-.38,z],f,gl,smooth=True,c=c)
    for k,(x,y,z) in enumerate(((-4.2,7,sill+4.6),(4.2,9,sill+4.6),(0,16,sill+5.))): l=bpy.data.lights.new(f'등잔{k}','POINT'); l.energy=(1100,1100,700)[k]; l.color=(1,.60,.26); l.shadow_soft_size=.25; o=bpy.data.objects.new(f'등잔{k}',l); o.location=(x,y,z); c.objects.link(o)
# ───────── 식물 부품
def blades(n,spread,h,w,bend,rng,seg=3,c0='#3f551c',c1='#9fa742',dry=.22,cdry='#cdb062'):
    V=[];F=[];C=[]; c0,c1,cd=rgb(c0),rgb(c1),rgb(cdry)
    for i in range(n):
        p=rng.normal(0,spread,2); a=rng.uniform(0,2*np.pi); hh=h*rng.uniform(.55,1.2); d=np.array([np.cos(a),np.sin(a)]); s=np.array([-d[1],d[0]])*w*rng.uniform(.7,1.25)*.5; b=bend*hh*rng.uniform(.3,1.3); tw=rng.normal(0,.4); col1=cd if rng.random()<dry else c1; k=len(V); g=rng.uniform(.8,1.2)
        for j in range(seg+1):
            u=j/seg; q=p+d*b*u**2; z=hh*(u-.18*(b/hh)*u*u); ww=(1-u**1.8)*1.; col=(c0*(1-u)**1.3+col1*(1-(1-u)**1.3))*g
            if j<seg: V+=[(*(q-s*ww),z-.01),(*(q+s*ww),z-.01)]; C+=[col,col]
            else: V.append((*q,z)); C.append(col)
        for j in range(seg-1): F+=[(k+2*j,k+2*j+1,k+2*j+3),(k+2*j,k+2*j+3,k+2*j+2)]
        F.append((k+2*seg-2,k+2*seg-1,k+2*seg))
    return np.array(V),np.array(F),np.array(C)
def join(parts):
    V=[];F=[];C=[];n=0
    for v,f,c in parts: V.append(v);F.append(np.asarray(f)+n);C.append(np.broadcast_to(c,(len(v),3)));n+=len(v)
    return np.vstack(V),np.vstack(F),np.vstack(C)
def daisy(rng,h=.20,petal='#fbf6ea',core='#e7a91c',r=.017,np_=13):
    P=[]; lean=rng.normal(0,.03,2); top=np.array([lean[0],lean[1],h]); v,f,t=horn([(0,0,0),(lean[0]*.3,lean[1]*.3,h*.5),tuple(top)],[.0016,.0014,.0012],nv=5,sub=3); P.append((v,f,rgb('#5c7a28'))); nr=np.array([lean[0]*4,lean[1]*4,1.]); nr/=np.linalg.norm(nr); a=np.cross(nr,[0,1.,0]); a/=np.linalg.norm(a); b=np.cross(nr,a); V=[];F=[]
    for i in range(np_):
        th=2*np.pi*i/np_+rng.normal(0,.05); d=a*np.cos(th)+b*np.sin(th); s=np.cross(nr,d)*r*.20; k=len(V); R=r*rng.uniform(.9,1.1); V+=[top+d*R*.2-s*.6,top+d*R*.2+s*.6,top+d*R*.8-s+nr*R*.12,top+d*R*.8+s+nr*R*.12,top+d*R+nr*R*.05]; F+=[(k,k+1,k+3),(k,k+3,k+2),(k+2,k+3,k+4)]
    P.append((np.array(V),np.array(F),rgb(petal))); m=8; V=[top+nr*r*.18]; [V.append(top+(a*np.cos(2*np.pi*i/m)+b*np.sin(2*np.pi*i/m))*r*.27+nr*r*.05) for i in range(m)]; P.append((np.array(V),np.array([(0,1+i,1+(i+1)%m) for i in range(m)]),rgb(core))); return join(P)
def lavender(rng,h=.30,c='#8f63c8'):
    P=[]; 
    for s in range(rng.integers(3,6)):
        b=rng.normal(0,.03,2); t=b+rng.normal(0,.05,2); hh=h*rng.uniform(.75,1.15); v,f,_=horn([(*b,0),(*((b+t)/2),hh*.55),(*t,hh)],[.0018,.0015,.001],nv=4,sub=3); P.append((v,f,rgb('#5f7a35'))); n=26; V=[];F=[]
        for i in range(n):
            u=.52+.48*i/n; p=np.array([*(b+(t-b)*u),hh*u]); th=i*2.4; r=.013*(1.15-.75*(u-.52)/.48); d=np.array([np.cos(th),np.sin(th),.6]); s_=np.cross(d,[0,0,1.])*.55; k=len(V); V+=[p,p+d*r*.7+s_*r*.7,p+d*r*1.3,p+d*r*.7-s_*r*.7]; F+=[(k,k+1,k+2),(k,k+2,k+3)]
        P.append((np.array(V),np.array(F),rgb(c)*rng.uniform(.8,1.25)))
    return join(P)
def leafcloud(rng,centers,radii,n,size,c0,c1,flat=.8):
    k=rng.choice(len(centers),n,p=np.array(radii)**2/np.sum(np.array(radii)**2)); d=rng.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; rr=rng.uniform(.55,1.03,n)**.6; P=np.array(centers)[k]+d*(np.array(radii)[k]*rr)[:,None]*[1,1,flat]; nr=d*.6+rng.normal(size=(n,3))*.6+[0,0,.45]; nr/=np.linalg.norm(nr,axis=1)[:,None]; a=np.cross(nr,rng.normal(size=(n,3))); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(nr,a); s=size*rng.uniform(.6,1.3,n)[:,None]
    V=np.stack([P-a*s,P+b*s*.42-nr*s*.1,P+a*s,P-b*s*.42-nr*s*.1],1).reshape(-1,3); i=np.arange(n)[:,None]*4; F=np.vstack([i+[0,1,2],i+[0,2,3]]); g=sstep(-.6,.9,d[:,2]+rng.normal(0,.35,n)); C=np.repeat(mix(rgb(c0)[None],rgb(c1)[None],g)*rng.uniform(.75,1.25,n)[:,None],4,0); return V,F,C
def tree(rng,H=14,trunk=.85,leaves=26000,lean=(1.5,0),spread=1.,size=.17,c0='#33471a',c1='#93a136'):
    """가지가 갈라지며 가늘어지는 나무. 잎은 가지 끝 덩어리에"""
    B=[];tips=[]
    def grow(p,d,r,L,dep):
        pts=[p];rad=[r]; q=p.copy(); dd=d.copy(); m=5
        for i in range(m): dd=dd+rng.normal(0,.16+.05*dep,3)+np.array([0,0,.05*dep-.02]); dd/=np.linalg.norm(dd); q=q+dd*L/m; pts.append(q.copy()); rad.append(r*(1-.42*(i+1)/m))
        v,f,_=horn(pts,rad,nv=max(6,18-dep*4),sub=3); B.append((v,f,1.)); 
        if dep>=3 or r<.05: tips.append((q,L)); return
        for k in range(rng.integers(3,5) if dep<2 else 3):
            a=rng.uniform(0,2*np.pi); ax=np.cross(dd,[np.cos(a),np.sin(a),.2]); ax/=np.linalg.norm(ax); th=rng.uniform(.45,.95)*spread; nd=dd*np.cos(th)+ax*np.sin(th); w=rng.uniform(.55,1.); grow(pts[-1]*w+pts[-2-rng.integers(0,2)]*(1-w),nd,rad[-1]*rng.uniform(.62,.82),L*rng.uniform(.62,.82),dep+1)
        tips.append((q,L*.7))
    grow(np.array([0,0,-.4]),nz_(np.array([lean[0]*.12,lean[1]*.12,1.])),trunk,H*.36,0); V,F,_=join([(v,f,np.ones(3)) for v,f,_ in B]); lo=V[:,2]<1.2; an=np.arctan2(V[:,1],V[:,0]); V[lo,:2]*=(1+(.35+.35*np.sin(an[lo]*5))*np.clip(1-V[lo,2]/1.2,0,1)[:,None].ravel()**2)[:,None]; tp=np.array([t for t,_ in tips]); tr=[max(.8,l*.62) for _,l in tips]; LV=leafcloud(rng,tp,tr,leaves,size,c0,c1,.75); return (V,F),LV,tp,tr
def nz_(v): return v/np.linalg.norm(v)
def rock(rng,seed):
    from skimage import measure
    n=34; g=np.linspace(-1.45,1.45,n); X,Y,Z=np.meshgrid(g,g,g,indexing='ij'); P=np.stack([X.ravel(),Y.ravel(),Z.ravel()],1); d=np.linalg.norm(P*[1/1.15,1/.85,1/.62],axis=1)-1
    for k in range(9): a=rng.normal(size=3); a/=np.linalg.norm(a); a[2]=abs(a[2])*.8; d=np.maximum(d,(P@a)-rng.uniform(.52,.80))
    d+=.16*fbm(P*1.4,4,seed); V,F,_,_=measure.marching_cubes(d.reshape(n,n,n),0,spacing=(g[1]-g[0],)*3); return V-1.45,F
def bark_mat():
    q=N(_mat('Bark')); p=q.add('ShaderNodeTexCoord').outputs['Object']; w=q.vadd(p,q.noise(p,1.2,3,out=1),.4); v=q.voro(q.vmap(w,(5,5,.9)),1.6,'DISTANCE_TO_EDGE'); f=q.noise(q.vmap(p,(6,6,1.2)),2.5,5); c=q.mix(q.ss(v,0,.28),(.055,.032,.018),(.26,.165,.095)); c=q.mix(q.ss(f,.5,.75,0,.5),c,(.36,.27,.17)); q.set(Base_Color=c,Roughness=.95,Specular_IOR_Level=.1,Normal=q.bump(q.math('ADD',q.ss(v,0,.3),q.math('MULTIPLY',f,.4)),.08,1.)); return finish(q)
