/** Phân số chính xác, đơn vị là nốt đen. Mọi vị trí nhạc dùng kiểu này; chỉ đổi ra giây ở bước cuối. */
export interface Frac { readonly n: number; readonly d: number }

const gcd = (a: number, b: number): number => { while (b) [a, b] = [b, a % b]; return a; };
export function frac(n: number, d = 1): Frac {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error(`Phân số không hợp lệ: ${n}/${d}`);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(Math.abs(n), d) || 1;
  return { n: n / g, d: d / g };
}
export const ZERO = frac(0);
export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const cmp = (a: Frac, b: Frac) => a.n * b.d - b.n * a.d;
export const eq = (a: Frac, b: Frac) => a.n === b.n && a.d === b.d;
export const max = (a: Frac, b: Frac) => (cmp(a, b) >= 0 ? a : b);
export const min = (a: Frac, b: Frac) => (cmp(a, b) <= 0 ? a : b);
export const num = (a: Frac) => a.n / a.d;
/** Đọc số thập phân trong MusicXML ("10080", "2.5") thành phân số chính xác. */
export function parseFrac(s: string): Frac {
  const m = /^\s*([+-]?)(\d+)(?:\.(\d{0,6})\d*)?\s*$/.exec(s);
  if (!m) throw new Error(`Không phải số: "${s}"`);
  const f = m[3] ?? '';
  const d = 10 ** f.length;
  return frac((m[1] === '-' ? -1 : 1) * (Number(m[2]) * d + Number(f || 0)), d);
}
