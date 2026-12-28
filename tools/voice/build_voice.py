"""Dựng gói giọng xướng âm từ 7 tệp WAV (do re mi fa sol la si).

Dùng: python build_voice.py <thư mục wav> <tiền tố tệp> <id giọng> <midi thấp> <midi cao> <thư mục ra> [tỉ lệ formant]
Tỉ lệ formant: 1 giữ nguyên; lớn hơn 1 nghe trẻ và nhỏ người hơn; nhỏ hơn 1 nghe trầm, dày hơn.
Mỗi âm tiết được tách thành phụ âm đầu / nguyên âm ngân (vùng lặp) / âm cuối, rồi tổng hợp lại bằng
WORLD vocoder ở từng cao độ gốc cách nhau STEP bán âm. Trình duyệt chỉ còn dịch tối đa STEP/2 bán âm.
Cần: numpy scipy soundfile pyworld (setuptools<80).
"""
import sys, json, os
import numpy as np, soundfile as sf, pyworld as pw
from scipy.signal import resample_poly

SR = 24000
STEP = 4
FP = 5.0  # ms mỗi khung
SYL = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']
UNVOICED = {'fa', 'sol', 'si'}
CONS_MAX = {'do': 10, 're': 14, 'mi': 14, 'fa': 18, 'sol': 22, 'la': 14, 'si': 22}  # khung 5 ms
LEAD = 24  # 120 ms đầu nguyên âm giữ chuyển động miệng tự nhiên, nhờ vậy nghe ra chữ


def analyse(path, name):
    x, sr = sf.read(path)
    if x.ndim > 1:
        x = x.mean(axis=1)
    x = resample_poly(x, SR, sr) if sr != SR else x
    x = x.astype(np.float64)
    hop = int(SR * FP / 1000)
    n = len(x) // hop
    pad = np.pad(x, (hop, hop * 2))
    e = np.array([20 * np.log10(np.sqrt(np.mean(pad[i * hop:i * hop + 3 * hop] ** 2)) + 1e-7) for i in range(n)])
    pk = int(np.argmax(e))
    top = e[pk]
    a = pk
    while a > 0 and e[a - 1] > top - 28:
        a -= 1
    b = pk
    while b < n - 1 and e[b + 1] > top - 22:
        b += 1
    # đầu nguyên âm: năng lượng dưới 1 kHz đạt gần đỉnh
    spec = np.abs(np.fft.rfft(np.stack([np.pad(x, (512, 1024))[i * hop:i * hop + 1024] * np.hanning(1024) for i in range(n)]), axis=1)) ** 2
    fr = np.fft.rfftfreq(1024, 1 / SR)
    low = 10 * np.log10(spec[:, (fr > 80) & (fr < 1000)].sum(axis=1) + 1e-9)
    v = a
    while low[v] < low[a:b].max() - 7:
        v += 1
    f0, t = pw.harvest(x, SR, f0_floor=70, f0_ceil=450, frame_period=FP)
    f0 = pw.stonemask(x, f0, t, SR)
    med = np.median(f0[v + 4:v + 30][f0[v + 4:v + 30] > 0])
    f0v = np.where(np.abs(np.log2(np.maximum(f0, 1) / med)) < .6, f0, med)  # sửa lỗi quãng tám
    f0v[:v if name in UNVOICED else 0] = 0
    sp = pw.cheaptrick(x, f0v, t, SR, f0_floor=71)
    ap = pw.d4c(x, f0v, t, SR, fft_size=(sp.shape[1] - 1) * 2)
    hf = 10 * np.log10(spec[:, (fr > 1200) & (fr < 4000)].sum(axis=1) + 1e-9) - low
    return dict(a=a, v=v, b=b, sp=sp, ap=ap, hf=hf, low=low, e=e)


def warp(d, k):
    if k == 1:
        return d
    n = d['sp'].shape[1]
    src = np.minimum(np.arange(n) / k, n - 1)
    lo = src.astype(int)
    hi = np.minimum(lo + 1, n - 1)
    t = src - lo
    d['sp'] = np.exp(np.log(d['sp'][:, lo]) * (1 - t) + np.log(d['sp'][:, hi]) * t).copy(order='C')
    d['ap'] = (d['ap'][:, lo] * (1 - t) + d['ap'][:, hi] * t).copy(order='C')
    return d


