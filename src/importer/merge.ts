import { parseXml } from './loadFile';
import type { ScanMeasure } from './omr';

/** Một phần nhạc Audiveris xuất ra, kèm vị trí từng ô trên ảnh. */
export interface ScanPart { xml: string; map: (ScanMeasure | null)[]; lost: ScanMeasure[] }
const kids = (e: Element, n: string) => [...e.children].filter((c) => c.localName === n);
const staves = (p: Element) => Math.max(1, ...kids(p, 'measure').flatMap((m) => kids(m, 'attributes')).map((a) => Number(kids(a, 'staves')[0]?.textContent) || 1));
const JOIN = 'Chỗ nối giữa hai phần máy đọc riêng, và ô này chưa đủ phách. Hãy so kỹ với bản gốc.';

/**
 * Audiveris cắt bài thành nhiều phần khi gặp trang trống, trang bìa hoặc dòng nhạc lùi đầu dòng.
 * Nối các phần lại theo thứ tự nếu chúng có cùng số bè và số khuông; không khớp thì trả về null để người dùng tự chọn.
 */
export function mergeParts(list: ScanPart[]): ScanPart | null {
  const docs = list.map((x) => parseXml(x.xml, 'bản nhạc')), base = docs[0];
  if (!base || docs.length < 2) return null;
  const partsOf = (d: Document) => kids(d.documentElement, 'part'), own = partsOf(base);
  const shape = (d: Document) => partsOf(d).map(staves).join();
  if (docs.some((d) => shape(d) !== shape(base))) return null;
  const maps = list.map((x) => [...x.map]);
  const instruments = (d: Document, pi: number) => { const id = partsOf(d)[pi]!.getAttribute('id'); return [...d.getElementsByTagName('score-part')].filter((s) => s.getAttribute('id') === id).flatMap((s) => kids(s, 'score-instrument')).map((i) => i.getAttribute('id') ?? ''); };
  docs.slice(1).forEach((d, k) => partsOf(d).forEach((p, pi) => {
    const ms = kids(p, 'measure'), first = ms[0], from = instruments(d, pi), to = instruments(base, pi);
    for (const i of p.getElementsByTagName('instrument')) { const t = to[from.indexOf(i.getAttribute('id') ?? '')]; if (t) i.setAttribute('id', t); }
    const map = maps[k + 1]!;
    if (!pi) {
      // Phần sau không in lại số chỉ nhịp: dùng nhịp của phần trước, trình đọc sẽ tự soát từng ô
      if (first && !kids(first, 'attributes').some((a) => kids(a, 'time').length)) maps[k + 1] = map.map((m) => (m?.noTime ? { ...m, doubt: null } : m));
      const m0 = maps[k + 1]![0]; if (m0 && first?.getAttribute('implicit') === 'yes') maps[k + 1]![0] = { ...m0, doubt: m0.doubt ?? JOIN };
    }
    for (const m of ms) own[pi]!.append(base.importNode(m, true));
  }));
  for (const p of own) { const ms = kids(p, 'measure'); let n = ms[0]?.getAttribute('implicit') === 'yes' ? 0 : 1; ms.forEach((m, i) => m.setAttribute('number', i && m.getAttribute('implicit') === 'yes' ? `X${i}` : String(n++))); }
  return { xml: new XMLSerializer().serializeToString(base), map: maps.flat(), lost: list.flatMap((x) => x.lost) };
}
