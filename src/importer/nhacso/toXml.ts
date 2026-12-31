import type { ScanInfo, ScanMeasure } from '../omr';
import { beatsOf, cells, commonLength, lengths, total, type Cell } from './nhip';
import type { Head, JianpuPage, Num, Row, Time } from './types';

/** Số phần của một nốt đen: chia hết cho móc bốn và chùm ba */
const DIV = 96, EPS = 1e-6;
const STEP = 'CDEFGAB', PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const TYPES: [number, string][] = [[4, 'whole'], [2, 'half'], [1, 'quarter'], [1 / 2, 'eighth'], [1 / 4, '16th'], [1 / 8, '32nd'], [1 / 16, '64th']];
const same = (a: number, b: number) => Math.abs(a - b) < EPS;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Trường độ → các hình nốt nối nhau: 2.5 phách là nốt trắng nối nốt đơn. */
function shapes(q: number): { q: number; type: string; dots: number }[] {
  const out: { q: number; type: string; dots: number }[] = [];
  for (let left = q; left > EPS; ) { let hit: (typeof out)[number] | null = null; for (const [v, type] of TYPES) { for (const dots of [1, 0]) { const d = v * (dots ? 1.5 : 1); if (d <= left + EPS && v >= 1 / 16) { hit = { q: d, type, dots }; break; } } if (hit) break; } if (!hit) break; out.push(hit); left -= hit.q; }
  return out;
}
/** "1=G" → số nửa cung và số bậc từ Đô lên hoặc xuống chủ âm. La, Si giáng và Si lấy ở dưới cho vừa giọng, như cách hát quen. */
export function keyShift(tonic: string | null): { chromatic: number; diatonic: number } {
  if (!tonic) return { chromatic: 0, diatonic: 0 };
  const l = tonic.at(-1)!, c = PC[l]! + (tonic[0] === '#' ? 1 : tonic[0] === 'b' ? -1 : 0), d = STEP.indexOf(l), low = c >= 9 && l !== 'C';
  return { chromatic: low ? c - 12 : c, diatonic: low ? d - 7 : d };
}

interface Bar2 { cell: Cell; row: Row; page: number; sys: number }
interface Sys { rows: Row[]; page: number; head?: Head }

/** Gom dòng thành hệ thống: các dòng nối vạch đầu dòng là các bè cùng lúc. */
function systems(pages: JianpuPage[]): Sys[] {
  const out: Sys[] = [];
  pages.forEach((p, page) => p.rows.forEach((r, i) => {
    if (i && r.joined) { out.at(-1)!.rows.push(r); return; }
    const head = i ? r.head : p.head.tonic || p.head.time ? p.head : undefined; out.push({ rows: [r], page, ...(head ? { head } : {}) });
  }));
  return out;
}
const TIMES: Record<number, Time> = { 2: { beats: 2, beatType: 4 }, 3: { beats: 3, beatType: 4 }, 4: { beats: 4, beatType: 4 }, 1.5: { beats: 3, beatType: 8 }, 4.5: { beats: 9, beatType: 8 }, 6: { beats: 6, beatType: 4 } };

/** Vòng nối chỉ giữ cặp mở đóng khớp nhau; số lẻ do đọc sót sẽ làm cả bài bị coi là hát luyến. */
function pairSlurs(nums: Num[]): Set<Num>[] {
  const start = new Set<Num>(), stop = new Set<Num>(), open: number[] = [];
  nums.forEach((n, i) => { if (n.slurStop) { const a = open.pop(); if (a !== undefined && i - a <= 24 && !start.has(nums[a]!) && !stop.has(n)) { start.add(nums[a]!); stop.add(n); } } if (n.slurStart) open.push(i); });
  return [start, stop];
}

export interface JianpuScore { xml: string; info: ScanInfo; map: (ScanMeasure | null)[]; /** Giọng đọc được ở đầu bài, ví dụ "bB" */ tonic: string | null }

/**
 * Các trang nhạc số → MusicXML. Số được viết như ở giọng Đô trưởng (1 = Đô) kèm lệnh chuyển âm sang giọng thật,
 * nên app xướng đúng theo số mà tiếng đàn vẫn đúng giọng ghi ở "1=…".
 */