def build(d, name, midi):
    f = 440 * 2 ** ((midi - 69) / 12)
    first = min(d['a'], d['v'] - 12) if name in UNVOICED else d['a']  # /f/ rất nhỏ, đừng để bị cắt mất
    cons = list(range(max(first, d['v'] - CONS_MAX[name]), d['v']))
    lead = list(range(d['v'], d['v'] + LEAD))  # đoạn chuyển từ phụ âm vào nguyên âm
    st = list(range(d['v'] + LEAD, min(d['v'] + LEAD + 20, d.get('nas', 10 ** 6) - 14, d['b'] - 6)))
    st = st if len(st) >= 4 else list(range(d['v'] + LEAD - 4, d['v'] + LEAD))
    pp = st + st[::-1][1:-1]  # vùng ổn định đi tới rồi lui để khép vòng
    loopfr = (pp * 6)[:len(pp) * max(1, round(90 / len(pp)))]
    body = cons + lead + loopfr + loopfr[:20]
    coda = []
    if name == 'sol':
        coda = list(range(d['nas'] - 14, min(d['nas'] + 16, d['b'])))

    # nguyên âm ngân: giữ năng lượng phẳng và chỉ chừa 25% dao động phổ để vòng lặp không đập nhịp
    env = d['sp'].copy()
    mean = np.exp(np.log(env[st]).mean(axis=0))
    for i in st:
        e = mean ** .75 * env[i] ** .25
        env[i] = e * mean.sum() / e.sum()
    for j, i in enumerate(lead[-6:]):
        k = (j + 1) / 7
        env[i] = env[i] ** (1 - k) * mean ** k

    # âm cơ bản không được yếu hơn họa âm mạnh nhất quá 6 dB, nếu không tai (và máy đo) dễ nghe thành cao hơn một quãng tám
    fr = np.arange(env.shape[1]) * SR / 2 / (env.shape[1] - 1)
    har = np.round(np.arange(1, int(6000 / f) + 1) * f / fr[1]).astype(int)
    ramp = np.clip((1.75 * f - fr) / (.5 * f), 0, 1)  # chỉ nâng quanh âm cơ bản, bỏ nguyên từ họa âm thứ hai

    clean = 1 - .9 * ramp  # chỗ được nâng phải là âm sạch, không nâng luôn tiếng hơi

    def lift(sp):
        need = np.clip(sp[:, har].max(axis=1) * 10 ** -.6 / sp[:, har[0]], 1, 10 ** 1.2)  # tối đa 12 dB, nâng nữa thì nguyên âm đổi màu
        out = sp * need[:, None] ** ramp
        return (out * (sp[:, har].sum(axis=1) / out[:, har].sum(axis=1))[:, None]).copy(order='C')  # giữ nguyên độ to

    def synth(idx, uv):
        sp = env[idx].copy(order='C')
        q = uv if name in UNVOICED else 0
        sp[q:] = lift(sp[q:])
        ap = d['ap'][idx].copy(order='C')
        f0 = np.full(len(idx), f)
        if name in UNVOICED:
            f0[:uv] = 0
            ap[:uv] = 1
            ap[uv:] = np.minimum(ap[uv:], .6)
            ap[uv:] *= clean
        else:
            ap = np.minimum(ap, .6) * clean
        return pw.synthesize(f0, sp, ap, SR, FP)

    y = synth(body, len(cons))
    s2 = lambda k: int(round(k * FP / 1000 * SR))
    ls = s2(len(cons) + len(lead))
    period = SR / f
    L = int(round(round(s2(len(loopfr)) / period) * period))  # vòng lặp là bội chu kỳ
    X = s2(12)
    w = np.linspace(0, 1, X)
    end = ls + X + L
    # ghép chéo cuối vòng về trước điểm bắt đầu (cùng pha nên cộng biên độ)
    y[end - X:end] = y[end - X:end] * (1 - w) + y[ls:ls + X] * w
    y = y[:end]
    ref = np.sqrt(np.mean(y[ls + X:end] ** 2))
    y = y / ref * .16
    h = s2(1)
    y[:h] *= np.linspace(0, 1, h)
    # giữ tương quan to nhỏ tự nhiên giữa phụ âm và nguyên âm; chỉ chặn đỉnh vọt và nâng phụ âm quá nhỏ
    c = s2(len(cons))
    cr = np.sqrt(np.mean(y[:c] ** 2)) if c else 0
    lim = np.clip(cr, .05 if name in UNVOICED else .04, .12)
    if cr > 0 and lim != cr:
        g = lim / cr
        k = np.concatenate([np.full(c, g), np.linspace(g, 1, h * 2)])
        y[:len(k)] *= k
    w10 = s2(5)
    pw2 = np.convolve(np.pad(y ** 2, (w10 // 2, w10 - w10 // 2 - 1), mode='edge'), np.ones(w10) / w10, 'valid')
    gain = np.minimum(1, .24 / (np.sqrt(pw2) + 1e-6))
    gain[:c] = np.maximum(gain[:c], np.minimum(6, .035 / (np.sqrt(pw2[:c]) + 1e-6)))  # phụ âm không được hụt tiếng giữa chừng
    gain = np.convolve(np.pad(gain, (w10 // 2, w10 - w10 // 2 - 1), mode='edge'), np.ones(w10) / w10, 'valid')
    fade = np.clip((ls - np.arange(len(y))) / s2(20), 0, 1)
    y = y * (gain * fade + 1 - fade)
    y[:h] *= np.linspace(0, 1, h)
    # bỏ phần đầu phụ âm còn quá nhỏ, nếu không nốt nghe như vào trễ
    e = np.sqrt(np.convolve(y[:c + h] ** 2, np.ones(h) / h, 'same')) if c else np.ones(1)
    t = int(np.argmax(e > .025)) if (e > .025).any() else 0
    ref2 = y[ls + X:ls + X + s2(20)].copy()
    y = y[t:]
    y[:h // 2] *= np.linspace(0, 1, h // 2)
    out = [y]
    info = dict(midi=midi, vowel=(c - t) / SR, loopStart=(ls + X - t) / SR, loopEnd=(end - t) / SR)
    if coda:
        z = synth(coda, 0) if name not in UNVOICED else pw.synthesize(np.full(len(coda), f), lift(d['sp'][coda]), (np.minimum(d['ap'][coda], .6) * clean).copy(order='C'), SR, FP)
        z = z / np.sqrt(np.mean(z[:s2(10)] ** 2)) * .15
        # cắt đầu âm cuối để cùng pha với điểm loopStart, tránh triệt tiêu khi ghép chéo
        n = s2(20)
        lag = max(range(int(period) + 1), key=lambda q: np.dot(z[q:q + n], ref2) / np.linalg.norm(z[q:q + n]))
        z = z[lag:]
        k = s2(8)
        z[-k:] *= np.linspace(1, 0, k)
        out.append(z)
    return out, info


def main():
    src, prefix, vid, lo, hi, dst = sys.argv[1:7]
    formant = float(sys.argv[7]) if len(sys.argv) > 7 else 1
    data, items, pos = [], [], 0
    for name in SYL:
        d = analyse(f'{src}/{prefix}{name}.wav', name)
        if name == 'sol':
            hf = np.convolve(d['hf'], np.ones(5) / 5, 'same')
            base = np.median(hf[d['v'] + 10:d['v'] + 30])
            tail = [i for i in range(d['v'] + 25, d['b'] - 8) if hf[i] < base - 5]
            d['nas'] = tail[0] if tail else d['b'] - 24
        print(vid, name, {k: d[k] for k in ('a', 'v', 'b', 'nas') if k in d}, file=sys.stderr)
        d = warp(d, formant)
        for midi in range(int(lo), int(hi) + 1, STEP):
            parts, info = build(d, name, midi)
            rec = dict(syl=name, **info)
            for key, p in zip(('main', 'coda'), parts):
                q = np.clip(p * 32767, -32767, 32767).astype('<i2')
                rec[key] = [pos, len(q)]
                pos += len(q)
                data.append(q)
            items.append(rec)
    os.makedirs(dst, exist_ok=True)
    np.concatenate(data).tofile(f'{dst}/{vid}.bin')
    json.dump(dict(id=vid, sampleRate=SR, step=STEP, low=int(lo), high=int(hi), items=items), open(f'{dst}/{vid}.json', 'w'))
    print(vid, pos * 2 / 1e6, 'MB', file=sys.stderr)


if __name__ == "__main__":
    main()
