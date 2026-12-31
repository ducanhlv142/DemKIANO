import { binarize, components, nameOfComp, resize, type Bin, type Comp, type Gray } from './anh';
import { beatsOf, cells, commonLength, fits, total } from './nhip';
import type { Bar, Box, Head, JianpuPage, Num, Row, Time } from './types';

type Named = Comp & { n: string; pn: number; c: string; p: number; c2: string; p2: number };
const cx = (b: Box) => b.x + b.w / 2, cy = (b: Box) => b.y + b.h / 2;
const isNum = (c: string) => c >= '0' && c <= '7' && c.length === 1;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1]! : 0; };
/** Cỡ chữ số vừa sức mạng nhận chữ và đủ to để chấm, gạch không dính nhau */
const WANT = 30;

/** Bề cao hay gặp nhất của các chữ số chắc chắn; mỗi số bỏ phiếu cho các cỡ gần nó. */
function digitHeight(cs: Named[]): number {
  const hs = cs.filter((c) => c.c >= '2' && c.c <= '7' && c.p > 0.8).map((c) => c.h); let best = 0, top = 0;
  for (const h of new Set(hs)) { const n = hs.filter((x) => Math.abs(x - h) <= Math.max(1, h * 0.08)).length; if (n > top || (n === top && h > best)) { top = n; best = h; } }
  return top >= 4 ? median(hs.filter((x) => Math.abs(x - best) <= Math.max(1, best * 0.12))) : 0;
}
const named = (b: Bin, lo: number, hi: number) => {
  const { list, lab } = components(b), out: Named[] = [];
  for (const c of list) if (c.h >= lo && c.h <= hi && c.w >= 2 && c.w <= c.h * 1.5) out.push({ ...c, ...nameOfComp(lab, b.w, c) });
  return { all: list, named: out, lab };
};

/** Đọc một trang nhạc số. null: trang này không phải nhạc số. */
export function readJianpu(src: Gray): JianpuPage | null {
  let k = src.w > 2300 ? 2300 / src.w : 1, g = k < 1 ? resize(src, k) : src, bin = binarize(g, Math.min(g.w, g.h) / 22), cc = named(bin, 7, g.h / 12), H = digitHeight(cc.named);
  // Ảnh nhỏ tải từ mạng: chữ số chỉ cao chục điểm, phóng lên rồi tách mực lại
  if (H && (H < WANT * 0.8 || H > WANT * 1.7)) { const z = Math.min(WANT / H, Math.sqrt(22e6 / (g.w * g.h))); k *= z; g = resize(src, k); bin = binarize(g, Math.min(g.w, g.h) / 22); cc = named(bin, H * z * 0.3, H * z * 4); H = digitHeight(cc.named) || H * z; }
  if (!H) return null;
  const lines = findLines(cc.named, H), rows: Row[] = [], raw: LineOf[] = [];
  for (const l of lines) { const r = readRow(bin, l, l.H, bin, false); if (r) { rows.push(r); raw.push(l); } }
  if (!rows.length || rows.reduce((s, r) => s + r.nums.length, 0) < 4) return null;
  for (let i = 1; i < rows.length; i++) rows[i]!.joined = linked(bin, raw[i - 1]!, raw[i]!, H);
  dropChords(rows, H);
  const retry = again(g, bin, raw);
  // Một trang sách có thể in vài bài: chỗ nào có "1=…" hay số chỉ nhịp mới thì ghi vào dòng ngay dưới nó
  const heads = rows.map((r, i) => {
    const y1 = r.box.y + H * 0.3, y0 = i ? rows[i - 1]!.box.y + rows[i - 1]!.box.h : -1; if (y1 - y0 < H * 2.2) return null;
    const list = cc.all.filter((c) => c.y > y0 && c.y + c.h < y1), h = readHead(cc.named.filter((c) => c.y > y0 && c.y + c.h < y1 + H * 0.3), list, H, cc.lab, g.w), t = stackedTimes(list, cc.lab, g.w, H)[0];
    if (t && (!i || h.tonic)) h.time = { beats: t.beats, beatType: t.beatType };
    return h;
  }), head = heads[0] ?? { tonic: null, time: null, tempo: null };
  rows.forEach((r, i) => { const h = heads[i]; if (i && h?.tonic) r.head = h; });
  // Dòng nào có ô thiếu hoặc thừa phách thì đọc lại theo vài cách khác, giữ cách khớp nhịp nhất
  const guess = head.time ? null : commonLength(rows); let beats = head.time ? beatsOf(head.time) : guess;
  if (!beats) beats = retry.guess();
  const common = commonLength(rows); if (common && beats && common !== beats && rows.reduce((n, r) => n + fits(r, common).ok, 0) > 2 * rows.reduce((n, r) => n + fits(r, beats!).ok, 0)) beats = common;
  rows.forEach((r, i) => { if (r.head?.time) beats = beatsOf(r.head.time); if (beats) tidy(rows[i] = retry(r, beats), beats); for (const t of rows[i]!.times) beats = beatsOf(t); });
  const f = 1 / k, sc = (b: Box) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
  for (const r of rows) {
    r.box = sc(r.box); for (const n of r.nums) n.box = sc(n.box); for (const b of r.bars) b.x *= f; for (const t of r.times) t.x *= f; for (const e of r.endings) { e.x0 *= f; e.x1 *= f; }
  }
  return { rows, head, size: H * f };
}

