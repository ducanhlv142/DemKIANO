import type { Bar, JianpuPage, Num, Row, Time } from './types';

/** Trường độ từng số, tính bằng nốt đen. */
export function lengths(nums: Num[]): number[] {
  const out = nums.map((n) => { let d = 1 / 2 ** n.lines, dots = 0; for (const a of n.after) if (a === '-') { d += 1; dots = 0; } else { d += dots ? d / 6 : d / 2; dots++; } return d; });
  nums.forEach((n, i) => { if (n.triplet) for (let j = i; j < Math.min(i + 3, nums.length); j++) out[j] = (out[j]! * 2) / 3; });
  return out;
}
export const total = (nums: Num[]) => lengths(nums).reduce((a, b) => a + b, 0);
export const beatsOf = (t: Time) => (t.beats * 4) / t.beatType;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

export interface Cell { nums: Num[]; /** Vạch đóng ô; null: hết dòng mà chưa có vạch */ end: Bar | null; /** Có dấu bắt đầu nhắc lại ngay trước ô */ open: boolean; x0: number; x1: number; time?: Time }
/** Cắt một dòng thành các ô nhịp theo vạch. */
export function cells(r: Row): Cell[] {
  const out: Cell[] = [], right = r.box.x + r.box.w; let open = false, x = r.box.x, i = 0, times = [...r.times].sort((a, b) => a.x - b.x);
  for (const b of [...r.bars, null]) {
    const nums: Num[] = []; while (i < r.nums.length && (!b || r.nums[i]!.box.x + r.nums[i]!.box.w / 2 < b.x)) nums.push(r.nums[i++]!);
    if (nums.length) {
      const x1 = b ? b.x : right, at = nums.at(-1)!.box.x, t = times.filter((q) => q.x < at).at(-1); if (t) times = times.filter((q) => q.x >= at);
      out.push({ nums, end: b, open, x0: x, x1, ...(t ? { time: { beats: t.beats, beatType: t.beatType } } : {}) }); open = false;
    } else if (b?.repeatEnd && out.length) out.at(-1)!.end = { ...out.at(-1)!.end!, repeatEnd: true };
    if (b) { x = b.x; if (b.repeatStart) open = true; }
  }
  return out;
}
/** Nhịp suy từ độ dài hay gặp nhất của các ô, khi bản nhạc không in hoặc đọc sót số chỉ nhịp. */
export function commonLength(rows: Row[]): number | null {
  const count = new Map<number, number>(); let n = 0;
  for (const r of rows) for (const c of cells(r)) if (c.end) { const t = Math.round(total(c.nums) * 48) / 48; count.set(t, (count.get(t) ?? 0) + 1); n++; }
  const best = [...count].sort((a, b) => b[1] - a[1])[0]; return best && n >= 3 && best[1] >= n * 0.35 ? best[0] : null;
}
/** Số ô đủ phách và số ô có vạch đóng của một dòng. */
export function fits(r: Row, beats: number): { ok: number; all: number } {
  let ok = 0, all = 0, want = beats; for (const c of cells(r)) { if (c.time) want = beatsOf(c.time); if (!c.end) continue; all++; if (near(total(c.nums), want)) ok++; } return { ok, all };
}
/** Độ khớp nhịp của cả trang, để so hai lần đọc của cùng một ảnh. */
export function pageFit(p: JianpuPage): { ok: number; all: number; beats: number | null } {
  const beats = p.head.time ? beatsOf(p.head.time) : commonLength(p.rows); if (!beats) return { ok: 0, all: p.rows.reduce((s, r) => s + r.bars.length, 0), beats };
  let ok = 0, all = 0, b = beats; for (const r of p.rows) { if (r.head?.time) b = beatsOf(r.head.time); const f = fits(r, b); ok += f.ok; all += f.all; } return { ok, all, beats };
}
