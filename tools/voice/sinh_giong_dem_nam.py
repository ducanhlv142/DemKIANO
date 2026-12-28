import sys,os,numpy as np,json; 
from tts import g
from nhan_dang import rec,R
from scipy.signal import resample_poly
W=['Một','Hai','Ba','Bốn','Năm','Sáu','Bảy','Tám','Chín','Mười','Mười một','Mười hai']; sid=int(sys.argv[1]); D='../../src/voice/'; out=[];pos=0;items=[]
for i,w in enumerate(W):
    best=None
    for sp in (1.15,1.0,1.3,.9):
        x,sr=g(w+'.',sid,sp); h=int(sr*.005); e=np.array([np.sqrt(np.mean(x[k:k+h]**2)) for k in range(0,len(x)-h,h)]); pk=e.argmax(); a=b=pk
        while a>0 and e[max(0,a-6):a].max()>e[pk]*.03: a-=1
        while b<len(e)-1 and e[b+1:b+8].max()>e[pk]*.06: b+=1
        y=resample_poly(x[max(0,a)*h:(b+1)*h],160,294); y=y/np.sqrt(np.mean(y**2))*.16; y=np.clip(y,-1,1); k=480; y[-k:]*=np.linspace(1,0,k); y[:48]*=np.linspace(0,1,48)
        t=rec(R,y,24000); ok=t.lower().replace('mươi','mười')==w.lower(); print(i+1,sp,round(len(y)/24000,2),t,ok)
        if ok: best=y;break
        best=y if best is None else best
    q=(best*32767).astype('<i2'); items.append(dict(n=i+1,at=[pos,len(q)])); pos+=len(q); out.append(q)
np.concatenate(out).tofile(D+'dem_nam.bin'); json.dump(dict(id='dem_nam',sampleRate=24000,items=items),open(D+'dem_nam.json','w')); print(pos*2/1e6)
