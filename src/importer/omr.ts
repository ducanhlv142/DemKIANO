import { unzipSync, strFromU8 } from 'fflate';
import { parseXml } from './loadFile';

/** Ô nhạc trên ảnh gốc, tọa độ điểm ảnh của trang. */
export interface ScanMeasure { id: number; page: number; system: number; x: number; y: number; w: number; h: number; doubt: string | null; /** Audiveris không biết số chỉ nhịp của ô */ noTime?: boolean }
export interface ScanSystem { page: number; x: number; y: number; w: number; h: number }
export interface ScanInfo {
  /** Theo thứ tự ô trong tệp MusicXML của từng chương */
  scores: ScanMeasure[][];
  systems: ScanSystem[];
  /** Trang Audiveris đọc được (đánh số từ 0) */
  pagesRead: number[];
  sizes: Map<number, { w: number; h: number }>;
  version: string;
}
const all = (e: Document | Element, n: string) => [...e.getElementsByTagName(n)];
const at = (e: Element, n: string) => Number(e.getAttribute(n));
const ratio = (s: string | null) => { if (!s) return null; const [a, b = '1'] = s.split('/'); return Number(a) / Number(b); };

/** Vì sao ô này đáng nghi, theo chính số liệu nhịp mà Audiveris tính được. */
export function doubtOf(stack: Element): string | null {
  const exp = ratio(stack.getAttribute('expected')), dur = ratio(stack.getAttribute('duration')), sp = stack.getAttribute('special');
  if (sp === 'MULTI_REST') return 'Có ký hiệu nghỉ nhiều ô; máy có thể đọc sai số ô nghỉ.';
  if (!dur) return 'Máy không đọc được nốt nào trong ô này.';
  if (exp === null) return 'Máy không đọc được số chỉ nhịp cho ô này.';
  if (dur > exp + 1e-9) return 'Tổng trường độ dài hơn số chỉ nhịp (thường do sót số 3 của chùm ba, dấu chấm hoặc móc).';
  if (dur < exp - 1e-9 && !sp) return 'Tổng trường độ ngắn hơn số chỉ nhịp (có thể sót nốt hoặc dấu lặng).';
  if (dur < exp - 1e-9 && sp === 'PICKUP' && dur > exp * 0.75) return 'Máy coi đây là ô lấy đà nhưng trường độ gần đủ một ô, có thể sót nốt.';
  return null;
}

