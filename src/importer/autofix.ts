import { XmlEditor, type Line, type LineItem } from './editXml';
import type { ScanMeasure } from './omr';

/** Chỗ app tự đoán: mô tả việc đã làm và ô gốc ở mọi bè để hoàn tác. */
export interface Guess { text: string[]; old: string[]; proposed?: string[] }
type Edit = { kind: 'bo-cham' | 'cham' | 'nua' | 'doi' | 'bo-lang'; i: number } | { kind: 'chum'; i: number };
const EPS = 1e-6, same = (a: number, b: number) => Math.abs(a - b) < EPS;
/** Mức hiếm của từng lỗi đọc: máy hay sót số 3 và dấu chấm, ít khi tự vẽ thêm móc. */
const COST = { chum: 0.4, 'bo-cham': 0.9, cham: 0.9, nua: 1.3, doi: 1.3, 'bo-lang': 1.6 } as const;
/** Quá mức này thì không đủ căn cứ, để nguyên và báo người dùng. */
const LIMIT = 3.2;
const len = (q: number, dots: number, tri: boolean) => q * (dots ? 1.5 : 1) * (tri ? 2 / 3 : 1);
const endOf = (l: Line) => Math.max(0, ...l.items.map((x) => x.at + x.d));
const plain = (x: LineItem) => x.q > 0 && !x.triplet && same(x.d, len(x.q, x.dots, false));

function apply(items: LineItem[], e: Edit): LineItem[] {
  const out = items.map((x) => ({ ...x })), x = out[e.i]!, old = out.map((y) => y.d);
  if (e.kind === 'chum') for (let k = 0; k < 3; k++) { const y = out[e.i + k]!; y.triplet = true; y.d = len(y.q, 0, true); }
  else if (e.kind === 'bo-cham') { x.dots = 0; x.d = x.q; }
  else if (e.kind === 'cham') { x.dots = 1; x.d = x.q * 1.5; }
  else if (e.kind === 'nua') { x.q /= 2; x.d /= 2; }
  else if (e.kind === 'doi') { x.q *= 2; x.d *= 2; }
  else { x.d = 0; x.q = 0; }
  let shift = 0; out.forEach((y, k) => { y.at += shift; shift += y.d - old[k]!; });
  return out;
}
function options(items: LineItem[], over: boolean): Edit[] {
  const out: Edit[] = [];
  items.forEach((x, i) => {
    if (!plain(x)) return;
    if (over) {
      if (x.dots === 1) out.push({ kind: 'bo-cham', i });
      if (x.q > 0.125 && !x.rest) out.push({ kind: 'nua', i });
      if (x.rest) out.push({ kind: 'bo-lang', i });
      const g = items.slice(i, i + 3); if (g.length === 3 && x.q <= 1 && g.every((y) => plain(y) && y.q === x.q && !y.dots)) out.push({ kind: 'chum', i });
    } else { if (!x.dots) out.push({ kind: 'cham', i }); if (x.q < 4) out.push({ kind: 'doi', i }); }
  });
  return out;
}
const rhythm = (items: LineItem[]) => items.filter((x) => x.d > 0).map((x) => (x.rest ? 'r' : '') + Math.round(x.d * 48)).join();
/** Độ gượng của một cách chia nhịp: nốt lệch khỏi lưới phách, chùm ba không vào đầu phách, lệch cột với khuông kia. */
function strain(items: LineItem[], others: LineItem[]): number {
  let c = 0;
  for (let i = 0; i < items.length; i++) {
    const x = items[i]!; if (!x.d) continue;
    if (x.triplet) { let k = i; while (k > 0 && items[k - 1]!.triplet && i - k < 2) k--; if ((i - k) % 3 === 0 && !same((x.at / (x.q * 2)) % 1, 0) && !same((x.at / (x.q * 2)) % 1, 1)) c += 0.8; }
    else { const r = (x.at / Math.min(x.q || 1, 1)) % 1; if (!same(r, 0) && !same(r, 1)) c += same(r, 0.5) ? 0.5 : 1; }
    if (x.x !== null && !x.rest) for (const y of others) if (y.x !== null && !y.rest) { const dx = Math.abs(x.x - y.x), dt = Math.abs(x.at - y.at); if (dx < 5 && dt > 0.05) c += 0.6; else if (dx > 22 && dt < EPS) c += 0.4; }
  }
  return c;
}
/** Tìm cách sửa ít nhất để dòng nốt vừa đúng `need` nốt đen. */
function solve(items: LineItem[], need: number, others: LineItem[], known: Set<string>): Edit[] | null {
  const end = (a: LineItem[]) => Math.max(0, ...a.map((x) => x.at + x.d));
  const over = end(items) > need; let best: Edit[] | null = null, top = LIMIT;
  const walk = (cur: LineItem[], done: Edit[], cost: number, from: number, onlyTriplets: boolean) => {
    if (cost >= top + 1) return;
    const e = end(cur);
    if (done.length && same(e, need)) { const c = cost + strain(cur, others) - (known.has(rhythm(cur)) ? 1 : 0); if (c < top) { top = c; best = done; } return; }
    if (over ? e < need : e > need) return;
    if (done.length >= (onlyTriplets ? 4 : 2)) return;
    for (const o of options(cur, over)) if (o.i >= from) {
      const beamed = o.kind === 'chum' && cur[o.i]!.beam === 'begin' && cur[o.i + 1]!.beam === 'continue' && cur[o.i + 2]!.beam === 'end';
      walk(apply(cur, o), [...done, o], cost + COST[o.kind] - (beamed ? 0.4 : 0) + (o.kind === 'doi' && cur[o.i]!.q <= 0.5 ? 0.8 : 0), o.kind === 'chum' ? o.i + 3 : o.i + 1, onlyTriplets && o.kind === 'chum');
    }
  };
  walk(items, [], 0, 0, true); return best;
}

