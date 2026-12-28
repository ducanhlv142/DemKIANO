/** Đo âm thanh đã render, không dựa vào dữ liệu lập lịch. */
export function yin(x: Float32Array, sr: number, fmin = 45, fmax = 1200): number {
  const maxLag = Math.floor(sr / fmin), minLag = Math.floor(sr / fmax), W = Math.min(x.length - maxLag, 2048);
  const d = new Float64Array(maxLag + 1);
  for (let l = 1; l <= maxLag; l++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[i]! - x[i + l]!; s += v * v; } d[l] = s; }
  let sum = 0; const c = new Float64Array(maxLag + 1).fill(1);
  for (let l = 1; l <= maxLag; l++) { sum += d[l]!; c[l] = (d[l]! * l) / (sum || 1); }
  // chỗ thấp nhất của thung lũng đầu tiên, không dừng ở gợn nhỏ trên sườn
  for (let l = minLag; l < maxLag; l++) if (c[l]! < 0.15) { let m = l; for (; l < maxLag && c[l]! < 0.15; l++) if (c[l]! < c[m]!) m = l; return sr / m; }
  let b = minLag; for (let l = minLag; l < maxLag; l++) if (c[l]! < c[b]!) b = l;
  return sr / b;
}
/** Tần số cơ bản chính xác: YIN tìm vùng, rồi dò đỉnh phổ quanh đó. */
export function pitch(x: Float32Array, sr: number): number {
  const f0 = yin(x, sr);
  const mag = (f: number) => { let re = 0, im = 0; const w = (2 * Math.PI * f) / sr, N = x.length; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); re += x[i]! * h * Math.cos(w * i); im += x[i]! * h * Math.sin(w * i); } return re * re + im * im; };
  let best = f0, step = 8; // dò đủ rộng (±150 cent) vì YIN lệch được hơn nửa cung ở đoạn âm đang đổi độ to
  for (let r = 0; r < 4; r++) { let m = -1, bf = best; for (let c = r ? -6 : -19; c <= (r ? 6 : 19); c++) { const f = best * 2 ** ((c * step) / 1200), v = mag(f); if (v > m) { m = v; bf = f; } } best = bf; step /= 5; }
  return best;
}
export const cents = (f: number, midi: number) => 1200 * Math.log2(f / (440 * 2 ** ((midi - 69) / 12)));
/** RMS theo cửa sổ 4 ms, bước 1 ms */
export function envelope(x: Float32Array, sr: number): number[] {
  const h = sr / 1000, out: number[] = [];
  for (let k = 0; (k + 4) * h < x.length; k++) { let s = 0; const a = Math.floor(k * h), b = Math.floor((k + 4) * h); for (let i = a; i < b; i++) s += x[i]! ** 2; out.push(Math.sqrt(s / (b - a))); }
  return out;
}
/** Mốc vào (giây) quanh `t`: chỗ lặng nhất ngay trước nốt, rồi lần đầu vượt 6% đỉnh. */
export function onsetNear(env: number[], t: number): number {
  const c = Math.round(t * 1000), a = Math.max(0, c - 35), b = Math.min(env.length - 1, c + 12);
  const th = Math.max(...env.slice(c, c + 200)) * 0.06;
  let q = a; for (let i = a; i <= b; i++) if (env[i]! <= env[q]!) q = i;
  if (c === 0) q = 0;
  for (let i = q; i < c + 200; i++) if (env[i]! > th) return i / 1000;
  return NaN;
}
