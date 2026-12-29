# công thức: đoạn chép từ tệp gốc + byte mới
import json,base64,hashlib,sys,zlib
a=open(sys.argv[1],'rb').read(); b=open(sys.argv[2],'rb').read()
K=64; idx={}
for i in range(0,len(a)-K,K): idx.setdefault(a[i:i+K],i)
ops=[];lit=bytearray();p=0;flush=lambda:(ops.append(base64.b64encode(bytes(lit)).decode()),lit.clear()) if lit else None
last=0
while p<len(b):
    i=idx.get(b[p:p+K]) if len(b)-p>=K else None
    if i is not None:
        q=min(len(a)-i,len(b)-p); lo,step=0,1<<20
        n=0
        while n<q and a[i+n:i+n+step]==b[p+n:p+n+step] and n+step<=q: n+=step
        while n<q and a[i+n]==b[p+n]: n+=1
        flush(); ops.append([i,n]); p+=n
    else: lit.append(b[p]); p+=1
flush()
r=b''.join(a[o[0]:o[0]+o[1]] if isinstance(o,list) else base64.b64decode(o) for o in ops); assert r==b
s=json.dumps(ops,separators=(',',':')); print(len(s),len(ops),len(zlib.compress(s.encode())))
open(sys.argv[3],'w').write(s)
