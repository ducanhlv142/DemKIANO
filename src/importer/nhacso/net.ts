import { KIEU, LOP } from './chu';

/** Mạng nhỏ nhận chữ, dạy bằng tools/nhac-so/hoc-chu.py. Khung vào 24x24, ba lớp tích chập rồi một lớp nối đủ. */
export const N = 24;
const load = () => LOP.map((l) => { const b = atob(l.d), o = new Float32Array(b.length); for (let i = 0; i < o.length; i++) o[i] = (((b.charCodeAt(i) + 128) & 255) - 128) * l.k; return o; });
let W: Float32Array[] | null = null;

/** Tích chập 3x3 viền 0, ReLU, rồi lấy lớn nhất từng ô 2x2. Dữ liệu xếp [kênh][hàng][cột]. */
function layer(x: Float32Array, n: number, a: number, b: number, w: Float32Array, bias: Float32Array): Float32Array {
  const P = n + 2, pad = new Float32Array(a * P * P), h = n >> 1, out = new Float32Array(b * h * h), t = new Float32Array(n * n);
  for (let c = 0; c < a; c++) for (let y = 0; y < n; y++) pad.set(x.subarray((c * n + y) * n, (c * n + y + 1) * n), (c * P + y + 1) * P + 1);
  for (let o = 0; o < b; o++) {
    t.fill(bias[o]!);
    for (let c = 0; c < a; c++) for (let k = 0; k < 9; k++) {
      const v = w[(o * a + c) * 9 + k]!, ky = (k / 3) | 0, kx = k % 3;
      for (let y = 0; y < n; y++) { let s = (c * P + y + ky) * P + kx; for (let i = y * n; i < y * n + n; i++, s++) t[i]! += v * pad[s]!; }
    }
    for (let y = 0; y < h; y++) for (let i = 0; i < h; i++) { const q = 2 * y * n + 2 * i; out[(o * h + y) * h + i] = Math.max(0, t[q]!, t[q + 1]!, t[q + n]!, t[q + n + 1]!); }
  }
  return out;
}
/** Nhãn và độ chắc (0..1) của hai khả năng đầu. '' là không phải chữ cần đọc. */
export function classify(img: Float32Array): { c: string; p: number; c2: string; p2: number; /** Khi đã biết chắc đây là một chữ trong dòng nhạc: khả năng nhất trong 0–7 và X */ n: string; pn: number } {
  const w = (W ??= load());
  const x = layer(layer(layer(img, 24, 1, 12, w[0]!, w[1]!), 12, 12, 24, w[2]!, w[3]!), 6, 24, 32, w[4]!, w[5]!), f = w[6]!, g = w[7]!, n = KIEU.length;
  const s = Array.from({ length: n }, (_, o) => { let v = g[o]!; for (let i = 0; i < x.length; i++) v += f[o * x.length + i]! * x[i]!; return v; });
  const top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0), i = s.indexOf(top);
  // Nhạc số không có 8, 9 hay chữ cái giữa dòng, nên phần nghiêng về các chữ ấy là nét nhòe của một số thật
  let k = 0, rest = 0; KIEU.forEach((c, q) => { if (/^[0-7X]$/.test(c)) { if (e[q]! > e[k]! || !/^[0-7X]$/.test(KIEU[k]!)) k = q; } else if (/^[89A-G]$/.test(c)) return; rest += e[q]!; });
  const pn = e[k]! / Math.max(rest, sum * 0.05); e[i] = -1; const j = e.indexOf(Math.max(...e));
  return { c: KIEU[i]!, p: 1 / sum, c2: KIEU[j]!, p2: e[j]! / sum, n: KIEU[k]!, pn };
}
