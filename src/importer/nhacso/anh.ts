import { classify, N } from './net';

export interface Gray { w: number; h: number; d: Uint8Array }
/** Ảnh hai màu: 1 là mực */
export interface Bin { w: number; h: number; d: Uint8Array }
export interface Comp { id: number; x: number; y: number; w: number; h: number; area: number }

/** Đổi cỡ: thu nhỏ lấy trung bình, phóng to nội suy. */
export function resize(g: Gray, k: number): Gray {
  const w = Math.max(1, Math.round(g.w * k)), h = Math.max(1, Math.round(g.h * k)), d = new Uint8Array(w * h);
  if (k < 1) {
    for (let y = 0; y < h; y++) { const a = Math.floor((y * g.h) / h), b = Math.max(a + 1, Math.floor(((y + 1) * g.h) / h)); for (let x = 0; x < w; x++) { const l = Math.floor((x * g.w) / w), r = Math.max(l + 1, Math.floor(((x + 1) * g.w) / w)); let s = 0; for (let i = a; i < b; i++) for (let j = l; j < r; j++) s += g.d[i * g.w + j]!; d[y * w + x] = s / ((b - a) * (r - l)); } }
    return { w, h, d };
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(g.h - 1, Math.max(0, ((y + 0.5) * g.h) / h - 0.5)), a = Math.floor(fy), b = Math.min(g.h - 1, a + 1), v = fy - a;
    for (let x = 0; x < w; x++) { const fx = Math.min(g.w - 1, Math.max(0, ((x + 0.5) * g.w) / w - 0.5)), l = Math.floor(fx), r = Math.min(g.w - 1, l + 1), u = fx - l; d[y * w + x] = (1 - v) * ((1 - u) * g.d[a * g.w + l]! + u * g.d[a * g.w + r]!) + v * ((1 - u) * g.d[b * g.w + l]! + u * g.d[b * g.w + r]!) + 0.5; }
  }
  return { w, h, d };
}
/** Tách mực khỏi giấy theo độ sáng quanh từng điểm (Sauvola), chịu được bóng đổ và giấy ngả màu. */
export function binarize(g: Gray, win: number, k = 0.22): Bin {
  const { w, h, d } = g, r = Math.max(7, win >> 1), out = new Uint8Array(w * h), W = w + 1, sum = new Float64Array(W), sq = new Float64Array(W), cs = new Float64Array(w), cq = new Float64Array(w);
  let top = 0, bot = 0; // các hàng [top, bot) đang nằm trong tổng theo cột
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - r), b = Math.min(h, y + r + 1);
    for (; bot < b; bot++) for (let x = 0, i = bot * w; x < w; x++, i++) { const v = d[i]!; cs[x]! += v; cq[x]! += v * v; }
    for (; top < a; top++) for (let x = 0, i = top * w; x < w; x++, i++) { const v = d[i]!; cs[x]! -= v; cq[x]! -= v * v; }
    for (let x = 0; x < w; x++) { sum[x + 1] = sum[x]! + cs[x]!; sq[x + 1] = sq[x]! + cq[x]!; }
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - r), q = Math.min(w, x + r + 1), n = (q - l) * (b - a), m = (sum[q]! - sum[l]!) / n, sd = Math.sqrt(Math.max(0, (sq[q]! - sq[l]!) / n - m * m));
      if (d[y * w + x]! < m * (1 + k * (sd / 128 - 1))) out[y * w + x] = 1;
    }
  }
  return { w, h, d: out };
}
/** Các khối mực liền nhau (8 hướng). `lab` ghi số khối của từng điểm. */
export function components(b: Bin): { list: Comp[]; lab: Int32Array } {
  const { w, h, d } = b, lab = new Int32Array(w * h), up: number[] = [0];
  const find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!d[i]) continue; let m = 0;
    for (const j of [x ? lab[i - 1]! : 0, y && x ? lab[i - w - 1]! : 0, y ? lab[i - w]! : 0, y && x < w - 1 ? lab[i - w + 1]! : 0]) if (j) { const r = find(j); if (!m) m = r; else if (r !== m) { const a = Math.min(m, r); up[Math.max(m, r)] = a; m = a; } }
    if (!m) { m = up.length; up.push(m); } lab[i] = m;
  }
  const list: Comp[] = [], at = new Int32Array(up.length).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!lab[i]) continue; const r = find(lab[i]!);
    if (at[r]! < 0) { at[r] = list.length; list.push({ id: list.length + 1, x, y, w: 1, h: 1, area: 0 }); }
    const c = list[at[r]!]!; lab[i] = c.id; c.area++;
    if (x < c.x) { c.w += c.x - x; c.x = x; } else if (x >= c.x + c.w) c.w = x - c.x + 1;
    c.h = y - c.y + 1;
  }
  return { list, lab };
}
/** Đưa một khối về khung của mạng nhận chữ; phải giống hệt fit() trong hoc-chu.py. */
export function glyph(lab: Int32Array, w: number, c: Comp): Float32Array {
  const k = 20 / Math.max(c.w, c.h), nw = Math.max(1, Math.round(c.w * k)), nh = Math.max(1, Math.round(c.h * k)), x0 = (N - nw) >> 1, y0 = (N - nh) >> 1, o = new Float32Array(N * N);
  for (let y = 0; y < nh; y++) {
    const a = Math.floor((y * c.h) / nh), b = Math.ceil(((y + 1) * c.h) / nh);
    for (let x = 0; x < nw; x++) { const l = Math.floor((x * c.w) / nw), r = Math.ceil(((x + 1) * c.w) / nw); let s = 0; for (let i = a; i < b; i++) for (let j = l; j < r; j++) if (lab[(c.y + i) * w + c.x + j] === c.id) s++; o[(y0 + y) * N + x0 + x] = s / ((b - a) * (r - l)); }
  }
  return o;
}
export const nameOfComp = (lab: Int32Array, w: number, c: Comp) => classify(glyph(lab, w, c));
