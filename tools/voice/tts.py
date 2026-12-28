import sherpa_onnx as S, numpy as np, soundfile as sf, os
from nhan_dang import rec,R
d='x/sup/'
t=S.OfflineTts(S.OfflineTtsConfig(model=S.OfflineTtsModelConfig(supertonic=S.OfflineTtsSupertonicModelConfig(d+'duration_predictor.int8.onnx',d+'text_encoder.int8.onnx',d+'vector_estimator.int8.onnx',d+'vocoder.int8.onnx',d+'tts.json',d+'unicode_indexer.bin',d+'voice.bin'),num_threads=4)))
print(t.sample_rate,t.num_speakers)
def g(txt,sid,speed=.8):
    c=S.GenerationConfig(); c.sid=sid; c.speed=speed; c.num_steps=12; c.extra={'lang':'vi'}
    a=t.generate(txt,c); return np.array(a.samples),a.sample_rate
if __name__=='__main__':
    os.makedirs('raw2',exist_ok=True)
    for sid in range(t.num_speakers):
        for i,txt in enumerate(['Đô, rê, mi, pha, son, la, xi.','Một, hai, ba, bốn, năm, sáu, bảy, tám, chín, mười, mười một, mười hai.','Đô.','Rê.','Pha.','Xi.']):
            x,sr=g(txt,sid); sf.write(f'raw2/s{sid}_{i}.wav',x,sr); print(sid,round(len(x)/sr,2),round(float(abs(x).max()),2),txt,'=>',rec(R,x,sr))
