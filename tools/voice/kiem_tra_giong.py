import sys,json,numpy as np
from nhan_dang import rec,R,W
vid=sys.argv[1]; D='../../src/voice/'
m=json.load(open(D+vid+'.json')); b=np.fromfile(D+vid+'.bin','<i2')/32768; sr=m['sampleRate']; S=['do','re','mi','fa','sol','la','si']
def note(s,midi,dur):
    it=min([i for i in m['items'] if i['syl']==s],key=lambda i:abs(i['midi']-midi)); y=b[it['main'][0]:sum(it['main'])]; r=2**((midi-it['midi'])/12)
    n=int(dur*sr); p=np.arange(n)*r; ls,le=it['loopStart']*sr,it['loopEnd']*sr; p=np.where(p<le,p,ls+(p-ls)%(le-ls)); o=np.interp(p,np.arange(len(y)),y)
    k=int(.03*sr)
    if 'coda' in it:
        c=b[it['coda'][0]:sum(it['coda'])]; q=np.interp(np.arange(int(len(c)/r))*r,np.arange(len(c)),c); q=q[:n]; x=int(.02*sr); st=n-len(q)
        o[st:st+x]*=np.linspace(1,0,min(x,n-st)); o[st+x:]=0; q[:x]*=np.linspace(0,1,x); o[st:]+=q
    o[-k:]*=np.linspace(1,0,k); return o
def f0(x,midi):
    x=x[int(.15*sr):int(.45*sr)]; f=440*2**((midi-69)/12); X=np.abs(np.fft.rfft(x*np.hanning(len(x)),2**19)); fr=np.fft.rfftfreq(2**19,1/sr); best=[]
    for h in (1,2): 
        w=(fr>f*h*.97)&(fr<f*h*1.03); best.append(1200*np.log2(fr[w][X[w].argmax()]/(f*h)))
    return best
sys.stderr=open('/dev/null','w')
for midi in range(m['low'],m['high']+1,4):
    for d in (.5,.9):
        x=np.concatenate([np.concatenate([note(s,midi,d),np.zeros(int(.05*sr))]) for s in S]); print(vid,midi,d,'|',rec(R,x,sr),'|',rec(W,x,sr), '| cent',np.round(max((f0(note(s,midi,.9),midi)[0] for s in S),key=abs),1),flush=True)
base=60 if vid=='nu' else 48
x=np.concatenate([np.concatenate([note(s,base+k,.6),np.zeros(int(.05*sr))]) for s,k in zip(S,[0,2,4,5,7,9,11])]); print('scale',rec(R,x,sr),'|',rec(W,x,sr))
import soundfile as sf; sf.write(vid+'_scale.wav',x,sr)
