"""Vẽ trang nhạc số tự soạn để kiểm thử (không dùng bản in của ai). Chạy: python ve-mau.py phông.ttf ra.png
Mỗi nốt: số, ' chấm trên, , chấm dưới, _ gạch chân, - gạch ngân, . chấm dôi, # b trước số; ( ) vòng nối; 3[ chùm ba."""
import re, sys
from PIL import Image, ImageDraw, ImageFont

HEAD = ('bB', 3, 4, 96)
LINES = [
    "5,_ 1_ | 3 3 2_ 1_ | 5 - 5_ 6_ | 5 (4 3) | 2 - 5,_ 1_ |",
    "3 3 2_ 1_ | 1' - 7_ 6_ | 5. #4_ 5 | 5 - 0 ||:",
    "6 6 1'_ 6_ | 5 5 3 | 3[4_ 3_ 2_ 1 6,_. 1__ | 2~ 2 5, |",
    "3_. 4__ 5 1' | b7 6 5__ 4__ 3_ | 2. 7,_ 5, | 1 - - :||",
]
S = 3  # vẽ to gấp ba rồi thu nhỏ cho mịn


def main():
    font, out = sys.argv[1:3]
    w, h = 1240, 900
    im = Image.new('L', (w * S, h * S), 255)
    d = ImageDraw.Draw(im)
    f = lambda n: ImageFont.truetype(font, n * S)
    big, small = f(38), f(24)
    box = lambda x0, y0, x1, y1: d.rectangle([x0 * S, y0 * S, x1 * S, y1 * S], fill=0)
    dot = lambda x, y, r=3: d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=0)
    put = lambda x, y, s, ft=big: d.text((x * S, y * S), s, font=ft, fill=0, anchor='mm')
    put(620, 60, 'Bài thử nhạc số', f(44))
    key, beats, kind, tempo = HEAD
    put(90, 130, '1'); box(108, 124, 126, 126.5); box(108, 133, 126, 135.5); put(136, 120, '♭' if key[0] == 'b' else '♯', small); put(158, 130, key[-1])
    put(215, 112, str(beats), f(30)); box(200, 129, 230, 131); put(215, 150, str(kind), f(30))
    d.ellipse([280 * S, 134 * S, 292 * S, 143 * S], fill=0); box(290, 112, 292, 139); box(302, 126, 318, 128); box(302, 134, 318, 136)
    for i, c in enumerate(str(tempo)): put(332 + i * 18, 131, c, f(30))
    for r, line in enumerate(LINES):
        y, toks = 260 + r * 160, line.split()
        step = 1100 / len(toks)
        pos, arcs, tri, prev = [], [], 0, None
        for i, t in enumerate(toks):
            x = 70 + step * (i + 0.5)
            if set(t) <= set('|:'):
                if '||' in t: box(x - 5, y - 28, x - 3, y + 28); box(x + 1, y - 28, x + 5, y + 28)
                else: box(x - 1, y - 28, x + 1, y + 28)
                if t[0] == ':': dot(x - 14, y - 9); dot(x - 14, y + 9)
                if t[-1] == ':': dot(x + 14, y - 9); dot(x + 14, y + 9)
                prev = None
                continue
            if t == '-': box(x - 10, y - 1.5, x + 10, y + 1.5); continue
            if t.startswith('3['): tri, t = 3, t[2:]
            m = re.match(r"(\(?)([#b]?)(\d)([',]*)(_*)(\.?)(~?)(\)?)$", t)
            put(x, y, m[3])
            if m[2]: put(x - 19, y - 10, {'#': '♯', 'b': '♭'}[m[2]], small)
            n = len(m[5])
            for k in range(n):
                yy = y + 21 + 7 * k
                box(x - 14, yy, x + 14, yy + 2)
                if prev and prev[1] > k: box(prev[0], yy, x, yy + 2)
            for c in m[4]: dot(x, y - 23 if c == "'" else y + 23 + 7 * n + 3)
            if m[6]: dot(x + 20, y + 2)
            pos.append(x)
            if m[1] or m[7]: arcs.append(x)
            elif arcs and len(arcs) % 2: arcs.append(x) if m[8] or arcs[-1] == pos[-2] and '~' in toks[i - 1] else None
            if tri:
                if tri == 3: t0 = x
                if tri == 1: put((t0 + x) / 2, y - 40, '3', f(22)); d.arc([t0 * S, (y - 44) * S, ((t0 + x) / 2 - 12) * S, (y - 20) * S], 180, 270, fill=0, width=2 * S); d.arc([((t0 + x) / 2 + 12) * S, (y - 44) * S, x * S, (y - 20) * S], 270, 360, fill=0, width=2 * S)
                tri -= 1
            # Gạch chân chỉ nối trong cùng một phách: nốt móc thứ hai của cặp không nối tiếp
            prev = (x, n) if n and not (prev and prev[1]) else None
        for a, b in zip(arcs[::2], arcs[1::2]): d.arc([a * S, (y - 48) * S, b * S, (y - 22) * S], 180, 360, fill=0, width=2 * S)
    im.resize((w, h), Image.LANCZOS).save(out, optimize=True)


if __name__ == '__main__':
    main()