/** Bài không có số chỉ nhịp nào đọc được: suy từ độ dài hay gặp nhất của các ô. */
function guessTime(ed: XmlEditor): [number, number] | null {
  const { parts, measures } = ed.size, votes = new Map<number, number>(); let three = 0, pairs = 0;
  for (let m = 0; m < measures; m++) for (let p = 0; p < parts; p++) for (const l of ed.lines(p, m)) {
    const e = Math.round(endOf(l) * 24) / 24; votes.set(e, (votes.get(e) ?? 0) + 1);
    let run = 0; for (const x of l.items) { run = x.beam === 'begin' ? 1 : x.beam ? run + 1 : 0; if (x.beam === 'end' && x.q === 0.5) { if (run === 3) three++; else pairs++; } }
  }
  const [q, n] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]; if (n < [...votes.values()].reduce((a, b) => a + b, 0) * 0.5) return null;
  return ({ 4: [4, 4], 2: [2, 4], 1.5: [3, 8], 6: [12, 8], 4.5: [9, 8], 3: three > pairs ? [6, 8] : [3, 4] } as Record<number, [number, number]>)[q] ?? null;
}

/**
 * Tự sửa trường độ những ô không khớp nhịp, dựa vào số chỉ nhịp, khuông kia, vị trí nốt trên bản in và các ô khác trong bài.
 * Chỉ đụng tới trường độ: cao độ sai thì không có căn cứ chắc để đoán.
 */
