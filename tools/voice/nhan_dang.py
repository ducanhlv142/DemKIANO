import sherpa_onnx,soundfile as sf,sys,numpy as np
d='x/sherpa-onnx-zipformer-vi-int8-2025-04-20/'
R=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d+'encoder-epoch-12-avg-8.int8.onnx',decoder=d+'decoder-epoch-12-avg-8.onnx',joiner=d+'joiner-epoch-12-avg-8.int8.onnx',tokens=d+'tokens.txt',num_threads=2,decoding_method='modified_beam_search')
w='x/sherpa-onnx-whisper-small/'
W=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=w+'small-encoder.int8.onnx',decoder=w+'small-decoder.int8.onnx',tokens=w+'small-tokens.txt',language='vi',num_threads=2)
def rec(r,x,sr):
    s=r.create_stream(); s.accept_waveform(sr,np.concatenate([np.zeros(sr//3),x,np.zeros(sr//3)]).astype('f4')); r.decode_stream(s); return s.result.text.strip()
if __name__=='__main__':
    for f in sys.argv[1:]:
        x,sr=sf.read(f); print(f,'| zip:',rec(R,x,sr),'| whisper:',rec(W,x,sr))