/** Vệt mực li ti cạnh gạch ngân bị coi là chấm dôi: bỏ đi nếu nhờ vậy ô vừa đủ phách. */
function tidy(r: Row, beats: number) {
  for (const c of cells(r)) { if (c.time) beats = beatsOf(c.time); if (total(c.nums) <= beats + 1e-6) continue; for (const n of c.nums) if (n.after.includes('-') && n.after.includes('.')) { const old = n.after; n.after = old.filter((a) => a === '-'); if (Math.abs(total(c.nums) - beats) < 1e-6) break; n.after = old; } }
}
function again(g: Gray, bin: Bin, lines: LineOf[]) {
  const win = Math.min(g.w, g.h) / 22, more: Partial<Record<number, Bin>> = { 0.22: bin }, ink = (k: number) => (more[k] ??= binarize(g, win, k));
  const good = (r: Row, beats: number) => { const f = fits(r, beats); return f.all ? (f.ok + 0.5) / (f.all + 1) : 0; };
  const ways = [[0.22, 0.08, false], [0.22, 0.22, true], [0.22, 0.08, true], [0.12, 0.12, false], [0.12, 0.08, true], [0.32, 0.22, false], [0.32, 0.12, true]] as const;
  const guess = () => { for (const [d, u, tiny] of ways) { const b = commonLength(lines.map((l) => readRow(ink(d), l, l.H, ink(u), tiny)).filter((r) => !!r)); if (b) return b; } return null; };
  const one = (r: Row, beats: number): Row => {
    let best = r, top = good(r, beats), f = fits(r, beats); if (f.all && f.ok >= f.all - (f.all > 5 ? 1 : 0)) return r;
    const l = lines.find((q) => Math.abs(q.at(cx(r.box)) - q.H * 0.9 - r.box.y) < 2); if (!l) return r;
    for (const [d, u, tiny] of ways) {
      const o = readRow(ink(d), l, l.H, ink(u), tiny); if (!o || o.nums.length < best.nums.length * 0.8) continue;
      const v = good(o, beats); if (v > top + 0.02) { best = { ...o, joined: r.joined, ...(r.head ? { head: r.head } : {}) }; top = v; f = fits(o, beats); if (f.ok === f.all) break; }
    }
    return best;
  };
  return Object.assign(one, { guess });
}

interface LineOf { at(x: number): number; x0: number; x1: number; n: number; /** Cỡ chữ số của riêng dòng: ảnh chụp nghiêng thì dòng xa nhỏ hơn dòng gần */ H: number }
/** Xâu các chữ số cùng cỡ thành từng dòng; dòng có thể nghiêng hoặc cong nhẹ theo tờ giấy. */
function findLines(cs: Named[], H: number): LineOf[] {
  const ds = cs.filter((c) => isNum(c.c) && c.p > 0.5 && c.h > H * 0.72 && c.h < H * 1.3 && c.w < H * 1.1).sort((a, b) => cx(a) - cx(b)), used = new Set<Named>(), out: { a: Named[] }[] = [];
  for (const d of ds) {
    if (used.has(d)) continue; const a = [d]; used.add(d);
    for (let slope = 0; ;) {
      const last = a.at(-1)!; let best: Named | null = null, bs = Infinity;
      for (const e of ds) { const dx = cx(e) - cx(last); if (used.has(e) || dx <= H * 0.2 || dx > H * 22) continue; const dy = Math.abs(cy(e) - cy(last) - slope * dx); if (dy > H * 0.22 + dx * 0.05 || dy > H * 0.8 || Math.abs(e.h - last.h) > H * 0.25) continue; const s = dx + dy * 6; if (s < bs) { bs = s; best = e; } }
      if (!best) break; a.push(best); used.add(best);
      const q = a.at(-Math.min(8, a.length))!, dx = cx(best) - cx(q); if (dx > H * 4) slope = (cy(best) - cy(q)) / dx;
    }
    out.push({ a });
  }
  return out.filter((l) => l.a.length >= 2).map(({ a }) => {
    // Trung bình trượt của tâm các số, nối thẳng giữa các điểm; ngoài hai đầu kéo dài theo độ nghiêng chung
    const px = a.map(cx), ys = a.map(cy), py = ys.map((_, i) => median(ys.slice(Math.max(0, i - 1), i + 2))), n = a.length, s = n > 2 ? (py[n - 1]! - py[0]!) / (px[n - 1]! - px[0]!) : 0;
    const at = (x: number) => { if (x <= px[0]!) return py[0]! + (x - px[0]!) * s; if (x >= px[n - 1]!) return py[n - 1]! + (x - px[n - 1]!) * s; let i = 1; while (px[i]! < x) i++; const u = (x - px[i - 1]!) / (px[i]! - px[i - 1]! || 1); return py[i - 1]! + (py[i]! - py[i - 1]!) * u; };
    return { at, x0: px[0]!, x1: px[n - 1]!, n, H: n < 4 ? H : Math.max(H * 0.75, Math.min(H * 1.25, median(a.map((c) => c.h)))) };
  }).sort((p, q) => p.at((p.x0 + p.x1) / 2) - q.at((q.x0 + q.x1) / 2));
}

/** Cắt dải quanh dòng và nắn thẳng: tâm các chữ số nằm đúng hàng `mid`. */
function strip(b: Bin, l: LineOf, H: number): { s: Bin; mid: number; off: Int32Array } {
  const mid = Math.round(H * 3.2), h = Math.round(H * 6), s: Bin = { w: b.w, h, d: new Uint8Array(b.w * h) }, off = new Int32Array(b.w);
  for (let x = 0; x < b.w; x++) { const y0 = (off[x] = Math.round(l.at(x)) - mid); for (let y = Math.max(0, -y0); y < h && y + y0 < b.h; y++) s.d[y * b.w + x] = b.d[(y + y0) * b.w + x]!; }
  return { s, mid, off };
}