export function autofix(xml: string, map: (ScanMeasure | null)[]): { xml: string; map: (ScanMeasure | null)[]; guess: (Guess | null)[]; time: string | null } {
  const ed = new XmlEditor(xml, true), { parts, measures } = ed.size, guess: (Guess | null)[] = map.map(() => null); let time: string | null = null;
  if (!ed.hasTime(measures - 1)) { const t = guessTime(ed); if (t) { ed.setTime(0, ...t); time = t.join('/'); } }
  const timed = (m: number) => ed.hasTime(m);
  const known = new Map<string, Set<string>>(), key = (p: number, s: number) => `${p}|${s}`;
  for (let m = 0; m < measures; m++) for (let p = 0; p < parts; p++) for (const l of ed.lines(p, m)) if (same(endOf(l), ed.nominal(p, m))) { const k = key(p, l.staff), s = known.get(k) ?? new Set(); s.add(rhythm(l.items)); known.set(k, s); }
  for (let m = 0; m < measures; m++) {
    if (!timed(m)) continue;
    const all = Array.from({ length: parts }, (_, p) => ed.lines(p, m)), N = ed.nominal(0, m), long = all.flat().filter((l) => endOf(l) > N + EPS);
    const staffEnds = all.flatMap((ls, p) => [...new Set(ls.map((l) => l.staff))].map((s) => ({ p, s, end: Math.max(...ls.filter((l) => l.staff === s).map(endOf)) })));
    // Mọi khuông cùng thừa y như nhau: có thể bản in đổi nhịp hoặc sót vạch ô, sửa từng nốt là đoán bừa
    if (staffEnds.length > 1 && long.length && staffEnds.every((x) => same(x.end, staffEnds[0]!.end))) continue;
    const loose = m === 0 || m === measures - 1 || ed.implicit(m) || ed.atRepeat(m), full = staffEnds.some((x) => same(x.end, N));
    const jobs = all.flatMap((ls, p) => ls.filter((l) => {
      if (endOf(l) > N + EPS) return true;
      const st = staffEnds.find((x) => x.p === p && x.s === l.staff)!;
      return st.end < N - EPS && same(endOf(l), st.end) && (full || !loose) && l.items.some((x) => !x.rest);
    }).map((l) => ({ p, l })));
    if (!jobs.length) continue;
    const old = ed.copyMeasure(m), text: string[] = [];
    for (const { p, l } of jobs) {
      const others = all[p]!.filter((o) => o.staff !== l.staff && same(endOf(o), N)).flatMap((o) => o.items);
      const plan = solve(l.items, N, others, known.get(key(p, l.staff)) ?? new Set()); if (!plan) continue;
      const names = ed.list(p, m), staves = new Set(all[p]!.map((x) => x.staff)).size > 1 ? `Khuông ${l.staff}: ` : '';
      // Làm từ cuối về đầu để số thứ tự nốt phía trước không đổi
      const said = plan.map((e) => {
        const x = l.items[e.i]!, n = names[x.el]!, what = n.rest ? `dấu lặng ${n.length}` : `${n.label} ${n.length}`;
        if (e.kind === 'chum') return `coi ${[0, 1, 2].map((k) => names[l.items[e.i + k]!.el]!.label).join(', ')} là chùm ba`;
        return { 'bo-cham': `bỏ dấu chấm ở ${what}`, cham: `thêm dấu chấm cho ${what}`, nua: `giảm một nửa ${what}`, doi: `tăng gấp đôi ${what}`, 'bo-lang': `bỏ ${what} thừa` }[e.kind];
      });
      for (const e of [...plan].reverse()) {
        if (e.kind === 'chum') { for (const k of [2, 1, 0]) { const x = l.items[e.i + k]!; ed.setLength(p, m, x.el, x.q, 0, true); } continue; }
        const x = l.items[e.i]!;
        if (e.kind === 'bo-lang') ed.remove(p, m, x.el); else ed.setLength(p, m, x.el, e.kind === 'nua' ? x.q / 2 : e.kind === 'doi' ? x.q * 2 : x.q, e.kind === 'cham' ? 1 : e.kind === 'bo-cham' ? 0 : x.dots, false);
      }
      text.push(`${staves}${said.join(', ')} cho vừa số chỉ nhịp`);
    }
    if (text.length) guess[m] = { text, old };
  }
  // Nghi ngờ về nhịp của Audiveris hết hiệu lực khi ô đã khớp nhịp đang có
  const clean = map.map((x, m) => {
    if (!x?.doubt || !timed(m)) return x;
    const fits = Array.from({ length: parts }, (_, p) => p).every((p) => { const ls = ed.lines(p, m), N = ed.nominal(p, m); return ls.length > 0 && ls.every((l) => endOf(l) <= N + EPS) && [...new Set(ls.map((l) => l.staff))].every((s) => ls.some((l) => l.staff === s && same(endOf(l), N))); });
    return fits && (x.noTime || x.doubt.startsWith('Tổng trường độ')) ? { ...x, doubt: null } : x;
  });
  return { xml: ed.toString(), map: clean, guess, time };
}

/** Phân tích trên bản sao. Không để bản thử thay đổi dữ liệu người dùng sẽ nghe. */
export function suggestRepairs(xml: string, map: (ScanMeasure | null)[]) {
  const trial = autofix(xml, map);
  // Khi nhịp chỉ là phỏng đoán, chưa có cơ sở để sửa độ dài từng nốt.
  const preview = new XmlEditor(trial.xml);
  const guess = trial.guess.map((g, m) => g && !trial.time ? { ...g, proposed: preview.copyMeasure(m) } : null);
  return { xml: new XmlEditor(xml, true).toString(), map, guess, time: trial.time };
}
