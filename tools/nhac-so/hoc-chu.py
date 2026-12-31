r"""Dạy mạng nhỏ nhận chữ số của nhạc số. Dữ liệu tự sinh hoàn toàn từ phông chữ, không dùng bản nhạc của ai.

python hoc-chu.py <thư mục phông .ttf> <tệp ra .json>    (cần torch, numpy, pillow; khoảng 5 phút trên CPU)
"""
import base64, glob, json, random, sys
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image, ImageDraw, ImageFont, ImageFilter

LABELS = list('0123456789XABCDEFG') + ['#', 'b', 'n', '(', ')', '=', '']  # '' là mọi thứ khác
N = 24
random.seed(7); np.random.seed(7); torch.manual_seed(7)
fonts = sorted(glob.glob(sys.argv[1] + '/*.ttf'))
sysf = '/usr/share/fonts/truetype/'
fonts += [f for d in ('liberation', 'crosextra', 'dejavu', 'freefont') for f in sorted(glob.glob(sysf + d + '/*.ttf')) if 'Oblique' not in f and 'Italic' not in f and 'Math' not in f]
music = [sysf + 'dejavu/DejaVuSans.ttf', sysf + 'dejavu/DejaVuSans-Bold.ttf', sysf + 'dejavu/DejaVuSerif.ttf', sysf + 'freefont/FreeSerif.ttf', sysf + 'freefont/FreeSans.ttf', sysf + 'freefont/FreeMono.ttf', sysf + 'wqy/wqy-zenhei.ttc']
cjk = [sysf + 'wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf']
held = [f for i, f in enumerate(fonts) if i % 9 == 4]; train = [f for f in fonts if f not in held]
latin = 'abcdefghijklmnopqrstuvwxyzHIJKLMNOPQRSTUVWYZ?!&%;:,.\'"/+*ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ'
cache = {}
def font(p, s):
    k = (p, s)
    if k not in cache: cache[k] = ImageFont.truetype(p, s)
    return cache[k]

def fit(a):
    """Thu vào khung 24x24, giữ tỉ lệ, cao hoặc rộng 20. Phải giống hệt glyph() trong src/importer/nhacso/anh.ts."""
    ys, xs = np.nonzero(a > 0.5)
    if len(ys) < 4: return None
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w = a.shape; k = 20 / max(h, w)
    nh, nw = max(1, round(h * k)), max(1, round(w * k)); out = np.zeros((N, N), np.float32)
    t = F.adaptive_avg_pool2d(torch.from_numpy(a.copy())[None, None], (nh, nw))[0, 0].numpy()
    y, x = (N - nh) // 2, (N - nw) // 2; out[y:y + nh, x:x + nw] = t; return out

def draw(ch, fp):
    s = 96; im = Image.new('L', (260, 260), 0); ImageDraw.Draw(im).text((60, 60), ch, font=font(fp, s), fill=255)
    if random.random() < .25: im = im.filter(ImageFilter.MaxFilter(random.choice([3, 5, 7])))
    elif random.random() < .15: im = im.filter(ImageFilter.MinFilter(3))
    return im