/** `faint`: ảnh tách mực nhạy hơn, chỉ để tìm gạch chân in nhạt. `tiny`: cho phép vạch nhịp chỉ cao bằng chữ số. */
function readRow(b: Bin, l: LineOf, H: number, faint: Bin, tinyBars: boolean): Row | null {
  const { s, mid, off } = strip(b, l, H), W = s.w, u = faint === b ? s : strip(faint, l, H).s, under = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < u.h && u.d[y * W + x] === 1, on = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < s.h && s.d[y * W + x] === 1;
  const full = components(s), lab = full.lab, marks = full.list;
  // --- vạch nhịp: cột mực mảnh đi thẳng qua giữa dòng, dài hơn hẳn chữ số ---
  const tall = (x: number) => { if (!on(x, mid) && !on(x, mid - 2) && !on(x, mid + 2)) return null; let a = mid, z = mid, gap = 0; for (let y = mid; y >= 0 && gap < 2; y--) if (on(x, y)) { a = y; gap = 0; } else gap++; gap = 0; for (let y = mid; y < s.h && gap < 2; y++) if (on(x, y)) { z = y; gap = 0; } else gap++; return { a, z }; };
  const cols: { x: number; w: number; a: number; z: number }[] = [];
  for (let x = 0; x < W; x++) { const t = tall(x); if (!t || t.a > mid - H * 0.56 || t.z < mid + H * 0.56 || t.z - t.a < H * 1.22) continue; const c = cols.at(-1); if (c && x - c.x - c.w <= 1) { c.w = x - c.x + 1; c.a = Math.min(c.a, t.a); c.z = Math.max(c.z, t.z); } else cols.push({ x, w: 1, a: t.a, z: t.z }); }
  const clear = (x: number, y0: number, y1: number) => { let n = 0, t = 0; for (let y = Math.round(y0); y < y1; y++) { t++; if (!on(x, y)) n++; } return n / t; };
  // Hai bên vạch phải trống, trừ khi đó là vạch kia của một vạch đôi
  const twin = (a: { x: number; w: number } | undefined, b: { x: number; w: number } | undefined) => !!a && !!b && b.x - a.x - a.w < H * 0.3 && a.w <= H * 0.3 && b.w <= H * 0.3;
  const thin = cols.filter((c, i) => c.w <= H * 0.55 && (twin(cols[i - 1], c) || clear(c.x - 3, mid - H * 0.5, mid + H * 0.5) > 0.6) && (twin(c, cols[i + 1]) || clear(c.x + c.w + 2, mid - H * 0.5, mid + H * 0.5) > 0.6));
  // Số 1 có gạch chân cũng cao và mảnh, nhưng dưới chân loe ra thành nét ngang
  const flared = (c: { x: number; w: number; z: number; a: number }) => { if (c.z - c.a > H * 2.1) return false; const x = c.x + (c.w >> 1); for (let y = Math.round(mid + H * 0.42); y <= c.z; y++) { let l = x, r = x; while (on(l - 1, y)) l--; while (on(r + 1, y)) r++; if (r - l > Math.max(H * 0.4, c.w * 1.8)) return true; } return false; };
  for (let i = thin.length - 1; i >= 0; i--) if (flared(thin[i]!)) thin.splice(i, 1);
  const inBar = (x0: number, x1: number) => thin.some((c) => x0 < c.x + c.w && x1 > c.x);

  // --- số chỉ nhịp in giữa dòng: hai số chồng nhau, có gạch ngang ở giữa ---
  const times: (Time & Box)[] = stackedTimes(marks, lab, W, H).filter((t) => Math.abs(cy(t) - mid) < H * 0.5);
  const inTime = (c: Box) => times.some((t) => c.x < t.x + t.w && c.x + c.w > t.x && c.y < t.y + t.h && c.y + c.h > t.y);

  // --- chữ số: tách khối lại chỉ trong dải giữa, để gạch chân hay vòng nối dính vào số không làm hỏng ---
  const top = Math.round(mid - H * 0.6), bh = Math.round(H * 1.2), band: Bin = { w: W, h: bh, d: s.d.slice(top * W, (top + bh) * W) };
  for (const c of thin) for (let x = c.x - 1; x <= c.x + c.w; x++) for (let y = 0; y < bh; y++) if (x >= 0 && x < W) band.d[y * W + x] = 0;
  // Gạch chân sát chân số làm hai số dính nhau: xóa nét ngang dài ở mép dưới dải
  for (let y = Math.round(H * 1.0); y < bh; y++) for (let x = 0; x < W; ) { if (!band.d[y * W + x]) { x++; continue; } let e = x; while (e < W && band.d[y * W + e]) e++; if (e - x > H * 0.95) band.d.fill(0, y * W + x, y * W + e); x = e; }
  const bc = components(band), digits: (Named & { digit: number })[] = [], dots: Box[] = [], dashes: Box[] = []; let odd = 0;
  const take = (c0: Comp, L: Int32Array) => {
    let c = c0, n = nameOfComp(L, W, c);
    // Chấm hay gạch dính vào đầu, chân số: chỉ nhìn phần nằm đúng giữa dòng
    if (c.h > H * 1.07 && !(isNum(n.c) && n.p > 0.6)) {
      const a = Math.max(c.y, Math.round(mid - top - H * 0.52)), z = Math.min(c.y + c.h, Math.round(mid - top + H * 0.52)); let x0 = Infinity, x1 = -1, area = 0;
      for (let y = a; y < z; y++) for (let x = c.x; x < c.x + c.w; x++) if (L[y * W + x] === c.id) { area++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      if (x1 > x0) { const d = { id: c.id, x: x0, y: a, w: x1 - x0 + 1, h: z - a, area }, m = nameOfComp(L, W, d); if (m.pn > 0.6 && m.pn > n.pn) { c = d; n = m; } }
    }
    const v = { ...c, ...n, y: c.y + top };
    // Số 1 không chân ở phông không gờ chỉ là một nét đứng
    if (isNum(n.c) && n.p > 0.45) digits.push({ ...v, digit: Number(n.c) }); else if (n.c === 'X' && n.p > 0.6) digits.push({ ...v, digit: 9 });
    else if (c.w < H * 0.36 && c.area > c.w * c.h * 0.75) digits.push({ ...v, digit: 1, p: 0.6 });
    else if (n.c !== '#' && n.c !== 'b' && n.c !== 'n' && n.c !== '(' && n.c !== ')') { if (n.pn > 0.4) digits.push({ ...v, digit: n.n === 'X' ? 9 : Number(n.n), p: Math.min(0.6, n.pn) }); else odd++; }
  };
  // Có bản in vạch nhịp chỉ cao bằng chữ số: nét rất mảnh, đều từ trên xuống dưới
  const tiny = !tinyBars ? [] : bc.list.filter((c) => c.w <= H * 0.13 + 1 && c.h >= H * 0.85 && c.area > c.w * c.h * 0.8 && !underlines(under, cx(c), c.y + top + c.h, H, s.h).n);
  if (tiny.length) { for (const c of tiny) thin.push({ x: c.x, w: c.w, a: c.y + top, z: c.y + top + c.h }); thin.sort((p, q) => p.x - q.x); }
  for (const c of bc.list) {
    if (tiny.includes(c)) continue;
    if (inTime({ ...c, y: c.y + top })) continue;
    if (c.h >= H * 0.74 && c.w >= H * 0.1) {
      if (c.w <= H * 1.05) take(c, bc.lab);
      else if (c.w < H * 6) for (const p of split(bc.lab, W, c, H)) take(p.c, p.lab);
    } else if (c.h <= H * 0.4 && c.w >= H * (c.h < H * 0.2 ? 0.26 : 0.36) && c.w <= H * 2.4 && c.w > c.h * 1.8 && Math.abs(cy(c) + top - mid) < H * 0.3) dashes.push({ ...c, y: c.y + top });
    else if (dotty(c, H)) dots.push({ ...c, y: c.y + top });
  }
  digits.sort((p, q) => p.x - q.x);
  if (digits.length < 2 || odd > digits.length * 0.6 || (!thin.length && digits.length < 6)) return null;

  // --- vạch đôi, vạch kết, dấu nhắc lại ---
  const pair = (x0: number, x1: number) => { const p = dots.filter((d) => cx(d) > x0 && cx(d) < x1); return p.length >= 2 && p.some((d) => p.some((e) => e !== d && Math.abs(cx(d) - cx(e)) < H * 0.16 && Math.abs(cy(d) - cy(e)) > H * 0.24)) ? p : null; };
  const bars: Bar[] = [], eaten = new Set<Box>();
  for (let i = 0; i < thin.length; i++) {
    const g = [thin[i]!]; while (i + 1 < thin.length && thin[i + 1]!.x - g.at(-1)!.x - g.at(-1)!.w < H * 0.42) g.push(thin[++i]!);
    const x0 = g[0]!.x, x1 = g.at(-1)!.x + g.at(-1)!.w, L = pair(x0 - H * 0.75, x0), R = pair(x1, x1 + H * 0.75); for (const d of [...(L ?? []), ...(R ?? [])]) eaten.add(d);
    // Hai chấm giữa hai vạch: hết đoạn này nhắc lại, sang ngay đoạn nhắc lại sau
    const mids = g.length > 1 ? pair(x0, x1) : null; for (const d of mids ?? []) eaten.add(d);
    bars.push({ x: (x0 + x1) / 2, double: g.length > 1 || g[0]!.w > H * 0.25, repeatEnd: !!L, repeatStart: !!R });
  }

  // Mép giấy nằm ngoài vạch cuối dòng cũng giống một vạch nhịp
  const lastX = Math.max(digits.at(-1)!.x + H * 0.7, ...dashes.map((d) => d.x + d.w)), firstX = digits[0]!.x;
  while (bars.length > 1 && bars.at(-2)!.x > lastX && bars.at(-1)!.x - bars.at(-2)!.x > H * 0.8) bars.pop();
  while (bars.length > 1 && bars[1]!.x < firstX && bars[1]!.x - bars[0]!.x > H * 0.8) bars.shift();

  // --- mọi thứ quanh từng chữ số ---
  // Chấm trên nhòe dính vào đầu số: ngay trên số còn một mẩu mực nhỏ, tròn, rồi hết
  const stuck = (mx: number, y0: number) => { let y = y0, wide = 0; for (; y > y0 - H * 0.5; y--) { const l = Math.round(mx); let n = 0; for (let x = l - Math.round(H * 0.3); x <= l + H * 0.3; x++) if (on(x, y)) n++; if (!n) break; wide = Math.max(wide, n); } return y0 - y >= H * 0.08 && y0 - y < H * 0.45 && wide >= H * 0.1 && wide < H * 0.42; };
  const nums: Num[] = digits.map((d) => {
    const mx = cx(d), foot = underlines(under, mx, d.y + d.h, H, s.h);
    let up = 0, down = 0, edge = d.y, one: Comp | null = null;
    const round = marks.filter((c) => dotty(c, H) && Math.abs(cx(c) - mx) < Math.max(H * 0.22, d.w * 0.42));
    for (const c of round.filter((c) => c.y + c.h <= d.y + H * 0.08).sort((p, q) => q.y - p.y)) if ((one ? edge - (c.y + c.h) < H * 0.3 && same(c, one, H) : edge - (c.y + c.h) < H * 0.5) && !crowned(marks, c, H)) { up++; edge = c.y; one ??= c; } else break;
    if (!up && (d.y <= top + 1 || d.y <= mid - H * 0.5) && stuck(mx, d.y - 1)) up = 1;
    one = null;
    edge = foot.y; for (const c of round.filter((c) => c.y >= d.y + d.h - H * 0.06 && c.y >= foot.y - H * 0.12).sort((p, q) => p.y - q.y)) if (one ? c.y - edge < H * 0.3 && same(c, one, H) : c.y - edge < H * 0.5) { down++; edge = c.y + c.h; one ??= c; } else break;
    const sign = marks.filter((c) => c.h > H * 0.36 && c.h < H * 1.25 && c.w < H * 0.75 && c.x + c.w <= d.x + H * 0.12 && d.x - c.x - c.w < H * 0.42 && cy(c) < d.y + d.h * 0.72 && c.y + c.h > d.y - H * 0.45 && !inBar(c.x, c.x + c.w)).map((c) => ({ c, n: nameOfComp(lab, W, c) })).find((x) => '#bn'.includes(x.n.c || '?') && x.n.p > 0.55);
    return { digit: d.digit, octave: up - down, lines: foot.n, after: [], acc: sign && d.digit && d.digit < 8 ? (sign.n.c as Num['acc']) : null, box: { x: d.x, y: d.y, w: d.w, h: d.h }, sure: d.p };
  });
  // Gạch ngân và chấm dôi theo sau số gần nhất bên trái, không vượt qua vạch nhịp
  const tail = [...dashes.map((d) => ({ d, k: '-' as const })), ...dots.filter((d) => !eaten.has(d)).map((d) => ({ d, k: '.' as const }))].sort((p, q) => p.d.x - q.d.x), reach = new Map<Num, number>();
  for (const { d, k } of tail) {
    const n = [...nums].reverse().find((x) => x.box.x + x.box.w * 0.6 < cx(d)); if (!n) continue;
    const from = reach.get(n) ?? n.box.x + n.box.w, blocked = bars.some((b) => b.x > n.box.x && b.x < cx(d)) || nums.some((x) => x !== n && d.x < x.box.x + x.box.w && d.x + d.w > x.box.x);
    if (blocked || (k === '.' ? d.x - from > H * (Math.abs(cy(d) - mid) < H * 0.22 ? 2.8 : 0.9) || cy(d) < mid - H * 0.3 || n.after.filter((x) => x === '.').length > 1 : d.x - from > H * 9)) continue;
    n.after.push(k); reach.set(n, d.x + d.w);
  }
  const first = nums[0]!.box, last = nums.at(-1)!.box, x0 = Math.min(first.x, bars[0]?.x ?? Infinity), x1 = Math.max(last.x + last.w, bars.at(-1)?.x ?? 0);
  const row: Row = { box: { x: x0, y: l.at((x0 + x1) / 2) - H * 0.9, w: x1 - x0, h: H * 1.9 }, nums, bars, times: times.map((t) => ({ beats: t.beats, beatType: t.beatType, x: t.x })), endings: [], joined: false };
  above(row, marks, lab, on, W, H, mid);
  for (const n of nums) n.box.y += off[Math.min(W - 1, Math.max(0, Math.round(cx(n.box))))]!;
  return row;
}

/** Hai hoặc ba số dính nhau: cắt ở chỗ mực mỏng nhất. */
function split(lab: Int32Array, W: number, c: Comp, H: number, least = 0.72): { c: Comp; lab: Int32Array }[] {
  const ink = Array.from({ length: c.w }, (_, i) => { let n = 0; for (let y = c.y; y < c.y + c.h; y++) if (lab[y * W + c.x + i] === c.id) n++; return n; }), cuts = [0];
  const parts = least < 0.72 ? 2 : Math.max(2, Math.round(c.w / (H * 0.68)));
  for (let k = 1; k < parts; k++) { const m = (c.w * k) / parts, r = H * 0.24; let best = Math.round(m); for (let i = Math.max(1, Math.floor(m - r)); i < Math.min(c.w - 1, m + r); i++) if (ink[i]! < ink[best]! || (ink[i] === ink[best] && Math.abs(i - m) < Math.abs(best - m))) best = i; cuts.push(best); }
  cuts.push(c.w); const out: { c: Comp; lab: Int32Array }[] = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    let y0 = Infinity, y1 = -1, x0 = Infinity, x1 = -1, area = 0;
    for (let x = c.x + cuts[k]!; x < c.x + cuts[k + 1]!; x++) for (let y = c.y; y < c.y + c.h; y++) if (lab[y * W + x] === c.id) { area++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    if (y1 - y0 + 1 > H * least) out.push({ c: { id: c.id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, area }, lab });
  }
  return out;
}
/** Đếm gạch chân ngay dưới một số: các nét ngang mảnh nối tiếp nhau từ chân số trở xuống. */
function underlines(on: (x: number, y: number) => boolean, mx: number, foot: number, H: number, h: number): { n: number; y: number } {
  const votes: { n: number; y: number }[] = [];
  for (const dx of [-0.16, -0.08, 0, 0.08, 0.16]) {
    const x = Math.round(mx + dx * H); let y = Math.round(foot - H * 0.04), n = 0, end = foot;
    const wide = (y: number) => { let l = x, r = x; while (on(l - 1, y)) l--; while (on(r + 1, y)) r++; return r - l > H * 0.95; };
    while (on(x, y) && y < foot + H * 0.12 && !wide(y)) y++; // chân số; gạch chân có thể dính ngay vào đó
    for (;;) {
      const lim = end + H * (n ? 0.34 : 0.5); while (y < lim && y < h && !on(x, y)) y++; if (y >= lim || y >= h) break;
      const a = y; while (on(x, y)) y++; const m = (a + y - 1) >> 1; let l = x, r = x; while (on(l - 1, m) || on(l - 1, m - 1) || on(l - 1, m + 1)) l--; while (on(r + 1, m) || on(r + 1, m - 1) || on(r + 1, m + 1)) r++;
      if (y - a > H * 0.5 || r - l < H * 0.42) break; n += y - a > H * 0.25 ? 2 : 1; end = y; // ảnh mờ: hai gạch nhòe thành một
    }
    votes.push({ n, y: end });
  }
  const n = median(votes.map((v) => v.n)); return votes.find((v) => v.n === n)!;
}
/** Một chấm tròn; ảnh mờ làm chấm nở to gần nửa chữ số. */
const dotty = (c: Comp, H: number) => { const m = Math.max(c.w, c.h), k = Math.min(c.w, c.h); return k >= H * 0.07 && m <= H * 0.56 && m < k * (m > H * 0.42 ? 1.4 : 2.1) && c.area > c.w * c.h * (m > H * 0.42 ? 0.62 : 0.5); };
/** Chấm quãng tám thứ hai phải cùng cỡ, thẳng hàng với chấm đầu; nếu không thì là nét của chữ lời. */
const same = (a: Comp, b: Comp, H: number) => Math.abs(cx(a) - cx(b)) < H * 0.1 && Math.abs(a.w - b.w) <= H * 0.07 && Math.abs(a.h - b.h) <= H * 0.07;
/** Chấm nằm dưới một vòng cung nhỏ là dấu miễn nhịp, không phải chấm quãng tám. */
const crowned = (cs: Comp[], d: Box, H: number) => cs.some((a) => a.w > H * 0.5 && a.w < H * 1.5 && a.h > H * 0.2 && a.h < H * 0.8 && a.area < a.w * a.h * 0.5 && a.x < d.x && a.x + a.w > d.x + d.w && a.y < d.y && a.y + a.h > d.y && a.y + a.h < d.y + d.h + H * 0.4);

/** Bản in nhỏ hay ảnh mờ: hai số chỉ nhịp dính vào gạch ngang. Tách khối ấy thành phần trên, gạch, phần dưới. */
function unglue(c: Comp, lab: Int32Array, W: number, H: number): Piece[] | null {
  if (c.w < H * 0.4 || c.w > H * 1.6 || c.h < H * 0.45 || c.h > H * 2.6) return null;
  // Ảnh chụp hơi nghiêng: gộp hai hàng liền nhau khi đo độ dài gạch
  const run = (y: number) => { let m = 0, n = 0; for (let x = c.x; x < c.x + c.w; x++) { n = lab[y * W + x] === c.id || (y + 1 < c.y + c.h && lab[(y + 1) * W + x] === c.id) ? n + 1 : 0; m = Math.max(m, n); } return m; };
  const best = Math.max(...Array.from({ length: c.h }, (_, i) => run(c.y + i))); if (best < c.w * 0.8) return null;
  let a = -1, z = -1; for (let y = c.y; y < c.y + c.h; y++) if (run(y) >= best * 0.93) { if (a < 0) a = y; else if (y - z > 1) return null; z = y; }
  z++; if (z - a + 1 > H * 0.34) return null;
  const cut = (y0: number, y1: number): Piece[] => {
    if (y1 - y0 < H * 0.4) return [];
    const w = c.w, h = y1 - y0, b: Bin = { w, h, d: new Uint8Array(w * h) }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[(y0 + y) * W + c.x + x] === c.id) b.d[y * w + x] = 1;
    const q = components(b); return q.list.filter((o) => o.h > H * 0.3).map((o) => ({ x: c.x + o.x, y: y0 + o.y, w: o.w, h: o.h, c: o, lab: q.lab, W: w }));
  };
  return [...cut(c.y, a), { x: c.x, y: a, w: c.w, h: z - a + 1, c: null, lab, W }, ...cut(z + 1, c.y + c.h)];
}
interface Piece extends Box { c: Comp | null; lab: Int32Array; W: number }
/** Số chỉ nhịp kiểu phân số: số trên, gạch ngang, số dưới. */
function stackedTimes(raw: Comp[], lab: Int32Array, W: number, H: number): (Time & Box)[] {
  const small = raw.filter((c) => c.h < H * 2.6 && c.w < H * 2.3), whole = small.map((c): Piece => ({ x: c.x, y: c.y, w: c.w, h: c.h, c, lab, W })), found = fractions(whole, H);
  return found.length ? found : fractions(small.flatMap((c, i) => unglue(c, lab, W, H) ?? [whole[i]!]), H);
}
function fractions(cs: Piece[], H: number): (Time & Box)[] {
  const out: (Time & Box)[] = [];
  for (const l of cs) {
    if (l.w < H * 0.4 || l.w > H * 2.2 || l.h > H * 0.34 || l.w < l.h * 2.2) continue;
    const near = (up: boolean) => cs.filter((c) => c !== l && c.c && c.h > H * 0.38 && c.h < H * 1.25 && c.w < H * 1.1 && cx(c) > l.x - H * 0.1 && cx(c) < l.x + l.w + H * 0.1 && (up ? l.y - c.y - c.h : c.y - l.y - l.h) > -2 && (up ? l.y - c.y - c.h : c.y - l.y - l.h) < H * 0.45).sort((a, b) => a.x - b.x);
    const a = near(true), b = near(false); if (!a.length || !b.length || a.length > 2 || b.length > 2) continue;
    // Bên dưới chỉ có thể là 2, 4, 8, 16; nét nhòe thì lấy khả năng thứ hai
    const say = (g: Piece[], ok: RegExp) => Number(g.map((c) => { const n = nameOfComp(c.lab, c.W, c.c!); return n.p > 0.4 && ok.test(n.c) ? n.c : n.p2 > 0.05 && ok.test(n.c2) ? n.c2 : '?'; }).join('')), beats = say(a, a.length > 1 ? /^\d$/ : /^[2-9]$/), beatType = say(b, b.length > 1 ? /^[16]$/ : /^[248]$/);
    if (![2, 4, 8, 16].includes(beatType) || !(beats >= 1 && beats <= 16)) continue;
    const g = [l, ...a, ...b], x = Math.min(...g.map((c) => c.x)), y = Math.min(...g.map((c) => c.y)); out.push({ beats, beatType, x, y, w: Math.max(...g.map((c) => c.x + c.w)) - x, h: Math.max(...g.map((c) => c.y + c.h)) - y });
  }
  return out;
}