export function jianpuToXml(pages: JianpuPage[], title: string, sizes: { w: number; h: number }[]): JianpuScore {
  const all = systems(pages), many = all.filter((s) => s.rows.length > 1).length, P = many * 2 >= all.length ? Math.max(1, ...all.map((s) => s.rows.length)) : 1;
  // Vài dòng lẻ bị coi là nối nhau trong bài một bè: đọc lần lượt từ trên xuống
  const sys: Sys[] = P > 1 ? all : all.flatMap((s) => s.rows.map((r, i) => ({ rows: [r], page: s.page, ...(i || !s.head ? {} : { head: s.head }) })));
  const info: ScanInfo = { scores: [], systems: [], pagesRead: [], sizes: new Map(sizes.map((s, i) => [i, s])), version: 'nhac-so' };
  let printed = sys.find((s) => s.head?.time)?.head?.time ?? null; const lead = sys.map((s) => s.rows[0]!), common = commonLength(lead);
  // Số chỉ nhịp đọc nhầm: đa số ô dài khác hẳn nhịp in thì tin các ô
  if (printed && common && !same(common, beatsOf(printed)) && !lead.some((r) => r.times.length)) { const n = (b: number) => lead.flatMap(cells).filter((c) => c.end && same(total(c.nums), b)).length; if (n(common) > 2 * n(beatsOf(printed)) && TIMES[common]) { printed = TIMES[common]!; for (const s of sys) if (s.head?.time) s.head = { ...s.head, time: printed }; } }

  // --- xếp ô của từng bè theo cột ---
  const cols: { bars: (Bar2 | null)[]; box: ScanMeasure; time?: Time; head?: Head }[] = []; let want = printed ? beatsOf(printed) : common ?? 4;
  sys.forEach((s, si) => {
    const x = Math.min(...s.rows.map((r) => r.box.x)), y = Math.min(...s.rows.map((r) => r.box.y)), w = Math.max(...s.rows.map((r) => r.box.x + r.box.w)) - x, h = Math.max(...s.rows.map((r) => r.box.y + r.box.h)) - y;
    const id = info.systems.push({ page: s.page, x, y, w, h }) - 1; if (!info.pagesRead.includes(s.page)) info.pagesRead.push(s.page);
    if (s.head?.time) want = beatsOf(s.head.time);
    const cs = s.rows.map(cells); // dấu bắt đầu nhắc lại in ở cuối dòng trên thuộc về ô đầu dòng này
    if (si && cs[0]?.[0] && sys[si - 1]!.rows[0]!.bars.at(-1)?.repeatStart) cs[0][0].open = true;
    const n = Math.max(...cs.map((c) => c.length)), prev = cols.at(-1);
    // Dòng trên hết mà ô chưa đóng và còn thiếu phách: ô đầu dòng này là phần còn lại của nó
    const glue = !!prev && !s.head && prev.box.page <= s.page && prev.bars.every((b, p) => !b || (!b.cell.end && total(b.cell.nums) < want - EPS && (!cs[p]?.[0] || total(b.cell.nums) + total(cs[p][0].nums) <= want + EPS))) && prev.bars.some((b) => b) && cs.some((c) => c.length);
    for (let i = 0; i < n; i++) {
      const bars = Array.from({ length: P }, (_, p): Bar2 | null => { const cell = cs[p]?.[i]; return cell ? { cell, row: s.rows[p]!, page: s.page, sys: si } : null; });
      if (!i && glue) { bars.forEach((b, p) => { const a = prev.bars[p]; if (a && b) a.cell = { ...a.cell, nums: [...a.cell.nums, ...b.cell.nums], end: b.cell.end }; else if (b) prev.bars[p] = b; }); continue; }
      const f = bars.find((b) => b)!, time = bars.find((b) => b?.cell.time)?.cell.time; if (time) want = beatsOf(time);
      cols.push({ bars, box: { id: cols.length + 1, page: s.page, system: id, x: f.cell.x0, y, w: Math.max(4, f.cell.x1 - f.cell.x0), h, doubt: null }, ...(time ? { time } : {}), ...(!i && s.head ? { head: s.head } : {}) });
    }
  });

  // --- khung kết lần 1, lần 2 ---
  const ends: { start?: number[]; stop?: boolean }[] = cols.map(() => ({})); let last = 0;
  for (const [si, s] of sys.entries()) for (const e of [...s.rows[0]!.endings].sort((a, b) => a.x0 - b.x0)) {
    const mine = cols.map((c, i) => ({ c, i })).filter(({ c }) => c.bars[0]?.sys === si), size = (pages[s.page]?.size ?? 20) * 2, a = mine.find(({ c }) => c.bars[0]!.cell.x1 > e.x0 + size); if (!a) continue;
    const inside = mine.filter(({ c, i }) => i >= a.i && (c.bars[0]!.cell.x0 + c.bars[0]!.cell.x1) / 2 < e.x1 + size), z = inside.at(-1) ?? a;
    const n = e.n.length ? e.n : [last + 1 > 3 ? 1 : last + 1]; last = Math.max(...n); if (n.includes(1) && !e.n.length) last = 1;
    ends[a.i]!.start = n; if (z.i !== mine.at(-1)!.i || z.c.bars[0]!.cell.end?.repeatEnd) ends[z.i]!.stop = true; if (cols[z.i]!.bars[0]!.cell.end?.double) ends[z.i]!.stop = true;
  }

  // --- viết từng bè ---
  const parts = Array.from({ length: P }, (_, p) => {
    const flat = cols.flatMap((c) => c.bars[p]?.cell.nums ?? []);
    // Vòng nối kéo từ cuối dòng này sang đầu dòng sau
    sys.forEach((s, i) => { const a = s.rows[p], b = sys[i + 1]?.rows[p]; if (!a?.openEnd || !b) return; const u = a.nums.at(-1)!, v = b.nums[0]!; if (u.digit === v.digit && u.octave === v.octave && u.digit) u.tie = true; else { if (!a.nums.slice(-3).some((n) => n.slurStart)) u.slurStart = true; v.slurStop = true; } });
    const [on, off] = pairSlurs(flat) as [Set<Num>, Set<Num>], xml: string[] = []; let tied = false, beat = printed ? beatsOf(printed) : common ?? 4, group = 1;
    cols.forEach((c, m) => {
      const b = c.bars[p], cell = b?.cell, attrs: string[] = [], out: string[] = [], t = c.time ?? c.head?.time ?? (m === 0 ? printed : null);
      if (!m) attrs.push(`<divisions>${DIV}</divisions>`, '<key><fifths>0</fifths><mode>major</mode></key>');
      if (t) { attrs.push(`<time><beats>${t.beats}</beats><beat-type>${t.beatType}</beat-type></time>`); beat = beatsOf(t); group = t.beatType === 8 && t.beats % 3 === 0 ? 1.5 : 1; }
      if (!m) attrs.push('<clef><sign>G</sign><line>2</line></clef>');
      if (c.head?.tonic) { const k = keyShift(c.head.tonic); if (k.chromatic || m) attrs.push(`<transpose><diatonic>${k.diatonic}</diatonic><chromatic>${k.chromatic}</chromatic></transpose>`); }
      if (!p) {
        const l = [ends[m]!.start ? `<ending number="${ends[m]!.start!.join(',')}" type="start"/>` : '', cell?.open ? '<repeat direction="forward"/>' : ''].join(''); if (l) out.push(`<barline location="left">${l}</barline>`);
      }
      if (attrs.length) out.push(`<attributes>${attrs.join('')}</attributes>`);
      if (!p && c.head?.tempo) out.push(`<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${c.head.tempo}</per-minute></metronome></direction-type><sound tempo="${c.head.tempo}"/></direction>`);
      const nums = cell?.nums ?? [], ds = lengths(nums), sum = ds.reduce((a, x) => a + x, 0), carry = new Map<string, number>(); let tri = 0;
      const beams = beamsOf(nums, ds, group);
      if (!nums.length) out.push(`<note><rest measure="yes"/><duration>${Math.round(beat * DIV)}</duration><voice>1</voice></note>`);
      nums.forEach((n, i) => {
        if (n.triplet) tri = 3; const three = tri > 0, first = tri === 3, lastOf = tri === 1; if (tri) tri--;
        const list = shapes(three ? ds[i]! * 1.5 : ds[i]!), k = `${n.digit}|${n.octave}`, sound = n.digit > 0; if (n.acc) carry.set(k, n.acc === '#' ? 1 : n.acc === 'b' ? -1 : 0);
        const alter = carry.get(k) ?? 0, goes = sound && n.digit < 8 && !!n.tie;
        list.forEach((s, j) => {
          const a = j < list.length - 1, z = !a, start = sound && (a || goes), stop = sound && (j > 0 || tied), dur = Math.round(s.q * (three ? 2 / 3 : 1) * DIV);
          const nota = [start ? '<tied type="start"/>' : '', stop ? '<tied type="stop"/>' : '', !j && off.has(n) ? '<slur number="1" type="stop"/>' : '', !j && on.has(n) ? '<slur number="1" type="start"/>' : '', three && first && !j ? '<tuplet type="start" bracket="yes"/>' : '', three && lastOf && z ? '<tuplet type="stop"/>' : ''].join('');
          out.push(`<note>${!sound ? '<rest/>' : n.digit === 9 ? '<unpitched><display-step>B</display-step><display-octave>4</display-octave></unpitched>' : `<pitch><step>${STEP[n.digit - 1]}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${4 + n.octave}</octave></pitch>`}<duration>${dur}</duration>${stop ? '<tie type="stop"/>' : ''}${start ? '<tie type="start"/>' : ''}<voice>1</voice><type>${s.type}</type>${'<dot/>'.repeat(s.dots)}${n.acc && !j && sound ? `<accidental>${{ '#': 'sharp', b: 'flat', n: 'natural' }[n.acc]}</accidental>` : ''}${three ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : ''}${n.digit === 9 ? '<notehead>x</notehead>' : ''}${list.length === 1 ? beams[i] : ''}${nota ? `<notations>${nota}</notations>` : ''}${!j && n.digit !== 9 && (sound || !j) ? `<lyric number="1"><syllabic>single</syllabic><text>${label(n)}</text></lyric>` : ''}</note>`);
        });
        tied = goes;
      });
      if (!p) {
        const r = [ends[m]!.stop ? `<ending number="${endNumber(ends, m)}" type="stop"/>` : '', cell?.end?.repeatEnd ? '<repeat direction="backward"/>' : ''].join('');
        if (r || (cell?.end?.double && m === cols.length - 1)) out.push(`<barline location="right">${cell?.end?.double ? '<bar-style>light-heavy</bar-style>' : ''}${r}</barline>`);
      }
      if (nums.length && !c.box.doubt) {
        const edge = m === 0 || m === cols.length - 1 || !!cell?.end?.repeatEnd || !!cols[m + 1]?.bars[0]?.cell.open || !!c.head || !!cols[m + 1]?.head, weak = nums.filter((n) => n.sure < 0.45).length;
        if (sum > beat + EPS || (sum < beat - EPS && !edge)) c.box.doubt = `Tổng trường độ các số ${sum > beat ? 'vượt quá' : 'chưa đủ'} số chỉ nhịp`;
        else if (weak) c.box.doubt = 'Có chữ số in mờ, máy đọc chưa chắc';
      }
      xml.push(`<measure number="${m + 1}">${out.join('')}</measure>`);
    });
    return `<part id="P${p + 1}">${xml.join('')}</part>`;
  });
  const tonic = sys.find((s) => s.head?.tonic)?.head?.tonic ?? null, map = cols.map((c) => c.box); info.scores = [map];
  const xml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><identification><encoding><software>DemKIANO</software></encoding><miscellaneous><miscellaneous-field name="nhac-so">${tonic ?? 'C'}</miscellaneous-field></miscellaneous></identification><part-list>${parts.map((_, p) => `<score-part id="P${p + 1}"><part-name>${P > 1 ? `Bè ${p + 1}` : 'Giai điệu'}</part-name></score-part>`).join('')}</part-list>${parts.join('')}</score-partwise>`;
  return { xml, info, map, tonic };
}
const endNumber = (ends: { start?: number[] }[], m: number) => { for (let i = m; i >= 0; i--) if (ends[i]!.start) return ends[i]!.start!.join(','); return '1'; };
/** Số như trên bản in, chấm trên chấm dưới là dấu tổ hợp của Unicode. */
export const label = (n: Pick<Num, 'digit' | 'octave' | 'acc'>) => `${n.acc === '#' ? '♯' : n.acc === 'b' ? '♭' : n.acc === 'n' ? '♮' : ''}${n.digit}${(n.octave > 0 ? '\u0307' : '\u0323').repeat(Math.abs(n.octave))}`;
/** Nối đuôi các nốt móc trong cùng một phách. */
function beamsOf(nums: Num[], ds: number[], group: number): string[] {
  const out = nums.map(() => ''), at: number[] = []; ds.reduce((a, d, i) => { at[i] = a; return a + d; }, 0);
  const beat = (i: number) => Math.floor(at[i]! / group + EPS), level = (i: number) => (nums[i] && nums[i]!.digit && !nums[i]!.after.includes('-') ? nums[i]!.lines : 0);
  for (let i = 0; i < nums.length; ) {
    let j = i; while (j + 1 < nums.length && level(i) && level(j + 1) && beat(j + 1) === beat(i)) j++;
    if (j > i) for (let k = i; k <= j; k++) for (let l = 1; l <= Math.min(4, level(k)); l++) { const a = k > i && level(k - 1) >= l, z = k < j && level(k + 1) >= l; out[k] += `<beam number="${l}">${a && z ? 'continue' : a ? 'end' : z ? 'begin' : k > i ? 'backward hook' : 'forward hook'}</beam>`; }
    i = j + 1;
  }
  return out;
}
