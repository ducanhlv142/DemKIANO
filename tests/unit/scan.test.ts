import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error dịch vụ là JavaScript thuần
import { jpegSize, jpegsToPdf, splitPages } from '../../omr/server.mjs';
import { XmlEditor } from '../../src/importer/editXml';
import { extractXml } from '../../src/importer/loadFile';
import { autofix, suggestRepairs } from '../../src/importer/autofix';
import { expandOrder } from '../../src/playback/performance';
import { mergeParts } from '../../src/importer/merge';
import { matchMeasures, missedStaves, parseOmr, skewOf, type ScanMeasure } from '../../src/importer/omr';
import { parseScore } from '../../src/importer/parseScore';
import { linesToInfo } from '../../src/ui/scan/browser';
import { note, sample, sampleXml, wrap } from './helpers';

const bytes = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/omr/${n}`));
const read = (n: string) => ({ info: parseOmr(bytes(`${n}.omr`)), xml: extractXml(bytes(`${n}.mxl`), `${n}.mxl`) });
/** Cao độ và trường độ (phách đen) từng ô, để so hai bản nhạc */
const content = (xml: string) => { const s = parseScore(xml); return s.notes.map((n) => `${n.part}/${n.staff}/${n.measure}:${n.onset.n}/${n.onset.d}+${n.dur.n}/${n.dur.d}=${n.midi}`).sort(); };
const numbers = (xml: string) => parseScore(xml).measures.map((m) => m.number);

describe('đọc kết quả Audiveris thật', () => {
  it.each(['piano-hai-khuong', 'sao-vao-lai', 'tiet-tau-tong-hop', 'trong-co-ban'])('%s: mỗi ô MusicXML có một ô trên ảnh, nằm trong trang', (n) => {
    const { info, xml } = read(n), s = parseScore(xml), { map, lost } = matchMeasures(info.scores[0]!, numbers(xml)), size = info.sizes.get(0)!;
    expect(map).toHaveLength(s.measures.length); expect(lost).toEqual([]); expect(info.version).toBe('5.11.0');
    for (const m of map) { expect(m).not.toBeNull(); expect(m!.w).toBeGreaterThan(20); expect(m!.x + m!.w).toBeLessThanOrEqual(size.w); expect(m!.y + m!.h).toBeLessThanOrEqual(size.h); }
  });
  it('khoanh đúng ô bị sót số 3 của chùm ba', () => {
    const { info } = read('tiet-tau-tong-hop');
    expect(info.scores[0]!.map((m) => !!m.doubt)).toEqual([false, true, false, false, false, false]);
    expect(info.scores[0]![1]!.doubt).toMatch(/dài hơn số chỉ nhịp/);
  });
  it('bè trống đọc hỏng thì ô nào cũng bị nghi', () => { expect(read('trong-co-ban').info.scores[0]!.every((m) => m.doubt)).toBe(true); });
  it('ô bị Audiveris bỏ khỏi MusicXML được báo ra, các ô còn lại vẫn khớp ảnh', () => {
    const st = [0, 1, 2, 3].map((id) => ({ id, page: 0, system: 0, x: id * 10, y: 0, w: 10, h: 5, doubt: null }) satisfies ScanMeasure);
    const r = matchMeasures(st, ['0', '1', '3']);
    expect(r.map.map((m) => m?.id)).toEqual([0, 1, 3]); expect(r.lost.map((m) => m.id)).toEqual([2]);
    expect(matchMeasures(st, ['1', '1', '2']).map).toEqual([null, null, null]);
  });
});

/** Trang giả: khuông 5 dòng cách 14 điểm, nghiêng `slope`, có nốt đè lên dòng */
function sheet(slope: number, staves: { x: number; y: number; w: number }[], w = 1200, h = 900) {
  const g = new Uint8Array(w * h).fill(230);
  for (const s of staves) for (let l = 0; l < 5; l++) for (let x = s.x; x < s.x + s.w; x++) for (let t = 0; t < 2; t++) g[Math.round(s.y + l * 14 + x * slope + t) * w + x] = 40;
  for (const s of staves) for (let y = s.y - 6; y < s.y + 60; y++) for (let x = s.x + 60; x < s.x + 78; x++) g[Math.round(y + x * slope) * w + x] = 20;
  return { g, w, h };
}
describe('phân tích ảnh', () => {
  const st = [{ x: 100, y: 150, w: 1000 }, { x: 100, y: 400, w: 1000 }, { x: 100, y: 600, w: 160 }];
  it.each([-6, -2.5, 0, 1.2, 7])('đo góc nghiêng %s độ, sai không quá 0,2 độ', (deg) => { const { g, w, h } = sheet(-Math.tan((deg * Math.PI) / 180), st); expect(Math.abs(skewOf(g, w, h) - deg)).toBeLessThanOrEqual(0.2); });
  it('trang trắng không bị xoay', () => { expect(skewOf(new Uint8Array(600 * 400).fill(255), 600, 400)).toBe(0); });
  it('tìm ra khuông ngắn bị bỏ sót, không báo khuông đã đọc', () => {
    const { g, w, h } = sheet(0, st), known = st.slice(0, 2).map((s) => ({ ...s, h: 56 })), m = missedStaves(g, w, h, known);
    expect(m).toHaveLength(1); expect(m[0]!.y).toBeGreaterThan(595); expect(m[0]!.y).toBeLessThan(606);
    expect(missedStaves(g, w, h, st.map((s) => ({ ...s, h: 56 })))).toEqual([]);
  });
});

describe('sửa bản nhận dạng', () => {
  it('sửa bản máy đọc của "Tiết tấu tổng hợp" thành đúng bản gốc', () => {
    const e = new XmlEditor(read('tiet-tau-tong-hop').xml, true);
    for (const i of [0, 1, 2]) e.setLength(0, 1, i, 0.5, 0, true);
    e.insertMeasure(5); e.toggleRest(0, 6, 0); e.shift(0, 6, 0, 1); e.setLength(0, 6, 0, 4, 0, false);
    expect(content(e.toString())).toEqual(content(sampleXml('tiet-tau-tong-hop')));
    expect(parseScore(e.toString()).warnings.filter((w) => w.severe)).toEqual([]);
  });
  it('chuẩn hóa không đổi nội dung của bài mẫu nào', () => {
    for (const n of ['piano-hai-khuong', 'nhip-6-8', 'tiet-tau-tong-hop', 'sao-vao-lai', 'violin-ngan-dai']) expect(content(new XmlEditor(sampleXml(n), true).toString())).toEqual(content(sampleXml(n)));
  });
  it('đổi trường độ khuông trên không làm xê dịch khuông dưới', () => {
    const x = sampleXml('piano-hai-khuong'), low = (s: string) => content(s).filter((c) => c.startsWith('0/2/'));
    const e = new XmlEditor(x, true); e.setLength(0, 0, 0, 0.5, 0, false); expect(low(e.toString())).toEqual(low(x));
    e.insertAfter(0, 0, 0); expect(low(e.toString())).toEqual(low(x)); e.remove(0, 0, 1); expect(low(e.toString())).toEqual(low(x));
    expect(e.gaps(0)).toHaveLength(1);
  });
  it('dịch bậc theo hóa biểu, đặt thăng giáng bình', () => {
    const e = new XmlEditor(wrap([note('E', 4, 8)], '<key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>'), true);
    e.shift(0, 0, 0, 1); expect(e.midi(0, 0, 0)).toBe(66); e.alter(0, 0, 0, 0); expect(e.midi(0, 0, 0)).toBe(65); e.alter(0, 0, 0, -1); expect(e.midi(0, 0, 0)).toBe(64);
  });
  it('hợp âm: thêm và bỏ nốt, bỏ nốt gốc thì nốt kia thay chỗ', () => {
    const e = new XmlEditor(wrap([note('C', 4, 8)]), true); expect(e.addChord(0, 0, 0)).toBe(1);
    expect(parseScore(e.toString()).notes.map((n) => n.midi).sort()).toEqual([60, 64]); e.remove(0, 0, 0); expect(parseScore(e.toString()).notes.map((n) => [n.midi, n.onset.n])).toEqual([[64, 0]]);
    e.remove(0, 0, 0); expect(e.list(0, 0)).toMatchObject([{ rest: true }]);
  });
  it('xóa ô đầu vẫn giữ khóa, nhịp, tốc độ; chèn ô thì đánh số lại', () => {
    const e = new XmlEditor(sampleXml('kiem-tra-nhip'), true), n = sample('kiem-tra-nhip').measures.length, t0 = sample('kiem-tra-nhip');
    e.deleteMeasure(0); const s = parseScore(e.toString()); expect(s.measures).toHaveLength(n - 1); expect(s.measures[0]!.time.label).toBe(t0.measures[0]!.time.label); expect(s.tempos[0]).toMatchObject(t0.tempos[0]!);
    e.insertMeasure(0); expect(numbers(e.toString())).toEqual(Array.from({ length: n }, (_, i) => String(i + 1)));
  });
  it('hạ quãng tám cả khuông', () => { const e = new XmlEditor(wrap([note('C', 5, 8)]), true); e.octave(0, 1, -1); expect(e.midi(0, 0, 0)).toBe(60); });
});

describe('gói trang gửi cho Audiveris', () => {
  const jpg = (w: number, h: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0xff, 0xd9]);
  const len = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  it('đọc kích thước JPEG và dựng PDF 300 DPI có bảng xref đúng', () => {
    expect(jpegSize(jpg(2481, 3509))).toMatchObject({ w: 2481, h: 3509 });
    const pdf = (jpegsToPdf([jpg(2400, 3000), jpg(300, 600)]) as Buffer).toString('latin1');
    expect(pdf).toContain('/MediaBox[0 0 576 720]'); expect(pdf).toContain('/Count 2');
    const start = Number(/startxref\n(\d+)/.exec(pdf)![1]); expect(pdf.slice(start, start + 4)).toBe('xref');
    [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => expect(pdf.slice(Number(m[1]))).toMatch(new RegExp(`^${i + 1} 0 obj`)));
  });
  it('từ chối dữ liệu cắt cụt, rỗng hoặc không phải JPEG', () => {
    const a = jpg(10, 10); expect(splitPages(Buffer.concat([len(a.length), a, len(a.length), a]))).toHaveLength(2);
    expect(() => splitPages(Buffer.concat([len(a.length + 5), a]))).toThrow(); expect(() => splitPages(Buffer.alloc(0))).toThrow(); expect(() => splitPages(Buffer.concat([len(4), Buffer.from('abcd')]))).toThrow();
  });
});

describe('nối các phần Audiveris đọc riêng', () => {
  const info = parseOmr(bytes('hai-phan.omr'));
  const part = (k: number, n: number) => { const xml = extractXml(bytes(`hai-phan-${n}.mxl`), 'x.mxl'); return { xml, ...matchMeasures(info.scores[k]!, numbers(xml)) }; };
  it('trang trống ở giữa: nối thành một bài, ô nào vẫn khớp đúng trang ấy', () => {
    const a = part(0, 1), b = part(1, 3), all = mergeParts([a, b])!, s = parseScore(all.xml), one = parseScore(a.xml), k = one.measures.length;
    expect(s.measures).toHaveLength(k * 2); expect(all.map).toHaveLength(k * 2); expect(new Set(s.measures.map((m) => m.number)).size).toBe(k * 2);
    expect(all.map.slice(0, k).every((m) => m?.page === 0)).toBe(true); expect(all.map.slice(k).every((m) => m?.page === 2)).toBe(true);
    const c = (m: number) => s.notes.filter((n) => n.measure === m).map((n) => [n.staff, n.midi, n.onset, n.dur]);
    for (let i = 0; i < k; i++) expect(c(i + k)).toEqual(c(i));
  });
  it('phần sau không ghi số chỉ nhịp thì theo nhịp phần trước', () => {
    const st = (id: number): ScanMeasure => ({ id, page: 0, system: 0, x: 0, y: 0, w: 1, h: 1, doubt: 'x', noTime: true });
    const r = mergeParts([{ xml: wrap([note('C', 4, 6)], '<time><beats>3</beats><beat-type>4</beat-type></time>'), map: [st(1)], lost: [] }, { xml: wrap([note('D', 4, 6), note('E', 4, 6)], ''), map: [st(1), st(2)], lost: [] }])!;
    const s = parseScore(r.xml); expect(s.measures.map((m) => m.time.label)).toEqual(['3/4', '3/4', '3/4']); expect(s.measures.map((m) => m.number)).toEqual(['1', '2', '3']);
    expect(r.map.map((m) => m?.doubt)).toEqual(['x', null, null]); expect(s.warnings.filter((w) => w.severe)).toEqual([]);
  });
  it('khác số khuông thì không nối bừa', () => { expect(mergeParts([part(0, 1), { xml: wrap([note('C', 4, 8)]), map: [null], lost: [] }])).toBeNull(); });
});

const T: Record<string, [string, number]> = { t: ['half', 24], h: ['half', 48], q: ['quarter', 24], e: ['eighth', 12], s: ['16th', 6] };
/** Viết nhanh tiết tấu: h q e s, thêm chấm bằng dấu chấm, lặng bằng r đứng trước */
const line = (s: string, staff: number, voice: number) => s.split(' ').map((w) => { const rest = w[0] === 'r', k = w.replace(/[r.]/g, ''), dot = w.endsWith('.'), [type, u] = T[k]!; return `<note>${rest ? '<rest/>' : `<pitch><step>${staff > 1 ? 'E' : 'C'}</step><octave>${staff > 1 ? 3 : 5}</octave></pitch>`}<duration>${dot ? u * 1.5 : u}</duration><voice>${voice}</voice><type>${type}</type>${dot ? '<dot/>' : ''}<staff>${staff}</staff></note>`; }).join('');
const units = (s: string) => s.split(' ').reduce((n, w) => n + T[w.replace(/[r.]/g, '')]![1] * (w.endsWith('.') ? 1.5 : 1), 0);
const two = (bars: [string, string][], time = '<time><beats>4</beats><beat-type>4</beat-type></time>') => `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${bars.map(([a, b], i) => `<measure number="${i + 1}">${i ? '' : `<attributes><divisions>24</divisions>${time}<staves>2</staves></attributes>`}${line(a, 1, 1)}<backup><duration>${units(a)}</duration></backup>${line(b, 2, 5)}</measure>`).join('')}</part></score-partwise>`;
const none = (n: number) => Array.from({ length: n }, () => null);
const lens = (xml: string, m: number, staff: number) => parseScore(xml).notes.filter((n) => n.measure === m && n.staff === staff).map((n) => n.dur.n / n.dur.d);
describe('tự sửa trường độ theo ngữ cảnh', () => {
  const ok: [string, string] = ['q q q q', 'e e e e h'];
  it('khuông dưới thừa một phách vì dấu chấm: bỏ dấu chấm, không đụng khuông trên, hoàn tác được', () => {
    const xml = two([ok, ['e e q. e s s e', 'e e e e h.'], ok]), r = autofix(xml, none(3));
    expect(lens(r.xml, 1, 2)).toEqual([0.5, 0.5, 0.5, 0.5, 2]); expect(lens(r.xml, 1, 1)).toEqual(lens(xml, 1, 1)); expect(parseScore(r.xml).warnings.filter((w) => w.severe)).toEqual([]);
    expect(r.guess.map((g) => g?.text ?? null)).toEqual([null, ['Khuông 2: bỏ dấu chấm ở Mi3 trắng chấm cho vừa số chỉ nhịp'], null]);
    const e = new XmlEditor(r.xml); e.restoreMeasure(1, r.guess[1]!.old); expect(lens(e.toString(), 1, 2)).toEqual([0.5, 0.5, 0.5, 0.5, 3]);
  });
  it('bản đọc thật thiếu số 3: nhận ra đúng chùm ba', () => {
    const { info, xml } = read('tiet-tau-tong-hop'), r = autofix(xml, matchMeasures(info.scores[0]!, numbers(xml)).map);
    expect(r.guess.map((g) => g?.text.length ?? 0)).toEqual([0, 1, 0, 0, 0, 0]); expect(r.guess[1]!.text[0]).toMatch(/Đô5, Rê5, Mi5 là chùm ba/); expect(r.map.some((m) => m?.doubt)).toBe(false);
    expect(content(r.xml)).toEqual(content(sampleXml('tiet-tau-tong-hop')).slice(0, content(r.xml).length));
  });
  it('bản đọc đúng thì không sửa gì', () => { for (const n of ['piano-hai-khuong', 'sao-vao-lai']) { const { info, xml } = read(n), r = autofix(xml, matchMeasures(info.scores[0]!, numbers(xml)).map); expect(r.guess.every((g) => g === null)).toBe(true); expect(content(r.xml)).toEqual(content(xml)); } });
  it('khuông thiếu phách: thêm dấu chấm; ô lấy đà và ô cuối thì để yên', () => {
    const r = autofix(two([['q', 'q'], ['q e q q', 'q q q q'], ok, ['h', 'h']]), none(4)); expect(r.guess.map((g) => !!g)).toEqual([false, true, false, false]); expect(lens(r.xml, 1, 1)).toEqual([1.5, 0.5, 1, 1]);
  });
  it('mọi khuông cùng thừa như nhau thì không đoán bừa', () => { const r = autofix(two([ok, ['q q q q q', 'h h q'], ok]), none(3)); expect(r.guess).toEqual([null, null, null]); });
  it('không đọc được số chỉ nhịp: có nhịp trước đó thì hết nghi, cả bài không có thì suy ra', () => {
    const st: ScanMeasure = { id: 1, page: 0, system: 0, x: 0, y: 0, w: 1, h: 1, doubt: 'Máy không đọc được số chỉ nhịp cho ô này.', noTime: true };
    expect(autofix(two([ok, ok]), [st, st]).map.map((m) => m!.doubt)).toEqual([null, null]);
    const r = autofix(two([['h q', 'q q q'], ['q q q', 'h.'], ['h.', 'q h']], ''), none(3)); expect(r.time).toBe('3/4'); expect(parseScore(r.xml).measures.map((m) => m.time.label)).toEqual(['3/4', '3/4', '3/4']);
  });
});
describe('ô kết thay đổi', () => {
  const N = note('C', 4, 8), start = (n: string) => `<barline location="left"><ending number="${n}" type="start"/></barline>`, stop = (n: string, rep = '') => `<barline location="right"><ending number="${n}" type="stop"/>${rep && '<repeat direction="backward"/>'}</barline>`;
  const order = (ms: string[], a = 0, b = ms.length - 1) => expandOrder(parseScore(wrap(ms)).measures, a, b).order;
  const song = [N, `<barline location="left"><repeat direction="forward"/></barline>${N}`, N, `${start('1')}${N}`, `${N}${stop('1', 'r')}`, `${start('2')}${N}${stop('2')}`, N];
  it('lần 1 chơi ô kết 1, lần 2 bỏ qua để vào ô kết 2', () => expect(order(song)).toEqual([0, 1, 2, 3, 4, 1, 2, 5, 6]));
  it('đoạn tập nằm giữa chừng thì chơi thẳng, không lặp vô hạn', () => { expect(order(song, 2, 4)).toEqual([2, 3, 4]); expect(order(song, 3, 3)).toEqual([3]); expect(order(song, 5, 6)).toEqual([5, 6]); expect(order(song, 1, 4)).toEqual([1, 2, 3, 4]); });
  it('máy sót số 2, sót vạch đóng và dấu nhắc lại vẫn hiểu', () => expect(order([N, `${start('1')}${N}`, `${start('')}${N}`, N])).toEqual([0, 1, 0, 2, 3]));
  it('kết 1, 2 rồi kết 3', () => expect(order([N, `${start('1, 2')}${N}${stop('1, 2', 'r')}`, `${start('3')}${N}${stop('3')}`])).toEqual([0, 1, 0, 1, 0, 2]));
});
describe('kết quả đọc trong trình duyệt', () => {
  const line = (measure: number, top: number) => ({ measure, top, bottom: top + 0.1, left: 0.1, right: 0.9 });
  it('ghép ô với dòng nhạc qua nhiều trang, trang không có nhạc thì báo', () => {
    const { info, map } = linesToInfo({ layout: [{ file: 1, page: 1, text: [], lines: [line(0, 0.1), line(3, 0.5)] }, { file: 3, page: 1, text: [], lines: [line(5, 0.2)] }] }, [{ w: 1000, h: 2000 }, { w: 1000, h: 2000 }, { w: 500, h: 800 }], 7);
    expect(map.map((m) => m?.system)).toEqual([0, 0, 0, 1, 1, 2, 2]); expect(info.pagesRead).toEqual([0, 2]);
    expect(map[3]).toMatchObject({ page: 0, x: 100, y: 1000, w: 800, doubt: null }); expect(map[6]).toMatchObject({ page: 2, x: 50, y: 160 });
  });
  it('số ô lệch với dòng nhạc thì không vượt quá số ô có thật', () => {
    const { map } = linesToInfo({ layout: [{ file: 1, page: 1, text: [], lines: [line(1, 0.1), line(9, 0.5)] }] }, [{ w: 10, h: 10 }], 3);
    expect(map).toHaveLength(3); expect(map[0]).toBeNull(); expect(map[2]?.system).toBe(0);
  });
});

it('ô 4/4 thiếu một phách vẫn giữ ba nốt đen tới khi được duyệt', () => {
  const ok: [string, string] = ['q q q q', 'q q q q'];
  const xml = two([ok, ['q q q', 'q q q q'], ok]);
  const r = suggestRepairs(xml, none(3));
  expect(lens(r.xml, 1, 1)).toEqual([1, 1, 1]);
  expect(r.guess[1]?.proposed).toBeDefined();
  const e = new XmlEditor(r.xml);
  e.restoreMeasure(1, r.guess[1]!.proposed!);
  expect(lens(e.toString(), 1, 1)).toEqual([2, 1, 1]);
  expect(lens(e.toString(), 1, 2)).toEqual([1, 1, 1, 1]);
});