/** Vùng phía trên dòng: vòng nối, số 3 của chùm ba, khung kết lần 1 lần 2. */
function above(row: Row, marks: Comp[], lab: Int32Array, on: (x: number, y: number) => boolean, W: number, H: number, mid: number) {
  const { nums } = row, end = nums.at(-1)!, zone = marks.filter((c) => c.y + c.h < mid - H * 0.3 && c.y + c.h > mid - H * 2.6);
  for (const c of zone) {
    if (c.w > H * 2.2 && c.area < c.w * c.h * 0.4) {
      // Khung kết: nét ngang phẳng, đầu trái có nét đứng buông xuống
      let v = 0; for (let y = c.y; y < c.y + c.h; y++) if ([0, 1, 2, 3].some((d) => on(c.x + d, y))) v++;
      let flat = 0; for (let x = c.x; x < c.x + c.w; x++) if ([0, 1, 2, 3, 4].some((d) => on(x, c.y + d))) flat++;
      if (v >= c.h * 0.85 && c.h > H * 0.4 && flat > c.w * 0.85) {
        const inside = marks.filter((d) => d.x > c.x && d.x < c.x + H * 2.6 && d.y >= c.y && d.y < c.y + H * 1.1 && d.h > H * 0.3 && d.h < H * 1.1).sort((a, b) => a.x - b.x), ns = inside.map((d) => nameOfComp(lab, W, d)).filter((n) => /^[1-6]$/.test(n.c) && n.p > 0.45).map((n) => Number(n.c));
        row.endings.push({ x0: c.x, x1: c.x + c.w, n: ns.slice(0, 4) }); continue;
      }
    }
    if (c.w > H * 0.6 && c.w > c.h * 1.3 && c.area < c.w * H * 0.3 && arch(c, on)) {
      const a = nums.reduce((p, n) => (Math.abs(cx(n.box) - c.x) < Math.abs(cx(p.box) - c.x) ? n : p)), b = nums.reduce((p, n) => (Math.abs(cx(n.box) - c.x - c.w) < Math.abs(cx(p.box) - c.x - c.w) ? n : p));
      if (c.x + c.w > end.box.x + end.box.w + H * 0.7 && nums.indexOf(a) >= nums.length - 3) { row.openEnd = true; if (a !== end) a.slurStart = true; continue; }
      if (c.x < nums[0]!.box.x - H * 0.5 && nums.indexOf(b) < 3) { row.openStart = true; continue; }
      const i = nums.indexOf(a), j = nums.indexOf(b); if (j <= i) continue;
      if (j === i + 1 && a.digit === b.digit && a.octave === b.octave && a.digit && a.digit < 8 && !b.acc) a.tie = true; else { a.slurStart = true; b.slurStop = true; }
    } else if (c.h > H * 0.28 && c.h < H * 0.8 && c.w < H * 0.6) {
      const n = nameOfComp(lab, W, c); if (n.c !== '3' || n.p < 0.6 || row.endings.some((e) => c.x > e.x0 && c.x < e.x0 + H * 3)) continue;
      let best = -1, d = H * 0.6; for (let i = 0; i + 2 < nums.length; i++) { const u = Math.abs((cx(nums[i]!.box) + cx(nums[i + 2]!.box)) / 2 - cx(c)); if (u < d) { d = u; best = i; } }
      // Phải có vòng hoặc ngoặc hai bên số 3, nếu không thì đó là nốt láy nhỏ
      const side = (a: number, b: number) => zone.some((m) => m !== c && m.w > H * 0.25 && m.x < b && m.x + m.w > a && Math.abs(cy(m) - cy(c)) < H * 0.8 && m.area < m.w * m.h * 0.6);
      if (best >= 0 && side(c.x - H, c.x) && side(c.x + c.w, c.x + c.w + H)) nums[best]!.triplet = true;
    }
  }
}
/** Vòng cung: giữa cao hơn hai đầu. */
function arch(c: Comp, on: (x: number, y: number) => boolean) {
  const topAt = (x: number) => { for (let y = c.y; y < c.y + c.h; y++) if (on(x, y)) return y - c.y; return c.h; }, m = topAt(Math.round(c.x + c.w / 2)), l = topAt(c.x + 1), r = topAt(c.x + c.w - 2);
  return c.h >= 3 && m <= c.h * 0.35 && Math.max(l, r) > c.h * 0.4 && Math.max(l, r) > m + 1;
}
/** Vạch đứng ở đầu hai dòng nối liền nhau: hai bè chơi cùng lúc. */
function linked(b: Bin, p: LineOf, q: LineOf, H: number): boolean {
  const left = Math.min(p.x0, q.x0);
  for (let x = Math.max(1, Math.round(left - H * 5)); x < left + H * 0.2; x++) {
    const a = Math.round(p.at(x)), z = Math.round(q.at(x)); let n = 0; for (let y = a; y < z; y++) if (b.d[y * b.w + x] || b.d[y * b.w + x - 1] || b.d[y * b.w + x + 1]) n++;
    if (z > a && n > (z - a) * 0.93) return true;
  }
  return false;
}
/** Số của hợp âm chồng lên trên một dòng khác, hoặc vài số lẻ trong lời và chú thích, không phải một dòng nhạc. */
function dropChords(rows: Row[], H: number) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]!, near = rows.some((o) => o !== r && Math.abs(cy(o.box) - cy(r.box)) < H * 2 && o.nums.length > r.nums.length && o.box.x < r.box.x + r.box.w && o.box.x + o.box.w > r.box.x);
    if (near || (r.nums.length < 3 && !r.bars.length)) { if (r.joined && rows[i + 1]?.joined) rows[i + 1]!.joined = true; rows.splice(i, 1); }
  }
}

