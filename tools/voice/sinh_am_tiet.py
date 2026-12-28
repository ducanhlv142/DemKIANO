import sys,os,soundfile as sf,numpy as np,pyworld as pw
from tts import g
sid=int(sys.argv[1]); os.makedirs('src',exist_ok=True)
for k,v in {'do':'Đô','re':'Rê','mi':'Mi','fa':'Pha','sol':'Son','la':'La','si':'Xi'}.items():
    x,sr=g(v+'.',sid,.75); sf.write(f'src/{sid}_{k}.wav',x,sr)
    f,t=pw.harvest(x,sr,f0_floor=70,f0_ceil=500); 
    n=int(sr*.02); e=[20*np.log10(np.sqrt(np.mean(x[i:i+n]**2))+1e-6) for i in range(0,len(x)-n,n)]
    print(sid,k,len(x)/sr,'E',' '.join('%d'%q for q in e)); print('  f0',' '.join('%d'%q for q in f[::4]))