def sample(lab, fs):
    if lab in '0123456789XABCDEFG=()' and lab: im = draw(random.choice('Xx') if lab == 'X' else lab, random.choice(fs))
    elif lab == '#': im = draw(random.choice('♯♯#'), random.choice(music))
    elif lab == 'b': im = draw(*random.choice([('♭', random.choice(music)), ('♭', random.choice(music)), ('b', random.choice(fs))]))
    elif lab == 'n': im = draw('♮', random.choice(music))
    else:
        r = random.random()
        if r < .45: im = draw(random.choice(latin), random.choice(fs))
        elif r < .8: im = draw(chr(random.randrange(0x4e00, 0x9f00)), random.choice(cjk))
        elif r < .9: im = draw(random.choice(['♩', '♪', '♫', '°', '~', '<', '>', '^', '[', ']', '{', '}', '①', '②', '⑤', '⑥', '⌒', '。', '，']), music[0])
        elif r < .95: im = draw(random.choice(['00', '11', '12', '56', '61', '23', '33', '55', '6.', '3-']), random.choice(fs))  # hai số dính nhau
        else:
            im = Image.new('L', (260, 260), 0); d = ImageDraw.Draw(im)
            for _ in range(random.randint(1, 3)): d.line([(random.randint(60, 200), random.randint(60, 200)) for _ in range(random.randint(2, 4))], fill=255, width=random.randint(4, 22))
    # kéo giãn, nghiêng, lệch phối cảnh nhẹ
    sx, sh, ro = random.uniform(.75, 1.4), random.uniform(-.12, .12), random.uniform(-4, 4)
    im = im.rotate(ro, Image.BILINEAR).transform((260, 260), Image.AFFINE, (1 / sx, sh, 130 - 130 / sx - sh * 130, 0, 1, 0), Image.BILINEAR)
    bb = im.point(lambda v: 255 * (v > 127)).getbbox()
    if not bb or bb[3] - bb[1] < 6: return None
    im = im.crop((bb[0] - 12, bb[1] - 12, bb[2] + 12, bb[3] + 12))
    # chụp ở cỡ nhỏ rồi phóng lên như trong app, sau đó tách ngưỡng
    h = random.choice([8, 10, 12, 14, 18, 24, 32, 44]); k = h / (bb[3] - bb[1]); w2, h2 = max(4, round(im.width * k)), max(4, round(im.height * k))
    im = im.resize((w2, h2), Image.BOX).filter(ImageFilter.GaussianBlur(random.uniform(0, .05) * h))
    up = max(1, round(28 / h)); im = im.resize((w2 * up, h2 * up), Image.BICUBIC)
    a = np.asarray(im, np.float32) / 255 + np.random.randn(im.height, im.width) * random.uniform(0, .08)
    b = (a > random.uniform(.32, .62) * a.max()).astype(np.float32)
    return fit(b)

def batch(n, fs):
    X, Y = [], []
    while len(X) < n:
        y = len(LABELS) - 1 if random.random() < .3 else random.randrange(len(LABELS) - 1); s = sample(LABELS[y], fs)
        if s is not None: X.append(s); Y.append(y)
    return torch.from_numpy(np.stack(X))[:, None], torch.tensor(Y)

class Net(nn.Module):
    def __init__(s):
        super().__init__(); s.a = nn.Conv2d(1, 12, 3, padding=1); s.b = nn.Conv2d(12, 24, 3, padding=1); s.c = nn.Conv2d(24, 32, 3, padding=1); s.f = nn.Linear(32 * 9, len(LABELS))
    def forward(s, x):
        x = F.max_pool2d(F.relu(s.a(x)), 2); x = F.max_pool2d(F.relu(s.b(x)), 2); x = F.max_pool2d(F.relu(s.c(x)), 2)
        return s.f(F.dropout(x.flatten(1), .2, s.training))

if __name__ == '__main__':
    from multiprocessing import Pool
    def job(i): random.seed(i); np.random.seed(i); torch.set_num_threads(1); return batch(1500, train if i < 1000 else held)
    with Pool(4) as p: tr = p.map(job, range(80)); te = p.map(job, range(1000, 1006))
    X = torch.cat([a for a, _ in tr]); Y = torch.cat([b for _, b in tr]); Xt = torch.cat([a for a, _ in te]); Yt = torch.cat([b for _, b in te])
    torch.set_num_threads(4)
    net = Net(); ep = 14; bs = 256; opt = torch.optim.AdamW(net.parameters(), 3e-3); sch = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, ep * (len(X) // bs + 1))
    for e in range(ep):
        net.train(); order = torch.randperm(len(X))
        for i in range(0, len(X), bs):
            j = order[i:i + bs]; loss = F.cross_entropy(net(X[j]), Y[j], label_smoothing=.03); opt.zero_grad(); loss.backward(); opt.step(); sch.step()
        net.eval()
        with torch.no_grad(): P = net(Xt).argmax(1)
        print(e, round(float(loss.detach()), 3), 'phông lạ:', round(float((P == Yt).float().mean()), 4), 'số 0-7:', round(float((P == Yt)[Yt < 8].float().mean()), 4), 'khác bị đọc thành số:', round(float((P[Yt == len(LABELS) - 1] < 8).float().mean()), 4), flush=True)
    out = {'labels': LABELS, 'layers': []}
    for n, w in net.state_dict().items():
        w = w.numpy(); k = float(np.abs(w).max()) / 127; out['layers'].append({'n': n, 'k': k, 'd': base64.b64encode(np.round(w / k).astype(np.int8).tobytes()).decode()})
    json.dump(out, open(sys.argv[2], 'w'))