/** Đầu trang: "1=G", số chỉ nhịp, tốc độ "♩=80". */
function readHead(cs: Named[], all: Comp[], H: number, lab: Int32Array, W: number): Head {
  const head: Head = { tonic: null, time: null, tempo: null };
  const flat = all.filter((c) => c.w > H * 0.25 && c.w < H * 1.4 && c.h < H * 0.3 && c.w > c.h * 1.7);
  for (const a of flat) for (const b of flat) {
    if (b === a || b.y <= a.y || b.y - a.y > H * 0.6 || Math.abs(a.x - b.x) > H * 0.2 || Math.abs(a.w - b.w) > H * 0.3) continue;
    const y = (cy(a) + cy(b)) / 2, right = cs.filter((c) => c.x >= a.x + a.w - 1 && c.x < a.x + a.w + H * 3.4 && Math.abs(cy(c) - y) < H * 0.55 && c.h > H * 0.35).sort((p, q) => p.x - q.x), left = cs.some((c) => c.c === '1' && c.x + c.w <= a.x + 1 && a.x - c.x - c.w < H * 1.6 && Math.abs(cy(c) - y) < H * 0.4);
    // Dấu thăng, giáng in sát chữ cái nên hay dính thành một khối
    if (left && !right.some((c) => c.c >= 'A' && c.c <= 'G' && c.p > 0.4)) for (const c of [...right]) if (c.w > H * 0.7 && c.w < H * 2) {
      const two = split(lab, W, c, H, 0.4).map((q) => ({ ...q.c, ...nameOfComp(q.lab, W, q.c) })); if (two.some((q) => q.c >= 'A' && q.c <= 'G' && q.p > 0.4)) right.splice(right.indexOf(c), 1, ...two);
    }
    const letter = right.find((c) => c.c >= 'A' && c.c <= 'G' && c.p > 0.4), sign = letter && right.find((c) => c !== letter && cx(c) < letter.x + letter.w * 0.2 && c.h > H * 0.36 && c.h < letter.h * 1.1), sharp = sign && (sign.c === '#' || (sign.c !== 'b' && sign.c !== '6' && sign.c2 === '#'));
    if (left && letter && !head.tonic) head.tonic = (sign ? (sharp ? '#' : 'b') : '') + letter.c;
    else if (!left) { const v = Number(right.filter((c) => /^\d$/.test(c.c)).filter((c, i, l) => !i || c.x - l[i - 1]!.x - l[i - 1]!.w < H * 0.6).map((c) => c.c).join('')); if (v >= 30 && v <= 280) head.tempo ??= v; }
  }
  // Lối ghi gọn "G 3/4": chữ cái chỉ giọng rồi số chỉ nhịp viết trên một hàng
  const row = cs.filter((c) => c.h > H * 0.5).sort((p, q) => p.x - q.x);
  if (!head.time) for (const c of row) {
    if (!/^[2-9]$/.test(c.c) || c.p < 0.6) continue; const level = row.filter((o) => o !== c && Math.abs(cy(o) - cy(c)) < c.h * 0.4), r1 = level.find((o) => o.x > c.x + c.w * 0.4), r2 = r1 && level.find((o) => o.x > r1.x + r1.w * 0.3 && o !== r1);
    if (!r1 || !r2 || r1.x > c.x + c.w + c.h * 0.4 || r2.x > r1.x + r1.w + c.h * 0.4 || !/^[248]$/.test(r2.c) || r2.p < 0.6 || r1.c === '=' || r1.w > c.h * 0.7 || isNum(r1.c) && r1.c > '1') continue;
    head.time = { beats: Number(c.c), beatType: Number(r2.c) }; const l = level.filter((o) => o.x < c.x && c.x - o.x < c.h * 3.5).at(-1); if (!head.tonic && l && l.c >= 'A' && l.c <= 'G' && l.p > 0.6) head.tonic = l.c; break;
  }
  return head;
}
