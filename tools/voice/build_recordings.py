"""Build opt-in voices from recorded syllables. See public/voices/NOTICE.txt."""
from pathlib import Path
import sys
import json
import numpy as np
import soundfile as sf
import pyworld as pw
from scipy.signal import resample_poly
import build_voice as dsp

SR = dsp.SR
# Original lead-in and vowel landmarks in milliseconds. S comes from So, i from Ti.
CUTS = {
    'jennifer': [(114,143), (112,132), (83,137), (80,128), (12,134), (68,135), (121,146)],
    'chengu': [(102,130), (78,135), (66,130), (36,126), (12,134), (66,136), (88,101)],
    'katy': [(8,52), (26,96), (19,84), (175,265), (211,322), (49,94), (34,102)],
}


def pack(root, vid, out):
    low = 43 if vid == 'chengu' else 53
    high = low + 24
    meta = dict(id=vid, sampleRate=SR, step=4, low=low, high=high, items=[])
    data, pos = [], 0
    for i, syl in enumerate(dsp.SYL):
        source = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti'][i]
        key = (48 if vid == 'chengu' else 60) + [0, 2, 4, 5, 7, 9, 11][i]
        path = root / vid / ('notes-orig' if vid == 'katy' else 'notes') / f'note{key:03}-{source}.wav'
        wav, sr = sf.read(path, always_2d=True)
        x = resample_poly(wav.mean(axis=1), SR, sr)
        onset, vowel = CUTS[vid][i]
        prefix = x[onset*24:vowel*24]
        if syl == 'sol':
            # No final L in these recordings. Do not fabricate a nasal ending.
            sibilant = x[onset*24:(vowel-18)*24]
        if syl == 'si':
            prefix = sibilant
        n = min(len(prefix), 24 * (82 if syl in dsp.UNVOICED else 55))
        prefix = resample_poly(prefix, n, len(prefix))
        energy = np.sqrt(np.convolve(prefix ** 2, np.ones(240) / 240, 'same'))
        prefix *= np.clip(.055 / (energy + 1e-7), 0.15, 100)
        prefix = prefix * (.065 / np.sqrt(np.mean(prefix ** 2)))
        prefix[:48] *= np.linspace(0, 1, 48)
        # Keep the real consonant. Correct the sustained vowel using the existing WORLD pipeline.
        x = np.ascontiguousarray(x[:SR])
        f0, t = pw.dio(x, SR, f0_floor=71, f0_ceil=650, frame_period=5.)
        ref = 440 * 2 ** ((key - 69) / 12)
        f0 = np.where((f0 > ref * .85) & (f0 < ref * 1.15), f0, ref)
        sp = pw.cheaptrick(x, f0, t, SR, f0_floor=71)
        ap = pw.d4c(x, f0, t, SR, fft_size=(sp.shape[1] - 1) * 2)
        d = dict(a=vowel // 5, v=vowel // 5, b=len(t), sp=sp, ap=ap)
        for midi in range(low, high + 1, 4):
            parts, info = dsp.build(d, 'mi', midi)
            y = parts[0]
            fade = min(n // 2, 192)
            w = np.linspace(0, 1, fade)
            y[:fade] = prefix[-fade:] * (1 - w) + y[:fade] * w
            y = np.concatenate([prefix[:-fade], y])
            for k in ['loopStart', 'loopEnd', 'vowel']:
                info[k] += (n - fade) / SR
            assert np.isfinite(y).all() and info['loopStart'] > info['vowel'] > 0
            pcm = np.clip(y * 32767, -32767, 32767).astype('<i2')
            meta['items'].append(dict(syl=syl, **info, main=[pos, len(pcm)]))
            pos += len(pcm)
            data.append(pcm)
    np.concatenate(data).tofile(out / f'{vid}.bin')
    (out / f'{vid}.json').write_text(json.dumps(meta) + '\n')
    print(vid, pos * 2, flush=True)


if __name__ == '__main__':
    for voice in CUTS:
        pack(Path(sys.argv[1]) / 'samples', voice, Path('src/voice'))