/** Đọc tệp .omr của Audiveris để biết từng ô nằm ở đâu trên ảnh. */
export function parseOmr(bytes: Uint8Array): ScanInfo {
  const z = unzipSync(bytes, { filter: (f) => f.name.endsWith('.xml') && f.originalSize < 80_000_000 });
  const book = parseXml(strFromU8(z['book.xml']!), 'book.xml');
  const systems: ScanSystem[] = [], pagesRead: number[] = [], sizes: ScanInfo['sizes'] = new Map();
  const byPage = new Map<string, ScanMeasure[]>(), before = new Map<string, number>();
  let count = 0;
  for (const sh of all(book, 'sheet')) for (const pg of all(sh, 'page')) { if (pg.getAttribute('movement-start') === 'true') count = 0; before.set(`${sh.getAttribute('number')}/${pg.getAttribute('id')}`, count); count += at(pg, 'delta-measure-id'); }
  const names = Object.keys(z).filter((n) => /^sheet#\d+\/sheet#\d+\.xml$/.test(n)).sort((a, b) => Number(/\d+/.exec(a)![0]) - Number(/\d+/.exec(b)![0]));
  for (const n of names) {
    const no = Number(/\d+/.exec(n)![0]), page = no - 1, doc = parseXml(strFromU8(z[n]!), n);
    const pic = all(doc, 'picture')[0];
    if (pic) sizes.set(page, { w: at(pic, 'width'), h: at(pic, 'height') });
    for (const pg of all(doc, 'page')) {
      const list: ScanMeasure[] = [], base = before.get(`${no}/${pg.getAttribute('id')}`) ?? 0;
      for (const sy of all(pg, 'system')) {
        let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
        for (const st of all(sy, 'staff').filter((s) => s.hasAttribute('left'))) {
          x0 = Math.min(x0, at(st, 'left')); x1 = Math.max(x1, at(st, 'right'));
          for (const l of all(st, 'lines')) for (const p of all(l, 'point')) { y0 = Math.min(y0, at(p, 'y')); y1 = Math.max(y1, at(p, 'y')); }
        }
        if (!(y1 > y0)) continue;
        const si = systems.push({ page, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }) - 1;
        for (const s of all(sy, 'stack')) list.push({ id: base + at(s, 'id'), page, system: si, x: at(s, 'left'), y: y0, w: at(s, 'right') - at(s, 'left'), h: y1 - y0, doubt: doubtOf(s), noTime: !!ratio(s.getAttribute('duration')) && !s.hasAttribute('expected') });
      }
      if (list.length) byPage.set(`${no}/${pg.getAttribute('id')}`, list);
    }
    if ([...byPage.keys()].some((k) => k.startsWith(`${no}/`))) pagesRead.push(page);
  }
  const scores = all(book, 'score').map((s) => all(s, 'page').flatMap((p) => byPage.get(`${p.getAttribute('sheet-number')}/${p.getAttribute('sheet-page-id')}`) ?? []));
  return { scores: scores.length ? scores : [[...byPage.values()].flat()], systems, pagesRead, sizes, version: book.documentElement.getAttribute('software-version') ?? '' };
}

/**
 * Ghép từng ô trong MusicXML với ô trên ảnh. Khi Audiveris gặp ô nó không hiểu, nó bỏ hẳn ô đó khỏi MusicXML,
 * nên lúc số lượng lệch thì ghép theo số ô và trả về các ô bị bỏ.
 */
export function matchMeasures(stacks: ScanMeasure[], numbers: string[]): { map: (ScanMeasure | null)[]; lost: ScanMeasure[] } {
  if (stacks.length === numbers.length) return { map: stacks, lost: [] };
  const byId = new Map(stacks.map((s) => [String(s.id), s]));
  if (byId.size !== stacks.length || new Set(numbers).size !== numbers.length) return { map: numbers.map(() => null), lost: [] };
  const map = numbers.map((n) => byId.get(n) ?? null), used = new Set(map);
  return { map, lost: stacks.filter((s) => !used.has(s)) };
}

/** Góc nghiêng của các dòng kẻ (độ, dương là phải xoay thuận chiều kim đồng hồ để thẳng), đo trên ảnh xám thu nhỏ. */
export function skewOf(gray: Uint8Array, w: number, h: number): number {
  const px: number[] = [], py: number[] = [];
  // điểm tối hơn hẳn phía trên và phía dưới: nét ngang mảnh, bỏ qua bóng đổ và nét dày
  for (let y = 4; y < h - 4; y++) for (let x = 0; x < w; x++) { const v = gray[y * w + x]!; if (gray[(y - 4) * w + x]! - v > 22 && gray[(y + 4) * w + x]! - v > 22) { px.push(x); py.push(y); } }
  if (px.length < w) return 0;
  const score = (deg: number) => { const t = Math.tan((deg * Math.PI) / 180), off = Math.ceil(Math.abs(t) * w) + 1, b = new Float64Array(h + 2 * off + 2); for (let i = 0; i < px.length; i++) b[Math.round(py[i]! + px[i]! * t) + off]!++; let s = 0; for (const v of b) s += v * v; return s; };
  let best = 0, top = -1;
  for (let a = -10; a <= 10; a += 0.5) { const s = score(a); if (s > top) { top = s; best = a; } }
  const c = best; for (let a = c - 0.5; a <= c + 0.5; a += 0.1) { const s = score(a); if (s > top) { top = s; best = a; } }
  return Math.round(best * 10) / 10;
}

/**
 * Tìm khuông nhạc bị bỏ sót: chỗ có ít nhất 4 đường kẻ ngang dài, cách đều, nằm ngoài các khuông đã nhận.
 * `gray` là ảnh xám một byte mỗi điểm.
 */
export function missedStaves(gray: Uint8Array | Uint8ClampedArray, w: number, h: number, known: { x: number; y: number; w: number; h: number }[]): { x: number; y: number; w: number; h: number }[] {
  const need = Math.max(60, w * 0.06), hole = Math.max(6, w * 0.016), lines: { y: number; x0: number; x1: number }[] = [];
  // ngưỡng theo vùng lân cận dọc để chịu được bóng đổ
  const dark = (x: number, y: number) => { const v = gray[y * w + x]!; const a = gray[Math.max(0, y - 6) * w + x]!, b = gray[Math.min(h - 1, y + 6) * w + x]!; return v < Math.max(a, b) - 45; };
  for (let y = 0; y < h; y++) {
    // nốt nằm đè làm đứt nét, nên cho phép hở miễn phần lớn đoạn vẫn có nét
    let start = -1, last = 0, hit = 0, best = 0, bs = 0;
    const close = () => { const len = last - start + 1; if (start >= 0 && len > best && hit >= len * 0.55) { best = len; bs = start; } };
    for (let x = 0; x < w; x++) if (dark(x, y)) { if (start < 0 || x - last > hole) { close(); start = x; hit = 0; } last = x; hit++; }
    close();
    if (best >= need) { const l = lines.at(-1); if (l && y - l.y <= 3 && bs < l.x1 && bs + best > l.x0) { if (best > l.x1 - l.x0) { l.x0 = bs; l.x1 = bs + best; } l.y = y; } else lines.push({ y, x0: bs, x1: bs + best }); }
  }
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i + 3 < lines.length; i++) {
    const g = lines.slice(i, i + 5), d = g.slice(1).map((l, k) => l.y - g[k]!.y), four = d.slice(0, 3);
    const ok = (a: number[]) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return m >= 7 && m <= 90 && a.every((x) => Math.abs(x - m) <= Math.max(2, m * 0.2)); };
    const n = d.length === 4 && ok(d) ? 5 : ok(four) ? 4 : 0;
    if (!n) continue;
    const s = g.slice(0, n), x0 = Math.min(...s.map((l) => l.x0)), x1 = Math.max(...s.map((l) => l.x1)), y0 = s[0]!.y, y1 = s[n - 1]!.y;
    // mép giấy lệch cũng tạo nét ngang, nhưng dài ngắn không đều
    if (s.some((l) => l.x1 - l.x0 < 0.6 * (x1 - x0))) continue;
    i += n - 1;
    const sp = (y1 - y0) / (n - 1);
    if (!known.some((k) => y1 > k.y - sp && y0 < k.y + k.h + sp && x1 > k.x && x0 < k.x + k.w)) out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  return out;
}
